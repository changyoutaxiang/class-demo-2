/**
 * Embedding 服务的完整类型定义
 * 统一 DashScope 和 OpenAI 的类型系统
 */

// ============================================================================
// DashScope API 类型定义
// ============================================================================

/**
 * DashScope 文本类型
 * - 'query': 用于搜索查询（短文本）
 * - 'document': 用于文档内容（长文本）
 */
export type DashScopeTextType = 'query' | 'document';

/**
 * DashScope API 请求参数
 */
export interface DashScopeEmbeddingRequest {
  model: string;
  input: {
    texts: string[];
  };
  parameters?: {
    text_type?: DashScopeTextType;
    dimension?: number;
  };
}

/**
 * DashScope 单个 embedding 项
 */
export interface DashScopeEmbeddingItem {
  text_index: number;
  embedding: number[];
}

/**
 * DashScope API 响应
 */
export interface DashScopeEmbeddingResponse {
  output: {
    embeddings: DashScopeEmbeddingItem[];
  };
  usage: {
    total_tokens: number;
  };
  request_id: string;
}

/**
 * DashScope 错误响应
 */
export interface DashScopeErrorResponse {
  code: string;
  message: string;
  request_id?: string;
}

// ============================================================================
// OpenAI/OpenRouter API 类型定义
// ============================================================================

/**
 * OpenAI Embedding 请求
 */
export interface OpenAIEmbeddingRequest {
  model: string;
  input: string | string[];
  dimensions?: number;
  encoding_format?: 'float' | 'base64';
}

/**
 * OpenAI Embedding 响应项
 */
export interface OpenAIEmbeddingItem {
  object: 'embedding';
  embedding: number[];
  index: number;
}

/**
 * OpenAI Embedding 响应
 */
export interface OpenAIEmbeddingResponse {
  object: 'list';
  data: OpenAIEmbeddingItem[];
  model: string;
  usage: {
    prompt_tokens: number;
    total_tokens: number;
  };
}

// ============================================================================
// 统一的业务类型
// ============================================================================

/**
 * Embedding 提供商
 */
export type EmbeddingProvider = 'dashscope' | 'openai';

/**
 * Embedding 模型类型
 * - 'v4': DashScope text-embedding-v4 (1024维)
 * - 'large': OpenAI text-embedding-3-large (3072维)
 * - 'small': OpenAI text-embedding-3-small (1536维)
 */
export type EmbeddingModel = 'v4' | 'large' | 'small';

/**
 * Embedding 生成选项
 */
export interface EmbeddingOptions {
  /** 模型类型 */
  model?: EmbeddingModel;
  /** 向量维度 */
  dimensions?: number;
  /** 强制重新生成（忽略缓存） */
  force?: boolean;
  /** 提供商选择 */
  provider?: EmbeddingProvider;
  /** 文本类型（仅 DashScope） */
  textType?: DashScopeTextType;
}

/**
 * 统一的 Embedding 结果
 */
export interface EmbeddingResult {
  /** 向量数据 */
  embedding: number[];
  /** 使用的模型名称 */
  model: string;
  /** 向量维度 */
  dimensions: number;
  /** Token 使用量 */
  token_usage: number;
  /** 提供商 */
  provider: EmbeddingProvider;
}

/**
 * 批量 Embedding 结果
 */
export interface BatchEmbeddingResult {
  /** 成功的结果 */
  results: EmbeddingResult[];
  /** 失败的索引和错误 */
  errors: Array<{
    index: number;
    text: string;
    error: Error;
  }>;
  /** 总 Token 使用量 */
  total_tokens: number;
  /** 成功数量 */
  success_count: number;
  /** 失败数量 */
  error_count: number;
}

// ============================================================================
// 缓存相关类型
// ============================================================================

/**
 * 缓存键
 */
export interface EmbeddingCacheKey {
  text: string;
  model: string;
  provider: EmbeddingProvider;
}

/**
 * 缓存值
 */
export interface EmbeddingCacheValue {
  result: EmbeddingResult;
  timestamp: number;
  hit_count: number;
}

// ============================================================================
// 配置类型
// ============================================================================

/**
 * Embedding 服务配置
 */
export interface EmbeddingServiceConfig {
  /** DashScope API Key */
  dashscopeApiKey?: string;
  /** OpenRouter API Key */
  openrouterApiKey?: string;
  /** 默认提供商 */
  defaultProvider: EmbeddingProvider;
  /** 默认模型 */
  defaultModel: EmbeddingModel;
  /** 重试次数 */
  maxRetries: number;
  /** 请求超时（毫秒） */
  requestTimeout: number;
  /** 批量处理并发数 */
  batchConcurrency: number;
  /** 批量处理最大大小 */
  maxBatchSize: number;
  /** 缓存启用 */
  cacheEnabled: boolean;
  /** 缓存最大容量 */
  cacheMaxSize: number;
  /** 缓存 TTL（毫秒） */
  cacheTTL: number;
}

// ============================================================================
// 统计和监控类型
// ============================================================================

/**
 * Embedding 操作统计
 */
export interface EmbeddingStats {
  /** 总请求数 */
  total_requests: number;
  /** 成功数 */
  success_count: number;
  /** 失败数 */
  error_count: number;
  /** 缓存命中数 */
  cache_hits: number;
  /** 总 Token 使用 */
  total_tokens: number;
  /** 平均延迟（毫秒） */
  avg_latency: number;
  /** 最后更新时间 */
  last_updated: Date;
}

/**
 * 性能指标
 */
export interface PerformanceMetrics {
  /** 操作名称 */
  operation: string;
  /** 开始时间 */
  start_time: number;
  /** 结束时间 */
  end_time: number;
  /** 持续时间（毫秒） */
  duration: number;
  /** 是否成功 */
  success: boolean;
  /** Token 使用 */
  tokens?: number;
  /** 错误信息 */
  error?: string;
}
