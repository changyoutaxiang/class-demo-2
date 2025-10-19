/**
 * 向量客户端单元测试
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { vectorClient, VectorClient } from '../vector-client';
import * as embeddings from '../embeddings';

// Mock embeddings 模块
vi.mock('../embeddings', () => ({
  generateEmbedding: vi.fn(),
  batchGenerateEmbeddings: vi.fn(),
  generateQueryEmbedding: vi.fn(),
  normalizeText: vi.fn((text) => text.trim()),
  computeContentHash: vi.fn((text) => 'mock-hash'),
  shouldRegenerateEmbedding: vi.fn(),
  cosineSimilarity: vi.fn(),
  estimateTokenCount: vi.fn((text) => Math.ceil(text.length / 4)),
  estimateEmbeddingCost: vi.fn((tokens, model) => tokens / 1000000),
  embeddingCache: {
    get: vi.fn(),
    set: vi.fn(),
    clear: vi.fn(),
    stats: vi.fn(() => ({ hits: 0, misses: 0, size: 0 })),
  },
}));

describe('VectorClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('generate', () => {
    it('应该生成向量并返回embedding数组', async () => {
      const mockEmbedding = new Array(1024).fill(0.1);
      vi.mocked(embeddings.generateEmbedding).mockResolvedValue({
        embedding: mockEmbedding,
        model: 'text-embedding-v4',
        dimensions: 1024,
        token_usage: 100,
        provider: 'dashscope',
      });

      const result = await vectorClient.generate('test text');

      expect(result).toEqual(mockEmbedding);
      expect(embeddings.generateEmbedding).toHaveBeenCalledWith('test text', undefined);
    });

    it('应该传递options参数', async () => {
      const mockEmbedding = new Array(1024).fill(0.1);
      vi.mocked(embeddings.generateEmbedding).mockResolvedValue({
        embedding: mockEmbedding,
        model: 'text-embedding-v4',
        dimensions: 1024,
        token_usage: 100,
        provider: 'dashscope',
      });

      const options = { provider: 'openai' as const, model: 'large' as const };
      await vectorClient.generate('test', options);

      expect(embeddings.generateEmbedding).toHaveBeenCalledWith('test', options);
    });
  });

  describe('generateQuery', () => {
    it('应该生成查询优化的向量', async () => {
      const mockEmbedding = new Array(1024).fill(0.2);
      vi.mocked(embeddings.generateQueryEmbedding).mockResolvedValue({
        embedding: mockEmbedding,
        model: 'text-embedding-v4',
        dimensions: 1024,
        token_usage: 50,
        provider: 'dashscope',
      });

      const result = await vectorClient.generateQuery('search query');

      expect(result).toEqual(mockEmbedding);
      expect(embeddings.generateQueryEmbedding).toHaveBeenCalledWith('search query', undefined);
    });
  });

  describe('generateBatch', () => {
    it('应该批量生成向量', async () => {
      const mockResult = {
        results: [
          {
            embedding: new Array(1024).fill(0.1),
            model: 'text-embedding-v4',
            dimensions: 1024,
            token_usage: 50,
            provider: 'dashscope' as const,
          },
          {
            embedding: new Array(1024).fill(0.2),
            model: 'text-embedding-v4',
            dimensions: 1024,
            token_usage: 50,
            provider: 'dashscope' as const,
          },
        ],
        errors: [],
        total_tokens: 100,
        success_count: 2,
        error_count: 0,
      };

      vi.mocked(embeddings.batchGenerateEmbeddings).mockResolvedValue(mockResult);

      const result = await vectorClient.generateBatch(['text1', 'text2']);

      expect(result).toEqual(mockResult);
      expect(embeddings.batchGenerateEmbeddings).toHaveBeenCalledWith(
        ['text1', 'text2'],
        undefined,
        undefined
      );
    });

    it('应该支持并发控制', async () => {
      const mockResult = {
        results: [],
        errors: [],
        total_tokens: 0,
        success_count: 0,
        error_count: 0,
      };

      vi.mocked(embeddings.batchGenerateEmbeddings).mockResolvedValue(mockResult);

      await vectorClient.generateBatch(['text1'], undefined, 5);

      expect(embeddings.batchGenerateEmbeddings).toHaveBeenCalledWith(['text1'], undefined, 5);
    });
  });

  describe('generateCached', () => {
    it('应该从缓存返回结果', async () => {
      const mockEmbedding = new Array(1024).fill(0.3);
      vi.mocked(embeddings.embeddingCache.get).mockReturnValue({
        embedding: mockEmbedding,
        model: 'text-embedding-v4',
        dimensions: 1024,
        token_usage: 100,
        provider: 'dashscope',
      });

      const result = await vectorClient.generateCached('cached text');

      expect(result).toEqual(mockEmbedding);
      expect(embeddings.embeddingCache.get).toHaveBeenCalled();
      expect(embeddings.generateEmbedding).not.toHaveBeenCalled();
    });

    it('缓存未命中时应该生成新向量', async () => {
      const mockEmbedding = new Array(1024).fill(0.4);
      vi.mocked(embeddings.embeddingCache.get).mockReturnValue(null);
      vi.mocked(embeddings.generateEmbedding).mockResolvedValue({
        embedding: mockEmbedding,
        model: 'text-embedding-v4',
        dimensions: 1024,
        token_usage: 100,
        provider: 'dashscope',
      });

      const result = await vectorClient.generateCached('new text');

      expect(result).toEqual(mockEmbedding);
      expect(embeddings.embeddingCache.get).toHaveBeenCalled();
      expect(embeddings.generateEmbedding).toHaveBeenCalled();
    });
  });

  describe('shouldRegenerate', () => {
    it('应该调用shouldRegenerateEmbedding', () => {
      vi.mocked(embeddings.shouldRegenerateEmbedding).mockReturnValue(true);

      const result = vectorClient.shouldRegenerate('hash1', 'hash2', '2024-01-01', 30);

      expect(result).toBe(true);
      expect(embeddings.shouldRegenerateEmbedding).toHaveBeenCalledWith(
        'hash1',
        'hash2',
        '2024-01-01',
        30
      );
    });
  });

  describe('computeContentHash', () => {
    it('应该计算内容哈希', () => {
      const result = vectorClient.computeContentHash('test content');

      expect(result).toBe('mock-hash');
      expect(embeddings.computeContentHash).toHaveBeenCalledWith('test content');
    });
  });

  describe('similarity', () => {
    it('应该计算余弦相似度', () => {
      const vec1 = [1, 0, 0];
      const vec2 = [0, 1, 0];
      vi.mocked(embeddings.cosineSimilarity).mockReturnValue(0.5);

      const result = vectorClient.similarity(vec1, vec2);

      expect(result).toBe(0.5);
      expect(embeddings.cosineSimilarity).toHaveBeenCalledWith(vec1, vec2);
    });
  });

  describe('estimateTokens', () => {
    it('应该估算Token数量', () => {
      const result = vectorClient.estimateTokens('test text');

      expect(result).toBe(Math.ceil('test text'.length / 4));
      expect(embeddings.estimateTokenCount).toHaveBeenCalledWith('test text');
    });
  });

  describe('estimateCost', () => {
    it('应该估算生成成本', () => {
      const result = vectorClient.estimateCost(100, 500);

      // 100 texts * 500 chars = 50000 chars
      // 50000 / 4 = 12500 tokens (estimated)
      expect(embeddings.estimateEmbeddingCost).toHaveBeenCalled();
    });

    it('应该支持不同模型', () => {
      vectorClient.estimateCost(10, 100, 'large');

      expect(embeddings.estimateEmbeddingCost).toHaveBeenCalled();
    });
  });

  describe('clearCache', () => {
    it('应该清空缓存', () => {
      vectorClient.clearCache();

      expect(embeddings.embeddingCache.clear).toHaveBeenCalled();
    });
  });

  describe('getCacheStats', () => {
    it('应该返回缓存统计', () => {
      const result = vectorClient.getCacheStats();

      expect(result).toEqual({ hits: 0, misses: 0, size: 0 });
      expect(embeddings.embeddingCache.stats).toHaveBeenCalled();
    });
  });
});

describe('向后兼容性', () => {
  it('应该导出所有必要的函数和类型', () => {
    expect(typeof vectorClient.generate).toBe('function');
    expect(typeof vectorClient.generateBatch).toBe('function');
    expect(typeof vectorClient.generateCached).toBe('function');
  });

  it('vectorClient应该是VectorClient的实例', () => {
    expect(vectorClient).toBeInstanceOf(VectorClient);
  });
});
