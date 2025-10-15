/**
 * 带重试机制的 fetch 工具函数
 *
 * 功能:
 * - 自动重试失败的请求
 * - 指数退避策略
 * - 可配置的重试次数和延迟
 */

interface FetchWithRetryOptions {
  /** 最大重试次数，默认 3 */
  maxRetries?: number;
  /** 初始重试延迟（毫秒），默认 1000ms */
  initialDelay?: number;
  /** 是否使用指数退避，默认 true */
  exponentialBackoff?: boolean;
  /** 哪些状态码需要重试，默认 [429, 500, 502, 503, 504] */
  retryableStatusCodes?: number[];
  /** 重试前的回调函数 */
  onRetry?: (attempt: number, error: Error) => void;
}

const DEFAULT_OPTIONS: Required<FetchWithRetryOptions> = {
  maxRetries: 3,
  initialDelay: 1000,
  exponentialBackoff: true,
  retryableStatusCodes: [429, 500, 502, 503, 504],
  onRetry: () => {},
};

/**
 * 延迟函数
 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 带重试机制的 fetch
 */
export async function fetchWithRetry(
  url: string,
  init?: RequestInit,
  options: FetchWithRetryOptions = {}
): Promise<Response> {
  const config = { ...DEFAULT_OPTIONS, ...options };
  let lastError: Error = new Error('Unknown error');

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      const response = await fetch(url, init);

      // 如果响应成功或不是可重试的状态码，直接返回
      if (
        response.ok ||
        !config.retryableStatusCodes.includes(response.status)
      ) {
        return response;
      }

      // 状态码是可重试的，抛出错误以触发重试
      const errorText = await response.text();
      lastError = new Error(
        `HTTP ${response.status}: ${response.statusText} - ${errorText}`
      );
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }

    // 如果已经是最后一次尝试，不再重试
    if (attempt === config.maxRetries) {
      break;
    }

    // 计算延迟时间
    const delayMs = config.exponentialBackoff
      ? config.initialDelay * Math.pow(2, attempt)
      : config.initialDelay;

    // 调用重试回调
    config.onRetry(attempt + 1, lastError);

    // 等待后重试
    await delay(delayMs);
  }

  // 所有重试都失败，抛出最后一个错误
  throw lastError;
}

/**
 * 专门用于 AI Planner API 的 fetch 工具
 */
export async function fetchPlannerAPI(
  endpoint: string,
  body: unknown,
  options: FetchWithRetryOptions = {}
): Promise<any> {
  const response = await fetchWithRetry(
    `/api/ai/planner/${endpoint}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    {
      maxRetries: 2, // AI 请求通常较慢，减少重试次数
      initialDelay: 2000, // AI 请求失败后等待更久
      onRetry: (attempt, error) => {
        console.warn(
          `[AI Planner] 第 ${attempt} 次重试 ${endpoint}:`,
          error.message
        );
      },
      ...options,
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || `API 请求失败: ${response.status}`);
  }

  return response.json();
}
