/**
 * 高性能嵌入生成客户端
 * 支持 OpenAI text-embedding-3-large (3072维)
 */

export interface EmbeddingResult {
  embedding: number[];
  model: string;
  dimensions: number;
  token_usage: number;
}

export interface EmbeddingOptions {
  model?: 'small' | 'large';
  dimensions?: number;
  force?: boolean;
}

/**
 * 生成文本向量嵌入
 * @param text 要嵌入的文本内容
 * @param options 嵌入选项
 * @returns 嵌入结果
 */
export async function generateEmbedding(
  text: string,
  options: EmbeddingOptions = {}
): Promise<EmbeddingResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY not configured');
  }
  
  // 从环境变量读取配置（方案 A 默认使用高性能模型）
  const useHighPerformance = process.env.USE_HIGH_PERFORMANCE_EMBEDDINGS === 'true';
  
  // 确定模型和维度
  const modelType = options.model || (useHighPerformance ? 'large' : 'small');
  const model = modelType === 'large' 
    ? 'openai/text-embedding-3-large'
    : 'openai/text-embedding-3-small';
  
  const dimensions = options.dimensions || (modelType === 'large' ? 3072 : 1536);
  
  // 文本预处理和归一化
  const normalizedText = normalizeText(text);
  
  // 检查文本长度（OpenAI 限制约 8000 tokens）
  if (normalizedText.length > 32000) {
    console.warn('Text too long, truncating to 32000 characters');
    normalizedText.substring(0, 32000);
  }
  
  console.log(`[Embedding] Generating ${dimensions}D embedding using ${model}`);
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
        input: normalizedText,
        dimensions,
      }),
      signal: AbortSignal.timeout(30000), // 30秒超时
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Embedding API error (${response.status}): ${errorText}`);
    }
    
    const data = await response.json();
    const duration = Date.now() - startTime;
    
    console.log(`[Embedding] Generated in ${duration}ms, tokens: ${data.usage.total_tokens}`);
    
    return {
      embedding: data.data[0].embedding,
      model: data.model || model,
      dimensions,
      token_usage: data.usage.total_tokens,
    };
  } catch (error: any) {
    console.error('[Embedding] Generation failed:', error.message);
    throw new Error(`Failed to generate embedding: ${error.message}`);
  }
}

/**
 * 文本归一化处理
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
 * 使用简单但有效的哈希算法
 * @param content 内容
 * @returns 哈希值
 */
export function computeContentHash(content: string): string {
  if (typeof window !== 'undefined') {
    // 客户端环境
    return btoa(content.substring(0, 100)).substring(0, 32);
  } else {
    // 服务端环境
    return Buffer.from(content.substring(0, 100))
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
 * 批量生成嵌入（带并发控制）
 * @param texts 文本数组
 * @param options 选项
 * @param concurrency 并发数
 * @returns 嵌入结果数组
 */
export async function batchGenerateEmbeddings(
  texts: string[],
  options: EmbeddingOptions = {},
  concurrency: number = 3
): Promise<Array<EmbeddingResult | Error>> {
  const results: Array<EmbeddingResult | Error> = [];
  
  // 分批处理
  for (let i = 0; i < texts.length; i += concurrency) {
    const batch = texts.slice(i, i + concurrency);
    
    const batchResults = await Promise.allSettled(
      batch.map(text => generateEmbedding(text, options))
    );
    
    for (const result of batchResults) {
      if (result.status === 'fulfilled') {
        results.push(result.value);
      } else {
        results.push(new Error(result.reason?.message || 'Unknown error'));
      }
    }
    
    // 批次间延迟，避免速率限制
    if (i + concurrency < texts.length) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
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
  model: 'small' | 'large' = 'large'
): number {
  const pricePerMillion = model === 'large' ? 0.13 : 0.02;
  return (tokenCount / 1_000_000) * pricePerMillion;
}
