import type { Tiktoken } from 'tiktoken';

/**
 * Token 管理器（单例模式）
 * 负责 token 计数和智能压缩
 */
export class TokenManager {
  private encoder: Tiktoken | null = null;
  private encoderInitialized = false;

  // 配置常量
  private readonly MAX_TOKENS = 800_000; // 80 万 token cap (保留 20 万给对话历史和回复)
  private readonly COMPRESSION_TARGET = 0.65; // 压缩到 65%

  // 压缩缓存
  private compressionCache = new Map<string, { compressed: string; timestamp: number }>();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 分钟
  private readonly MAX_CACHE_SIZE = 100; // 最大缓存条目数
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    // 启动定期清理（仅在服务器环境）
    if (typeof setInterval !== 'undefined') {
      this.cleanupInterval = setInterval(() => {
        this.cleanCache();
      }, this.CACHE_TTL);
    }
  }

  /**
   * 延迟初始化编码器
   */
  private async initEncoder() {
    if (this.encoderInitialized) {
      return;
    }

    try {
      const { encoding_for_model } = await import('tiktoken');
      this.encoder = encoding_for_model('gpt-4');
      this.encoderInitialized = true;
      console.log('✅ Tiktoken 编码器初始化成功');
    } catch (error) {
      console.warn('⚠️ Tiktoken 编码器初始化失败，将使用估算方法:', error);
      this.encoderInitialized = true; // 标记为已初始化，避免重复尝试
    }
  }

  /**
   * 计算文本的 token 数量
   */
  async countTokens(text: string): Promise<number> {
    await this.initEncoder();

    if (this.encoder) {
      try {
        return this.encoder.encode(text).length;
      } catch (error) {
        console.error('Token 计数错误:', error);
      }
    }

    // 如果编码器不可用，使用简单估算（1 token ≈ 4 字符）
    return Math.ceil(text.length / 4);
  }

  /**
   * 同步计算token数量（使用估算）
   */
  countTokensSync(text: string): number {
    if (this.encoder) {
      try {
        return this.encoder.encode(text).length;
      } catch {
        // 使用估算
      }
    }
    // 使用简单估算（1 token ≈ 4 字符）
    return Math.ceil(text.length / 4);
  }

  /**
   * 检查是否需要压缩
   */
  async needsCompression(text: string): Promise<boolean> {
    const tokens = await this.countTokens(text);
    return tokens > this.MAX_TOKENS;
  }

  /**
   * 获取压缩统计信息
   */
  async getCompressionStats(originalText: string, compressedText: string) {
    const originalTokens = await this.countTokens(originalText);
    const compressedTokens = await this.countTokens(compressedText);
    const compressionRatio = compressedTokens / originalTokens;

    return {
      originalTokens,
      compressedTokens,
      compressionRatio,
      savedTokens: originalTokens - compressedTokens,
      compressionPercentage: Math.round((1 - compressionRatio) * 100),
    };
  }

  /**
   * 使用 LLM 进行语义压缩（带缓存）
   * 保留关键信息，去除冗余内容
   */
  async compressContext(context: string, currentTokens: number): Promise<string> {
    // 检查缓存
    const cacheKey = this.hashText(context);
    const cached = this.compressionCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      console.log('✅ 使用缓存的压缩结果');
      return cached.compressed;
    }

    const targetTokens = Math.floor(this.MAX_TOKENS * this.COMPRESSION_TARGET);

    const compressionPrompt = `
你是一个专业的信息压缩助手。请压缩以下上下文信息，使其更加简洁，但必须保留所有关键信息。

**压缩要求**：
1. ✅ 保留所有日期、数字、人名、项目名、任务名等关键实体
2. ✅ 保留所有决策、结论、问题、解决方案
3. ✅ 保持 Markdown 格式和层级结构
4. ✅ 保留时间顺序（最新的在前）
5. ✅ 保留项目/任务的状态、优先级等关键属性
6. ❌ 去除冗余描述和重复内容
7. ❌ 简化过于详细但不重要的描述
8. ❌ 合并相似的内容
9. ❌ 移除空的或无信息的章节

**当前 Token 数**: ${currentTokens.toLocaleString()}
**目标 Token 数**: ${targetTokens.toLocaleString()} (约 ${Math.round(this.COMPRESSION_TARGET * 100)}%)

**压缩策略**：
- 对于笔记内容：保留核心观点和结论，简化详细描述
- 对于任务列表：保留任务名称和状态，简化描述
- 对于技术细节：保留关键技术决策，简化实现细节

**原始上下文**：

${context}

---

请输出压缩后的上下文（保持 Markdown 格式）。不要添加任何解释，直接输出压缩后的内容：
`;

    try {
      const response = await this.callCompressionModel(compressionPrompt);

      // 验证压缩效果
      const stats = await this.getCompressionStats(context, response);

      console.log('📊 压缩统计:');
      console.log(`  原始: ${stats.originalTokens.toLocaleString()} tokens`);
      console.log(`  压缩后: ${stats.compressedTokens.toLocaleString()} tokens`);
      console.log(`  压缩率: ${stats.compressionPercentage}%`);
      console.log(`  节省: ${stats.savedTokens.toLocaleString()} tokens`);

      // 如果压缩后仍然超过目标，记录警告
      if (stats.compressedTokens > targetTokens) {
        console.warn(`⚠️ 压缩后仍超过目标 (${stats.compressedTokens} > ${targetTokens})`);
      }

      // 保存到缓存
      this.compressionCache.set(cacheKey, {
        compressed: response,
        timestamp: Date.now(),
      });

      // 清理过期缓存
      this.cleanCache();

      return response;
    } catch (error) {
      console.error('压缩失败:', error);
      // 如果压缩失败，使用简单截断策略
      return await this.simpleCompression(context, targetTokens);
    }
  }

  /**
   * 生成文本的简单hash（用于缓存key）
   */
  private hashText(text: string): string {
    let hash = 0;
    for (let i = 0; i < Math.min(text.length, 1000); i++) {
      hash = ((hash << 5) - hash) + text.charCodeAt(i);
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  /**
   * 清理过期缓存（公开方法，支持手动清理）
   */
  public cleanCache() {
    const now = Date.now();

    // 清理过期条目
    for (const [key, value] of this.compressionCache.entries()) {
      if (now - value.timestamp > this.CACHE_TTL) {
        this.compressionCache.delete(key);
      }
    }

    // 如果仍然超过大小限制，删除最旧的条目
    if (this.compressionCache.size > this.MAX_CACHE_SIZE) {
      const entries = Array.from(this.compressionCache.entries());
      entries.sort((a, b) => a[1].timestamp - b[1].timestamp);

      const toDelete = entries.slice(0, entries.length - this.MAX_CACHE_SIZE);
      toDelete.forEach(([key]) => this.compressionCache.delete(key));

      console.log(`🧹 清理了 ${toDelete.length} 个旧缓存条目`);
    }
  }

  /**
   * 调用压缩模型（使用 Gemini Flash）
   */
  private async callCompressionModel(prompt: string): Promise<string> {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      throw new Error('OPENROUTER_API_KEY 未配置');
    }

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
        'X-Title': 'Project Manager AI - Context Compression',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash', // 使用快速模型进行压缩
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.3, // 低温度以确保一致性
        max_tokens: 100_000, // 给压缩留足够空间
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`压缩 API 调用失败: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || '';
  }

  /**
   * 简单压缩策略（作为备用方案）
   * 按优先级保留内容：基本信息 > 最新笔记 > 历史笔记
   */
  private async simpleCompression(context: string, targetTokens: number): Promise<string> {
    console.warn('⚠️ 使用简单压缩策略（备用方案）');

    // 按章节分割
    const sections = context.split(/\n---\n/);

    let result = '';
    let currentTokens = 0;

    // 始终保留第一个章节（项目/任务基本信息）
    if (sections.length > 0) {
      result = sections[0];
      currentTokens = await this.countTokens(result);
    }

    // 添加其他章节，直到达到目标
    for (let i = 1; i < sections.length; i++) {
      const sectionTokens = await this.countTokens(sections[i]);

      if (currentTokens + sectionTokens <= targetTokens) {
        result += '\n---\n' + sections[i];
        currentTokens += sectionTokens;
      } else {
        // 尝试添加章节的一部分
        const lines = sections[i].split('\n');
        let partialSection = lines[0]; // 章节标题

        for (let j = 1; j < lines.length; j++) {
          const lineTokens = await this.countTokens(lines[j]);

          if (currentTokens + lineTokens <= targetTokens) {
            partialSection += '\n' + lines[j];
            currentTokens += lineTokens;
          } else {
            break;
          }
        }

        result += '\n---\n' + partialSection + '\n\n_（内容已截断）_';
        break;
      }
    }

    return result;
  }

  /**
   * 清理编码器资源
   */
  dispose() {
    // 清理定时器
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    // 清理编码器
    if (this.encoder) {
      this.encoder.free();
    }

    // 清理缓存
    this.compressionCache.clear();
  }
}

// ============================================================================
// 单例模式
// ============================================================================

let globalTokenManager: TokenManager | null = null;

/**
 * 获取全局TokenManager实例（单例）
 */
export function getTokenManager(): TokenManager {
  if (!globalTokenManager) {
    globalTokenManager = new TokenManager();
  }
  return globalTokenManager;
}

// ============================================================================
// 进程清理（防止内存泄漏）
// ============================================================================

/**
 * 在进程退出时清理TokenManager资源
 * 防止interval和encoder导致的内存泄漏
 */
if (typeof process !== 'undefined') {
  const cleanup = () => {
    if (globalTokenManager) {
      console.log('🧹 清理TokenManager资源...');
      globalTokenManager.dispose();
      globalTokenManager = null;
    }
  };

  // 监听进程退出信号
  process.on('exit', cleanup);
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  process.on('SIGHUP', cleanup);

  // 监听未捕获异常（防止异常退出时资源未清理）
  process.on('uncaughtException', (error) => {
    console.error('未捕获异常:', error);
    cleanup();
    process.exit(1);
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  process.on('unhandledRejection', (reason, promise) => {
    console.error('未处理的Promise拒绝:', reason);
    cleanup();
    process.exit(1);
  });
}
