/**
 * 统一向量客户端 SDK
 *
 * 对 embeddings.ts 的高层封装,提供:
 * - 缓存管理
 * - 批量处理
 * - 成本估算
 * - 内容哈希
 * - 便捷API
 */

import {
  generateEmbedding,
  batchGenerateEmbeddings,
  generateQueryEmbedding,
  normalizeText,
  computeContentHash as computeHash,
  shouldRegenerateEmbedding,
  cosineSimilarity,
  estimateTokenCount,
  estimateEmbeddingCost,
  embeddingCache,
  type EmbeddingOptions,
  type EmbeddingResult,
  type BatchEmbeddingResult,
  type EmbeddingProvider,
} from './embeddings';

// ============================================================================
// 统一向量客户端类
// ============================================================================

export class VectorClient {
  private _defaultProvider?: EmbeddingProvider;

  constructor() {
    // 启动时验证环境变量
    this.validateStartupEnvironment();
  }

  /**
   * 启动时验证环境变量
   * 在开发环境提前发现配置问题
   */
  private validateStartupEnvironment(): void {
    const provider = this.getDefaultProvider();

    if (provider === 'dashscope' && !process.env.DASHSCOPE_API_KEY) {
      console.warn(
        '[VectorClient] Warning: DASHSCOPE_API_KEY is not set. ' +
        'DashScope provider will fail at runtime. ' +
        'Set USE_HIGH_PERFORMANCE_EMBEDDINGS=false to use OpenAI provider instead.'
      );
    }

    if (provider === 'openai' && !process.env.OPENROUTER_API_KEY) {
      console.warn(
        '[VectorClient] Warning: OPENROUTER_API_KEY is not set. ' +
        'OpenAI provider will fail at runtime.'
      );
    }
  }

  /**
   * 验证环境配置
   * @throws 如果必需的环境变量缺失
   */
  private validateEnvironment(provider?: EmbeddingProvider): void {
    const targetProvider = provider || this.getDefaultProvider();

    if (targetProvider === 'dashscope') {
      if (!process.env.DASHSCOPE_API_KEY) {
        throw new Error(
          '[VectorClient] DASHSCOPE_API_KEY environment variable is required when using DashScope provider. ' +
          'Please set it in your .env.local file or switch to OpenAI provider by setting USE_HIGH_PERFORMANCE_EMBEDDINGS=false'
        );
      }
    } else if (targetProvider === 'openai') {
      if (!process.env.OPENROUTER_API_KEY) {
        throw new Error(
          '[VectorClient] OPENROUTER_API_KEY environment variable is required when using OpenAI provider. ' +
          'Please set it in your .env.local file'
        );
      }
    }
  }

