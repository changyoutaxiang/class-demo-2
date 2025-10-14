/**
 * 笔记本错误处理工具
 * 提供精细化的错误分类和用户友好的错误消息
 */

export enum NotebookErrorType {
  NETWORK = 'network',
  PERMISSION = 'permission',
  NOT_FOUND = 'not_found',
  VALIDATION = 'validation',
  CONFLICT = 'conflict',
  UNKNOWN = 'unknown',
}

export interface NotebookError {
  type: NotebookErrorType;
  message: string;
  userMessage: string;
  originalError?: unknown;
  retryable: boolean;
  code?: string;
}

/**
 * 分析错误类型并返回结构化的错误信息
 */
export function parseNotebookError(error: unknown): NotebookError {
  // 网络错误
  if (error instanceof TypeError && error.message.includes('fetch')) {
    return {
      type: NotebookErrorType.NETWORK,
      message: '网络连接失败',
      userMessage: '网络连接失败，请检查您的网络设置',
      originalError: error,
      retryable: true,
    };
  }

  // HTTP Response 错误
  if (error instanceof Response) {
    const status = error.status;

    // 401 未授权
    if (status === 401) {
      return {
        type: NotebookErrorType.PERMISSION,
        message: '未授权访问',
        userMessage: '登录已过期，请重新登录',
        originalError: error,
        retryable: false,
        code: '401',
      };
    }

    // 403 禁止访问
    if (status === 403) {
      return {
        type: NotebookErrorType.PERMISSION,
        message: '无权限访问',
        userMessage: '您没有权限执行此操作',
        originalError: error,
        retryable: false,
        code: '403',
      };
    }

    // 404 未找到
    if (status === 404) {
      return {
        type: NotebookErrorType.NOT_FOUND,
        message: '笔记不存在',
        userMessage: '笔记不存在或已被删除',
        originalError: error,
        retryable: false,
        code: '404',
      };
    }

    // 409 冲突
    if (status === 409) {
      return {
        type: NotebookErrorType.CONFLICT,
        message: '数据冲突',
        userMessage: '笔记已被其他用户修改，请刷新后重试',
        originalError: error,
        retryable: true,
        code: '409',
      };
    }

    // 422 验证错误
    if (status === 422) {
      return {
        type: NotebookErrorType.VALIDATION,
        message: '数据验证失败',
        userMessage: '提交的数据格式不正确，请检查后重试',
        originalError: error,
        retryable: false,
        code: '422',
      };
    }

    // 500+ 服务器错误
    if (status >= 500) {
      return {
        type: NotebookErrorType.UNKNOWN,
        message: '服务器错误',
        userMessage: '服务器暂时无法处理请求，请稍后重试',
        originalError: error,
        retryable: true,
        code: status.toString(),
      };
    }
  }

  // Error 对象错误
  if (error instanceof Error) {
    // 网络超时
    if (error.message.includes('timeout') || error.message.includes('超时')) {
      return {
        type: NotebookErrorType.NETWORK,
        message: '请求超时',
        userMessage: '网络请求超时，请检查网络连接后重试',
        originalError: error,
        retryable: true,
      };
    }

    // 网络中断
    if (error.message.includes('network') || error.message.includes('网络')) {
      return {
        type: NotebookErrorType.NETWORK,
        message: '网络错误',
        userMessage: '网络连接中断，请检查网络后重试',
        originalError: error,
        retryable: true,
      };
    }

    // 通用 Error
    return {
      type: NotebookErrorType.UNKNOWN,
      message: error.message,
      userMessage: `操作失败：${error.message}`,
      originalError: error,
      retryable: false,
    };
  }

  // 未知错误
  return {
    type: NotebookErrorType.UNKNOWN,
    message: '未知错误',
    userMessage: '发生了未知错误，请稍后重试',
    originalError: error,
    retryable: false,
  };
}

/**
 * 根据错误类型获取操作建议
 */
export function getErrorActionSuggestion(error: NotebookError): string | null {
  switch (error.type) {
    case NotebookErrorType.NETWORK:
      return '请检查网络连接，然后点击重试';
    case NotebookErrorType.PERMISSION:
      if (error.code === '401') {
        return '请重新登录';
      }
      return '请联系管理员获取权限';
    case NotebookErrorType.NOT_FOUND:
      return '笔记可能已被删除，请刷新页面';
    case NotebookErrorType.CONFLICT:
      return '请刷新页面获取最新数据';
    case NotebookErrorType.VALIDATION:
      return '请检查输入的数据格式';
    default:
      return error.retryable ? '请稍后重试' : null;
  }
}

/**
 * 判断错误是否应该触发自动重试
 */
export function shouldAutoRetry(error: NotebookError, retryCount: number): boolean {
  // 最多重试3次
  if (retryCount >= 3) return false;

  // 不可重试的错误直接返回 false
  if (!error.retryable) return false;

  // 网络错误总是重试
  if (error.type === NotebookErrorType.NETWORK) return true;

  // 未知错误且是服务器错误(5xx)才重试
  if (error.type === NotebookErrorType.UNKNOWN && error.code) {
    const statusCode = parseInt(error.code, 10);
    return !isNaN(statusCode) && statusCode >= 500;
  }

  return false;
}

/**
 * 计算重试延迟（指数退避）
 */
export function getRetryDelay(retryCount: number): number {
  // 指数退避：1s, 2s, 4s
  return Math.min(1000 * Math.pow(2, retryCount), 4000);
}
