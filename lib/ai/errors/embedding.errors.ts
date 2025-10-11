/**
 * Embedding 服务的自定义错误类层次
 * 提供结构化的错误处理和详细的错误信息
 */

import type { EmbeddingProvider } from '../types/embedding.types';

/**
 * 基础 Embedding 错误类
 */
export class EmbeddingError extends Error {
  public readonly code: string;
  public readonly provider?: EmbeddingProvider;
  public readonly timestamp: Date;
  public readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    code: string = 'EMBEDDING_ERROR',
    provider?: EmbeddingProvider,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'EmbeddingError';
    this.code = code;
    this.provider = provider;
    this.timestamp = new Date();
    this.details = details;

    // 维护正确的原型链
    Object.setPrototypeOf(this, EmbeddingError.prototype);
  }

  /**
   * 转换为 JSON 格式（用于日志）
   */
  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      provider: this.provider,
      timestamp: this.timestamp.toISOString(),
      details: this.details,
      stack: this.stack,
    };
  }
}

/**
 * 网络相关错误
 */
export class NetworkError extends EmbeddingError {
  public readonly statusCode?: number;
  public readonly url?: string;

  constructor(
    message: string,
    provider?: EmbeddingProvider,
    statusCode?: number,
    url?: string,
    details?: Record<string, unknown>
  ) {
    super(message, 'NETWORK_ERROR', provider, {
      ...details,
      statusCode,
      url,
    });
    this.name = 'NetworkError';
    this.statusCode = statusCode;
    this.url = url;

    Object.setPrototypeOf(this, NetworkError.prototype);
  }
}

/**
 * API 错误（API 返回的业务错误）
 */
export class APIError extends EmbeddingError {
  public readonly apiCode?: string;
  public readonly apiMessage?: string;
  public readonly requestId?: string;
  public readonly statusCode?: number;

  constructor(
    message: string,
    provider: EmbeddingProvider,
    apiCode?: string,
    apiMessage?: string,
    requestId?: string,
    statusCode?: number,
    details?: Record<string, unknown>
  ) {
    super(message, 'API_ERROR', provider, {
      ...details,
      apiCode,
      apiMessage,
      requestId,
      statusCode,
    });
    this.name = 'APIError';
    this.apiCode = apiCode;
    this.apiMessage = apiMessage;
    this.requestId = requestId;
    this.statusCode = statusCode;

    Object.setPrototypeOf(this, APIError.prototype);
  }
}

/**
 * 验证错误（输入参数验证失败）
 */
export class ValidationError extends EmbeddingError {
  public readonly field?: string;
  public readonly value?: unknown;

