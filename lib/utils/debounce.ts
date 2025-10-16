/**
 * 防抖函数返回类型
 * 兼容 lodash debounce API
 */
export interface DebouncedFunc<T extends (...args: any[]) => any> {
  (...args: Parameters<T>): void;
  cancel: () => void;
  flush: () => void;
}

/**
 * 轻量级 debounce 实现
 * 替代 lodash-es 的 debounce,减少 bundle 大小
 *
 * @param func - 要防抖的函数
 * @param wait - 等待时间(毫秒)
 * @param immediate - 是否立即执行
 * @returns 防抖后的函数(带 cancel 和 flush 方法)
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number = 300,
  immediate: boolean = false
): DebouncedFunc<T> {
  let timeout: NodeJS.Timeout | null = null;
  let lastArgs: Parameters<T> | null = null;

  const executedFunction = function (...args: Parameters<T>) {
    lastArgs = args;

    const later = () => {
      timeout = null;
      if (!immediate && lastArgs) {
        func(...lastArgs);
      }
    };

    const callNow = immediate && !timeout;

    if (timeout) {
      clearTimeout(timeout);
    }

    timeout = setTimeout(later, wait);

    if (callNow) {
      func(...args);
    }
  } as DebouncedFunc<T>;

  // cancel 方法：取消待执行的防抖调用
  executedFunction.cancel = () => {
    if (timeout) {
      clearTimeout(timeout);
      timeout = null;
    }
    lastArgs = null;
  };

  // flush 方法：立即执行待执行的防抖调用
  executedFunction.flush = () => {
    if (timeout && lastArgs) {
      clearTimeout(timeout);
      timeout = null;
      func(...lastArgs);
      lastArgs = null;
    }
  };

  return executedFunction;
}

/**
 * 节流函数 (throttle)
 * 额外提供,以防未来需要
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number = 300
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;

  return function executedFunction(...args: Parameters<T>) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}