  /**
   * 生成单个文本的向量
   * @param text 输入文本
   * @param options 生成选项
   * @returns 向量结果
   * @throws 如果环境变量缺失或生成失败
   */
  async generate(text: string, options?: EmbeddingOptions): Promise<number[]> {
    this.validateEnvironment(options?.provider);

    try {
      const result = await generateEmbedding(text, options);
      return result.embedding;
    } catch (error) {
      // 记录上下文信息，但不吞噬原始错误
      console.error('[VectorClient] Failed to generate embedding:', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        textLength: text.length,
        provider: options?.provider || this.getDefaultProvider(),
      });
      throw error; // 保留完整调用栈
    }
  }

  /**
   * 生成查询向量(针对搜索优化)
   * @param query 查询文本
   * @param options 生成选项
   * @returns 向量结果
   * @throws 如果环境变量缺失或生成失败
   */
  async generateQuery(query: string, options?: EmbeddingOptions): Promise<number[]> {
    this.validateEnvironment(options?.provider);

    try {
      const result = await generateQueryEmbedding(query, options);
      return result.embedding;
    } catch (error) {
      console.error('[VectorClient] Failed to generate query embedding:', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        queryLength: query.length,
        provider: options?.provider || this.getDefaultProvider(),
      });
      throw error;
    }
  }

  /**
   * 批量生成向量
   * @param texts 文本数组
   * @param options 生成选项
   * @param concurrency 并发数
   * @returns 批量结果
   * @throws 如果环境变量缺失或批量生成失败
   */
  async generateBatch(
    texts: string[],
    options?: EmbeddingOptions,
    concurrency?: number
  ): Promise<BatchEmbeddingResult> {
    this.validateEnvironment(options?.provider);

    try {
      const result = await batchGenerateEmbeddings(texts, options, concurrency);

      // 记录批量处理结果
      console.log('[VectorClient] Batch generation completed:', {
        totalTexts: texts.length,
        successful: result.results.filter(r => r.success).length,
        failed: result.results.filter(r => !r.success).length,
        provider: options?.provider || this.getDefaultProvider(),
      });

      return result;
    } catch (error) {
      console.error('[VectorClient] Failed to generate batch embeddings:', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        textCount: texts.length,
        provider: options?.provider || this.getDefaultProvider(),
      });
      throw error;
    }
  }

  /**
   * 带缓存的向量生成
   * @param text 输入文本
   * @param cacheKey 缓存键(可选,默认使用文本哈希)
   * @param options 生成选项
   * @returns 向量结果
   * @throws 如果环境变量缺失或生成失败
   */
  async generateCached(
    text: string,
    cacheKey?: string,
    options?: EmbeddingOptions
  ): Promise<number[]> {
    const key = cacheKey || this.computeContentHash(text);
    this.validateEnvironment(options?.provider);

    try {
      // 直接使用 generateEmbedding，它内部已经处理缓存
      const result = await generateEmbedding(text, options);
      console.log(`[VectorClient] Generated embedding for key: ${key}`);
      return result.embedding;
    } catch (error) {
      console.error('[VectorClient] Failed to generate cached embedding:', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        cacheKey,
        textLength: text.length,
        provider: options?.provider || this.getDefaultProvider(),
      });
      throw error;
    }
  }

  /**
   * 检查是否需要重新生成向量
   * @param currentHash 当前内容哈希
   * @param storedHash 存储的哈希
   * @param lastGenerated 上次生成时间
   * @param maxAge 最大年龄(天)
   * @returns 是否需要重新生成
   */
  shouldRegenerate(
    currentHash: string,
    storedHash: string | null,
    lastGenerated: string | null,
    maxAge: number = 30
  ): boolean {
    return shouldRegenerateEmbedding(currentHash, storedHash, lastGenerated, maxAge);
  }

  /**
   * 计算内容哈希(用于幂等性检查)
   * @param content 内容文本
   * @returns 哈希值
   */
  computeContentHash(content: string): string {
    return computeHash(content);
  }

  /**
   * 计算两个向量的余弦相似度
   * @param a 向量A
   * @param b 向量B
   * @returns 相似度(0-1)
   */
  similarity(a: number[], b: number[]): number {
    return cosineSimilarity(a, b);
  }

  /**
   * 估算Token数量
   * @param text 输入文本
   * @returns Token数量
   */
  estimateTokens(text: string): number {
    return estimateTokenCount(text);
  }

  /**
   * 估算生成成本
   * @param textCount 文本数量
   * @param avgLength 平均长度
   * @param model 模型类型
   * @returns 成本(元)
   */
  estimateCost(
    textCount: number,
    avgLength: number,
    model: 'v4' | 'large' | 'small' = 'v4'
  ): number {
    const totalTokens = textCount * estimateTokenCount('x'.repeat(avgLength));
    return estimateEmbeddingCost(totalTokens, model);
  }

  /**
   * 获取默认提供商（带缓存）
   */
  private getDefaultProvider(): EmbeddingProvider {
    if (!this._defaultProvider) {
      const useDashScope =
        process.env.USE_HIGH_PERFORMANCE_EMBEDDINGS === 'true' &&
        process.env.DASHSCOPE_API_KEY;
      this._defaultProvider = useDashScope ? 'dashscope' : 'openai';
    }
    return this._defaultProvider;
  }

  /**
   * 清空缓存
   */
  clearCache(): void {
    embeddingCache.clear();
    console.log('[VectorClient] Cache cleared');
  }

  /**
   * 获取缓存统计
   */
  getCacheStats() {
    return embeddingCache.stats();
  }
}

// ============================================================================
// 导出单例实例
// ============================================================================

/**
 * 向量客户端单例
 *
 * @example
 * ```typescript
 * import { vectorClient } from '@/lib/ai/vector-client';
 *
 * // 生成向量
 * const embedding = await vectorClient.generate('Hello World');
 *
 * // 批量生成
 * const result = await vectorClient.generateBatch(['text1', 'text2']);
 *
 * // 带缓存生成
 * const cached = await vectorClient.generateCached('Same text', 'my-key');
 *
 * // 计算相似度
 * const similarity = vectorClient.similarity(embedding1, embedding2);
 *
 * // 估算成本
 * const cost = vectorClient.estimateCost(100, 500);
 * ```
 */
export const vectorClient = new VectorClient();

// ============================================================================
// 便捷函数导出(向后兼容)
// ============================================================================

export {
  generateEmbedding,
  batchGenerateEmbeddings,
  generateQueryEmbedding,
  normalizeText,
  computeHash as computeContentHash,
  shouldRegenerateEmbedding,
  cosineSimilarity,
  estimateTokenCount,
  estimateEmbeddingCost,
  embeddingCache,
};

export type {
  EmbeddingOptions,
  EmbeddingResult,
  BatchEmbeddingResult,
  EmbeddingProvider,
};
