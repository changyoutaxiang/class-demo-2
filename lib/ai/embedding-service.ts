/**
 * Embedding 服务
 * 使用阿里云 DashScope text-embedding-v4 模型生成 1024 维向量
 */

const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY;
const DASHSCOPE_API_URL = 'https://dashscope.aliyuncs.com/api/v1/services/embeddings/text-embedding/text-embedding';

export interface EmbeddingResult {
  embedding: number[];
  dimensions: number;
  tokensUsed: number;
}

export class EmbeddingService {
  /**
   * 为单个文本生成 embedding
   */
  static async generateEmbedding(text: string): Promise<EmbeddingResult> {
    if (!DASHSCOPE_API_KEY) {
      throw new Error('DASHSCOPE_API_KEY 未配置');
    }

    if (!text || text.trim().length === 0) {
      throw new Error('文本不能为空');
    }

    // 清理文本：移除多余空白
    const cleanedText = text.trim().replace(/\s+/g, ' ');

    try {
      const response = await fetch(DASHSCOPE_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${DASHSCOPE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'text-embedding-v4',
          input: {
            texts: [cleanedText]
          },
          parameters: {
            text_type: 'query' // 搜索查询使用 'query' 类型
          }
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('DashScope API error:', errorText);
        throw new Error(`DashScope API 请求失败: ${response.status}`);
      }

      const data = await response.json();

      if (!data.output || !data.output.embeddings || data.output.embeddings.length === 0) {
        throw new Error('DashScope API 返回数据格式错误');
      }

      const embedding = data.output.embeddings[0].embedding;
      const tokensUsed = data.usage?.total_tokens || 0;

      return {
        embedding,
        dimensions: embedding.length,
        tokensUsed,
      };
    } catch (error) {
      console.error('Generate embedding error:', error);
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('生成 embedding 失败');
    }
  }

  /**
   * 为搜索查询生成 embedding
   * 专门优化用于搜索场景
   */
  static async generateQueryEmbedding(query: string): Promise<EmbeddingResult> {
    // 对查询文本做一些优化处理
    const optimizedQuery = query
      .trim()
      .toLowerCase()
      // 移除特殊字符（保留中文、英文、数字、空格）
      .replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ');

    if (optimizedQuery.length === 0) {
      throw new Error('搜索查询不能为空');
    }

    return this.generateEmbedding(optimizedQuery);
  }

  /**
   * 批量生成 embeddings
   */
  static async generateBatchEmbeddings(texts: string[]): Promise<EmbeddingResult[]> {
    if (!DASHSCOPE_API_KEY) {
      throw new Error('DASHSCOPE_API_KEY 未配置');
    }

    if (!texts || texts.length === 0) {
      throw new Error('文本列表不能为空');
    }

    // 限制批量大小（DashScope 限制）
    const MAX_BATCH_SIZE = 25;
    if (texts.length > MAX_BATCH_SIZE) {
      throw new Error(`批量大小不能超过 ${MAX_BATCH_SIZE}`);
    }

    const cleanedTexts = texts.map(text => 
      text.trim().replace(/\s+/g, ' ')
    );

    try {
      const response = await fetch(DASHSCOPE_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${DASHSCOPE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'text-embedding-v4',
          input: {
            texts: cleanedTexts
          },
          parameters: {
            text_type: 'document' // 文档类型
          }
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('DashScope API error:', errorText);
        throw new Error(`DashScope API 请求失败: ${response.status}`);
      }

      const data = await response.json();

      if (!data.output || !data.output.embeddings) {
        throw new Error('DashScope API 返回数据格式错误');
      }

      const tokensUsed = data.usage?.total_tokens || 0;
      const tokensPerText = Math.ceil(tokensUsed / texts.length);

      return data.output.embeddings.map((item: any) => ({
        embedding: item.embedding,
        dimensions: item.embedding.length,
        tokensUsed: tokensPerText,
      }));
    } catch (error) {
      console.error('Generate batch embeddings error:', error);
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('批量生成 embedding 失败');
    }
  }

  /**
   * 计算两个向量的余弦相似度
   */
  static cosineSimilarity(vec1: number[], vec2: number[]): number {
    if (vec1.length !== vec2.length) {
      throw new Error('向量维度不匹配');
    }

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (let i = 0; i < vec1.length; i++) {
      dotProduct += vec1[i] * vec2[i];
      norm1 += vec1[i] * vec1[i];
      norm2 += vec2[i] * vec2[i];
    }

    const denominator = Math.sqrt(norm1) * Math.sqrt(norm2);
    if (denominator === 0) {
      return 0;
    }

    return dotProduct / denominator;
  }
}
