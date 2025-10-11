/**
 * 高性能嵌入生成客户端
 * 支持阿里云 DashScope text-embedding-v4 (1024维) - 主要
 * 支持 OpenAI text-embedding-3-large (3072维) - 备用
 */

export interface EmbeddingResult {
  embedding: number[];
  model: string;
  dimensions: number;
  token_usage: number;
}

export interface EmbeddingOptions {
  model?: 'v4' | 'large' | 'small';
  dimensions?: number;
  force?: boolean;
  provider?: 'dashscope' | 'openai';
}

/**
 * 生成文本向量嵌入 (带重试机制)
 * @param text 要嵌入的文本内容
 * @param options 嵌入选项
 * @param retries 重试次数 (默认 3)
 * @returns 嵌入结果
 */
export async function generateEmbedding(
  text: string,
  options: EmbeddingOptions = {},
  retries: number = 3
): Promise<EmbeddingResult> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      return await generateEmbeddingInternal(text, options);
    } catch (error: any) {
      lastError = error;
      console.warn(`[Embedding] Attempt ${attempt + 1}/${retries} failed:`, error.message);

      // 最后一次重试失败，抛出错误
      if (attempt === retries - 1) {
        break;
      }

      // 指数退避: 1s, 2s, 4s
      const delay = Math.pow(2, attempt) * 1000;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw new Error(`Failed to generate embedding after ${retries} attempts: ${lastError?.message}`);
}

/**
 * 内部嵌入生成函数
 */
async function generateEmbeddingInternal(
  text: string,
  options: EmbeddingOptions = {}
): Promise<EmbeddingResult> {
  // 文本预处理和归一化
  const normalizedText = normalizeText(text);

  // 检查文本长度
  if (normalizedText.length < 1) {
    throw new Error('Text is too short to generate embedding');
  }

  if (normalizedText.length > 32000) {
    console.warn('[Embedding] Text too long, truncating to 32000 characters');
  }

  // 优先使用阿里云 DashScope (V4 模型)
  const useDashScope = process.env.USE_HIGH_PERFORMANCE_EMBEDDINGS === 'true'
    && process.env.DASHSCOPE_API_KEY;

  const provider = options.provider || (useDashScope ? 'dashscope' : 'openai');

  if (provider === 'dashscope') {
    return generateDashScopeEmbedding(normalizedText, options);
  } else {
    return generateOpenAIEmbedding(normalizedText, options);
  }
}

/**
 * 阿里云 DashScope Embedding 生成
 */
