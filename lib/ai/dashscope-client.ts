import { logger } from '@/lib/utils/logger';

/**
 * DashScope Embedding API 客户端
 * 用于生成文本的向量表示（1024维）
 */

export interface EmbeddingRequest {
  model: string; // 'text-embedding-v4'
  input: {
    texts: string[]; // 最多支持 25 个文本
  };
  parameters?: {
    text_type?: 'query' | 'document'; // 查询文本 or 文档文本
  };
}

export interface EmbeddingResponse {
  output: {
    embeddings: Array<{
      text_index: number;
      embedding: number[]; // 1024维向量
    }>;
  };
  usage: {
    total_tokens: number;
  };
  request_id: string;
}

export class DashScopeClient {
  private apiKey: string;
  private baseUrl = 'https://dashscope.aliyuncs.com/api/v1/services/embeddings/text-embedding/text-embedding';
  private model = 'text-embedding-v4';

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.DASHSCOPE_API_KEY || '';

    logger.debug('DashScopeClient 初始化', {
      apiKey: this.apiKey, // 会被自动脱敏
      model: this.model,
    });

    if (!this.apiKey) {
      throw new Error('DashScope API key is required');
    }
  }

  /**
   * 生成单个文本的 embedding
   */
  async generateEmbedding(
    text: string,
    textType: 'query' | 'document' = 'document'
  ): Promise<number[]> {
    const result = await this.generateEmbeddings([text], textType);
    return result[0];
  }

  /**
   * 批量生成 embeddings（最多 25 个文本）
   */
  async generateEmbeddings(
    texts: string[],
    textType: 'query' | 'document' = 'document'
  ): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    if (texts.length > 25) {
      throw new Error('DashScope API supports max 25 texts per request');
    }

    // 过滤空文本
    const validTexts = texts.map((t) => t?.trim() || '').filter((t) => t.length > 0);
    if (validTexts.length === 0) {
      return [];
    }

    const request: EmbeddingRequest = {
      model: this.model,
      input: {
        texts: validTexts,
      },
      parameters: {
        text_type: textType,
      },
    };

    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        const error = await response.json();
        logger.error('DashScope API 调用失败', {
          status: response.status,
          statusText: response.statusText,
          error,
        });
        throw new Error(`DashScope API error: ${JSON.stringify(error)}`);
      }

      const data: EmbeddingResponse = await response.json();

      if (!data.output?.embeddings) {
        throw new Error('Invalid response from DashScope API');
      }

      // 按 text_index 排序并提取 embedding
      const embeddings = data.output.embeddings
        .sort((a, b) => a.text_index - b.text_index)
        .map((item) => item.embedding);

      logger.debug('DashScope Embeddings 生成成功', {
        textCount: validTexts.length,
        embeddingDimension: embeddings[0]?.length || 0,
        totalTokens: data.usage.total_tokens,
      });

      return embeddings;
    } catch (error) {
      logger.error('DashScope generateEmbeddings 错误', {
        error,
        textCount: validTexts.length,
      });
      throw error;
    }
  }

  /**
   * 分批处理大量文本（自动分批，每批最多 25 个）
   */
  async generateEmbeddingsBatch(
    texts: string[],
    textType: 'query' | 'document' = 'document',
    onProgress?: (processed: number, total: number) => void
  ): Promise<number[][]> {
    const batchSize = 25;
    const batches: string[][] = [];

    // 分批
    for (let i = 0; i < texts.length; i += batchSize) {
      batches.push(texts.slice(i, i + batchSize));
    }

    logger.info('开始批量生成 embeddings', {
      totalTexts: texts.length,
      batches: batches.length,
      batchSize,
    });

    const allEmbeddings: number[][] = [];

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      const embeddings = await this.generateEmbeddings(batch, textType);
      allEmbeddings.push(...embeddings);

      if (onProgress) {
        onProgress(allEmbeddings.length, texts.length);
      }

      // 避免触发速率限制，批次之间延迟 100ms
      if (i < batches.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    logger.info('批量生成 embeddings 完成', {
      totalEmbeddings: allEmbeddings.length,
    });

    return allEmbeddings;
  }

  /**
   * 计算文本的哈希值（用于检测内容变化）
   */
  static calculateHash(text: string): string {
    // 简单的哈希算法（生产环境建议使用 crypto.subtle.digest）
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return hash.toString(16);
  }
}