  constructor(
    message: string,
    field?: string,
    value?: unknown,
    details?: Record<string, unknown>
  ) {
    super(message, 'VALIDATION_ERROR', undefined, {
      ...details,
      field,
      value,
    });
    this.name = 'ValidationError';
    this.field = field;
    this.value = value;

    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

/**
 * 配置错误（环境变量或配置缺失）
 */
export class ConfigurationError extends EmbeddingError {
  public readonly missingKey?: string;

  constructor(
    message: string,
    missingKey?: string,
    details?: Record<string, unknown>
  ) {
    super(message, 'CONFIGURATION_ERROR', undefined, {
      ...details,
      missingKey,
    });
    this.name = 'ConfigurationError';
    this.missingKey = missingKey;

    Object.setPrototypeOf(this, ConfigurationError.prototype);
  }
}

/**
 * 超时错误
 */
export class TimeoutError extends EmbeddingError {
  public readonly timeoutMs: number;

  constructor(
    message: string,
    provider: EmbeddingProvider,
    timeoutMs: number,
    details?: Record<string, unknown>
  ) {
    super(message, 'TIMEOUT_ERROR', provider, {
      ...details,
      timeoutMs,
    });
    this.name = 'TimeoutError';
    this.timeoutMs = timeoutMs;

    Object.setPrototypeOf(this, TimeoutError.prototype);
  }
}

/**
 * 速率限制错误
 */
export class RateLimitError extends EmbeddingError {
  public readonly retryAfter?: number;

  constructor(
    message: string,
    provider: EmbeddingProvider,
    retryAfter?: number,
    details?: Record<string, unknown>
  ) {
    super(message, 'RATE_LIMIT_ERROR', provider, {
      ...details,
      retryAfter,
    });
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;

    Object.setPrototypeOf(this, RateLimitError.prototype);
  }
}

/**
 * 批量处理错误
 */
export class BatchProcessingError extends EmbeddingError {
  public readonly failedIndices: number[];
  public readonly totalItems: number;

  constructor(
    message: string,
    provider: EmbeddingProvider,
    failedIndices: number[],
    totalItems: number,
    details?: Record<string, unknown>
  ) {
    super(message, 'BATCH_PROCESSING_ERROR', provider, {
      ...details,
      failedIndices,
      totalItems,
      failureRate: failedIndices.length / totalItems,
    });
    this.name = 'BatchProcessingError';
    this.failedIndices = failedIndices;
    this.totalItems = totalItems;

    Object.setPrototypeOf(this, BatchProcessingError.prototype);
  }
}

// ============================================================================
// 错误工厂函数
// ============================================================================

/**
 * 从 HTTP 响应创建错误
 */
export function createErrorFromResponse(
  response: Response,
  provider: EmbeddingProvider,
  errorData?: unknown
): NetworkError | APIError {
  const statusCode = response.status;
  const url = response.url;

  // 速率限制
  if (statusCode === 429) {
    const retryAfter = response.headers.get('Retry-After');
    return new RateLimitError(
      'API rate limit exceeded',
      provider,
      retryAfter ? parseInt(retryAfter, 10) : undefined,
      { errorData }
    );
  }

  // API 业务错误
  if (statusCode >= 400 && statusCode < 500) {
    const apiError = errorData as { code?: string; message?: string; request_id?: string };
    return new APIError(
      `API error: ${apiError?.message || response.statusText}`,
      provider,
      apiError?.code,
      apiError?.message,
      apiError?.request_id,
      statusCode,
      { errorData }
    );
  }

  // 网络错误
  return new NetworkError(
    `HTTP ${statusCode}: ${response.statusText}`,
    provider,
    statusCode,
    url,
    { errorData }
  );
}

/**
 * 从通用错误创建 EmbeddingError
 */
export function wrapError(
  error: unknown,
  provider?: EmbeddingProvider,
  context?: string
): EmbeddingError {
  // 已经是 EmbeddingError
  if (error instanceof EmbeddingError) {
    return error;
  }

  // Error 实例
  if (error instanceof Error) {
    // 超时错误
    if (error.name === 'AbortError' || error.message.includes('timeout')) {
      return new TimeoutError(
        error.message,
        provider || 'dashscope',
        30000,
        { originalError: error.message }
      );
    }

    // 网络错误
    if (error.message.includes('fetch') || error.message.includes('network')) {
      return new NetworkError(
        error.message,
        provider,
        undefined,
        undefined,
        { originalError: error.message }
      );
    }

    // 通用包装
    return new EmbeddingError(
      context ? `${context}: ${error.message}` : error.message,
      'WRAPPED_ERROR',
      provider,
      { originalError: error.message, originalName: error.name }
    );
  }

  // 字符串错误
  if (typeof error === 'string') {
    return new EmbeddingError(error, 'UNKNOWN_ERROR', provider);
  }

  // 未知错误
  return new EmbeddingError(
    'An unknown error occurred',
    'UNKNOWN_ERROR',
    provider,
    { originalError: error }
  );
}

/**
 * 判断错误是否可重试
 */
export function isRetryableError(error: Error): boolean {
  if (error instanceof NetworkError) {
    // 5xx 错误可重试
    return !error.statusCode || error.statusCode >= 500;
  }

  if (error instanceof TimeoutError) {
    return true;
  }

  if (error instanceof RateLimitError) {
    return true;
  }

  if (error instanceof APIError) {
    // 某些 API 错误可重试
    return error.statusCode ? error.statusCode >= 500 : false;
  }

  // 默认不重试
  return false;
}

/**
 * 获取重试延迟（毫秒）
 */
export function getRetryDelay(error: Error, attempt: number): number {
  // 速率限制错误
  if (error instanceof RateLimitError && error.retryAfter) {
    return error.retryAfter * 1000;
  }

  // 指数退避: 1s, 2s, 4s, 8s...
  return Math.min(Math.pow(2, attempt) * 1000, 30000);
}