async function generateDashScopeEmbedding(
  text: string,
  _options: EmbeddingOptions // 暂未使用,预留扩展
): Promise<EmbeddingResult> {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  if (!apiKey) {
    throw new Error('DASHSCOPE_API_KEY not configured');
  }

  const model = 'text-embedding-v4';
  const dimensions = 1024;

  console.log(`[Embedding] Generating ${dimensions}D embedding using DashScope ${model}`);
  const startTime = Date.now();

  try {
    const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/embeddings/text-embedding/text-embedding', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: model,
        input: {
          texts: [text.substring(0, 32000)]
        },
        parameters: {
          text_type: 'document'
        }
      }),
      signal: AbortSignal.timeout(30000), // 30秒超时
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`DashScope API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const duration = Date.now() - startTime;

    // 检查响应格式
    if (!data.output?.embeddings?.[0]?.embedding) {
      throw new Error('Invalid response format from DashScope API');
    }

    const tokenUsage = data.usage?.total_tokens || estimateTokenCount(text);

    console.log(`[Embedding] DashScope generated in ${duration}ms, tokens: ${tokenUsage}`);

    return {
      embedding: data.output.embeddings[0].embedding,
      model: model,
      dimensions: dimensions,
      token_usage: tokenUsage,
    };
  } catch (error: any) {
    console.error('[Embedding] DashScope generation failed:', error.message);
    throw error;
  }
}

/**
 * OpenAI Embedding 生成 (备用方案)
 */
async function generateOpenAIEmbedding(
  text: string,
  options: EmbeddingOptions
): Promise<EmbeddingResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY not configured');
  }

  // 确定模型和维度
  const modelType = options.model || 'small';
  const model = modelType === 'large'
    ? 'openai/text-embedding-3-large'
    : 'openai/text-embedding-3-small';

  const dimensions = options.dimensions || (modelType === 'large' ? 3072 : 1536);

  console.log(`[Embedding] Generating ${dimensions}D embedding using OpenAI ${model}`);
  const startTime = Date.now();

  try {
    const response = await fetch('https://openrouter.ai/api/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
        'X-Title': 'Project Manager AI',
      },
      body: JSON.stringify({
        model,
        input: text.substring(0, 32000),
        dimensions,
      }),
      signal: AbortSignal.timeout(30000), // 30秒超时
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenAI API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const duration = Date.now() - startTime;

    console.log(`[Embedding] OpenAI generated in ${duration}ms, tokens: ${data.usage.total_tokens}`);

    return {
      embedding: data.data[0].embedding,
      model: data.model || model,
      dimensions,
      token_usage: data.usage.total_tokens,
    };
  } catch (error: any) {
    console.error('[Embedding] OpenAI generation failed:', error.message);
    throw error;
  }
}

/**
 * 文本归一化处理 (优化版 - 忽略格式变化)
 * @param text 原始文本
 * @returns 归一化后的文本
 */
export function normalizeText(text: string): string {
  return text
    .trim()
    // 规范化空白字符
    .replace(/\s+/g, ' ')
    // 移除控制字符
    .replace(/[\x00-\x1F\x7F]/g, '')
    // 规范化标点符号
    .replace(/[""]/g, '"')
    .replace(/['']/g, "'")
    // 移除过多的连续标点
    .replace(/([,.!?;:]){2,}/g, '$1');
}

/**
 * 计算内容哈希（用于幂等检查）
 * 优化版: 对内容进行语义归一化,忽略格式变化
 * @param content 内容
 * @returns 哈希值
 */
export function computeContentHash(content: string): string {
  // 语义归一化: 移除格式相关字符,只保留实质内容
  const normalized = content
    .toLowerCase()
    .replace(/\s+/g, ' ')  // 统一空格
    .replace(/[^\w\s\u4e00-\u9fa5]/g, '') // 移除标点,只保留字母数字和中文
    .trim();

  // 取前 200 字符计算哈希 (比原来的 100 更准确)
  const hashInput = normalized.substring(0, 200);

  if (typeof window !== 'undefined') {
    // 客户端环境
    return btoa(encodeURIComponent(hashInput)).substring(0, 32);
  } else {
    // 服务端环境
    return Buffer.from(hashInput, 'utf-8')
      .toString('base64')
      .substring(0, 32);
  }
}

/**
 * 检查是否需要重新生成嵌入
 * @param currentHash 当前内容哈希
 * @param storedHash 存储的哈希
 * @param lastGenerated 上次生成时间
 * @param maxAge 最大年龄（天）
 * @returns 是否需要重新生成
 */
export function shouldRegenerateEmbedding(
  currentHash: string,
  storedHash: string | null,
  lastGenerated: string | null,
  maxAge: number = 30
): boolean {
  // 哈希不匹配 - 内容已变化
  if (currentHash !== storedHash) {
    return true;
  }

  // 从未生成过
  if (!lastGenerated) {
    return true;
  }

  // 检查年龄
  const generated = new Date(lastGenerated);
  const now = new Date();
  const daysSinceGenerated = (now.getTime() - generated.getTime()) / (1000 * 60 * 60 * 24);

  return daysSinceGenerated > maxAge;
}

/**
 * 批量生成嵌入（带并发控制和重试）
 * @param texts 文本数组
 * @param options 选项
 * @param concurrency 并发数 (默认 5)
 * @returns 嵌入结果数组
 */
export async function batchGenerateEmbeddings(
  texts: string[],
  options: EmbeddingOptions = {},
  concurrency: number = 5
): Promise<Array<EmbeddingResult | Error>> {
  const results: Array<EmbeddingResult | Error> = [];

  console.log(`[Embedding Batch] Processing ${texts.length} texts with concurrency ${concurrency}`);

  // 分批处理
  for (let i = 0; i < texts.length; i += concurrency) {
    const batch = texts.slice(i, i + concurrency);
    const batchIndex = Math.floor(i / concurrency) + 1;
    const totalBatches = Math.ceil(texts.length / concurrency);

    console.log(`[Embedding Batch] Processing batch ${batchIndex}/${totalBatches} (${batch.length} items)`);

    const batchResults = await Promise.allSettled(
      batch.map(text => generateEmbedding(text, options, 3)) // 3次重试
    );

    for (const result of batchResults) {
      if (result.status === 'fulfilled') {
        results.push(result.value);
      } else {
        results.push(new Error(result.reason?.message || 'Unknown error'));
      }
    }

    // 批次间延迟，避免速率限制 (阿里云限制: 500次/分钟)
    if (i + concurrency < texts.length) {
      const delay = 500; // 500ms 延迟
      console.log(`[Embedding Batch] Waiting ${delay}ms before next batch...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  const successCount = results.filter(r => !(r instanceof Error)).length;
  const failCount = results.filter(r => r instanceof Error).length;
  console.log(`[Embedding Batch] Completed: ${successCount} success, ${failCount} failed`);

  return results;
}

/**
 * 计算两个向量的余弦相似度
 * @param a 向量 A
 * @param b 向量 B
 * @returns 相似度 (0-1)
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same length');
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const similarity = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  return Math.max(0, Math.min(1, similarity)); // 限制在 0-1 范围
}

/**
 * 向量降维（用于存储优化）
 * 使用简单的截断策略
 * @param embedding 原始向量
 * @param targetDim 目标维度
 * @returns 降维后的向量
 */
export function reduceEmbeddingDimensions(
  embedding: number[],
  targetDim: number
): number[] {
  if (embedding.length <= targetDim) {
    return embedding;
  }

  // 简单截断（保留前 N 维）
  // 注意：这会损失一些信息，但对于存储优化是可接受的
  return embedding.slice(0, targetDim);
}

/**
 * 估算文本的 token 数量（粗略估算）
 * @param text 文本
 * @returns 估算的 token 数
 */
export function estimateTokenCount(text: string): number {
  // 粗略估算：中文约 1.5 字/token，英文约 4 字符/token
  const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
  const otherChars = text.length - chineseChars;

  return Math.ceil(chineseChars / 1.5 + otherChars / 4);
}

/**
 * 估算嵌入生成成本
 * @param tokenCount token 数量
 * @param model 模型类型
 * @returns 成本（美元）
 */
export function estimateEmbeddingCost(
  tokenCount: number,
  model: 'v4' | 'large' | 'small' = 'v4'
): number {
  // 阿里云 DashScope v4: ~$0.01 / 1M tokens
  // OpenAI large: $0.13 / 1M tokens
  // OpenAI small: $0.02 / 1M tokens
  const priceMap = {
    'v4': 0.01,
    'large': 0.13,
    'small': 0.02,
  };

  const pricePerMillion = priceMap[model] || 0.01;
  return (tokenCount / 1_000_000) * pricePerMillion;
}
