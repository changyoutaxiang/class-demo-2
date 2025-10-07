/**
 * API 错误处理系统
 * Day 11: 后端优化 - 统一错误处理
 */

import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';

/**
 * 标准错误码枚举
 */
export enum ErrorCode {
  // 认证错误 (401)
  UNAUTHORIZED = 'UNAUTHORIZED',
  INVALID_TOKEN = 'INVALID_TOKEN',
  SESSION_EXPIRED = 'SESSION_EXPIRED',
  MISSING_CREDENTIALS = 'MISSING_CREDENTIALS',

  // 权限错误 (403)
  FORBIDDEN = 'FORBIDDEN',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  RESOURCE_ACCESS_DENIED = 'RESOURCE_ACCESS_DENIED',

  // 资源错误 (404)
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  PROJECT_NOT_FOUND = 'PROJECT_NOT_FOUND',
  TASK_NOT_FOUND = 'TASK_NOT_FOUND',
  NOTEBOOK_NOT_FOUND = 'NOTEBOOK_NOT_FOUND',
  USER_NOT_FOUND = 'USER_NOT_FOUND',

  // 验证错误 (400)
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',
  MISSING_REQUIRED_FIELD = 'MISSING_REQUIRED_FIELD',
  INVALID_FORMAT = 'INVALID_FORMAT',
  INVALID_DATE_RANGE = 'INVALID_DATE_RANGE',

  // 业务逻辑错误 (422)
  DUPLICATE_RESOURCE = 'DUPLICATE_RESOURCE',
  CONSTRAINT_VIOLATION = 'CONSTRAINT_VIOLATION',
  INVALID_OPERATION = 'INVALID_OPERATION',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',

  // 服务器错误 (500)
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  EXTERNAL_API_ERROR = 'EXTERNAL_API_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
}

/**
 * HTTP 状态码映射
 */
const STATUS_CODE_MAP: Record<ErrorCode, number> = {
  // 401
  [ErrorCode.UNAUTHORIZED]: 401,
  [ErrorCode.INVALID_TOKEN]: 401,
  [ErrorCode.SESSION_EXPIRED]: 401,
  [ErrorCode.MISSING_CREDENTIALS]: 401,

  // 403
  [ErrorCode.FORBIDDEN]: 403,
  [ErrorCode.INSUFFICIENT_PERMISSIONS]: 403,
  [ErrorCode.RESOURCE_ACCESS_DENIED]: 403,

  // 404
  [ErrorCode.RESOURCE_NOT_FOUND]: 404,
  [ErrorCode.PROJECT_NOT_FOUND]: 404,
  [ErrorCode.TASK_NOT_FOUND]: 404,
  [ErrorCode.NOTEBOOK_NOT_FOUND]: 404,
  [ErrorCode.USER_NOT_FOUND]: 404,

  // 400
  [ErrorCode.VALIDATION_ERROR]: 400,
  [ErrorCode.INVALID_INPUT]: 400,
  [ErrorCode.MISSING_REQUIRED_FIELD]: 400,
  [ErrorCode.INVALID_FORMAT]: 400,
  [ErrorCode.INVALID_DATE_RANGE]: 400,

  // 422
  [ErrorCode.DUPLICATE_RESOURCE]: 422,
  [ErrorCode.CONSTRAINT_VIOLATION]: 422,
  [ErrorCode.INVALID_OPERATION]: 422,
  [ErrorCode.QUOTA_EXCEEDED]: 422,

  // 500
  [ErrorCode.INTERNAL_SERVER_ERROR]: 500,
  [ErrorCode.DATABASE_ERROR]: 500,
  [ErrorCode.EXTERNAL_API_ERROR]: 502,
  [ErrorCode.SERVICE_UNAVAILABLE]: 503,
};

/**
 * 用户友好的错误消息映射
 */
const ERROR_MESSAGES: Record<ErrorCode, string> = {
  [ErrorCode.UNAUTHORIZED]: '未授权，请先登录',
  [ErrorCode.INVALID_TOKEN]: '无效的访问令牌',
  [ErrorCode.SESSION_EXPIRED]: '会话已过期，请重新登录',
  [ErrorCode.MISSING_CREDENTIALS]: '缺少认证凭据',

  [ErrorCode.FORBIDDEN]: '无权访问此资源',
  [ErrorCode.INSUFFICIENT_PERMISSIONS]: '权限不足',
  [ErrorCode.RESOURCE_ACCESS_DENIED]: '访问被拒绝',

  [ErrorCode.RESOURCE_NOT_FOUND]: '资源不存在',
  [ErrorCode.PROJECT_NOT_FOUND]: '项目不存在',
  [ErrorCode.TASK_NOT_FOUND]: '任务不存在',
  [ErrorCode.NOTEBOOK_NOT_FOUND]: '笔记本不存在',
  [ErrorCode.USER_NOT_FOUND]: '用户不存在',

  [ErrorCode.VALIDATION_ERROR]: '数据验证失败',
  [ErrorCode.INVALID_INPUT]: '输入数据无效',
  [ErrorCode.MISSING_REQUIRED_FIELD]: '缺少必填字段',
  [ErrorCode.INVALID_FORMAT]: '数据格式错误',
  [ErrorCode.INVALID_DATE_RANGE]: '日期范围无效',

  [ErrorCode.DUPLICATE_RESOURCE]: '资源已存在',
  [ErrorCode.CONSTRAINT_VIOLATION]: '违反数据约束',
  [ErrorCode.INVALID_OPERATION]: '操作无效',
  [ErrorCode.QUOTA_EXCEEDED]: '超出配额限制',

  [ErrorCode.INTERNAL_SERVER_ERROR]: '服务器内部错误',
  [ErrorCode.DATABASE_ERROR]: '数据库操作失败',
  [ErrorCode.EXTERNAL_API_ERROR]: '外部服务调用失败',
  [ErrorCode.SERVICE_UNAVAILABLE]: '服务暂时不可用',
};

/**
 * API 错误接口
 */
export interface APIErrorDetails {
  code: ErrorCode;
  message: string;
  details?: Record<string, any>;
  timestamp: string;
  requestId: string;
  path?: string;
}

/**
 * API 错误类
 */
export class APIError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: Record<string, any>;
  public readonly requestId: string;
  public readonly timestamp: string;

  constructor(
    code: ErrorCode,
    message?: string,
    details?: Record<string, any>
  ) {
    super(message || ERROR_MESSAGES[code]);
    this.name = 'APIError';
    this.code = code;
    this.statusCode = STATUS_CODE_MAP[code];
    this.details = details;
    this.requestId = uuidv4();
    this.timestamp = new Date().toISOString();

    // 维护原型链
    Object.setPrototypeOf(this, APIError.prototype);
  }

  /**
   * 转换为 JSON 响应格式
   */
  toJSON(): APIErrorDetails {
    return {
      code: this.code,
      message: this.message,
      details: this.details,
      timestamp: this.timestamp,
      requestId: this.requestId,
    };
  }

  /**
   * 创建 NextResponse
   */
  toResponse(): NextResponse {
    return NextResponse.json(
      {
        success: false,
        error: this.toJSON(),
      },
      { status: this.statusCode }
    );
  }
}

/**
 * 错误工厂函数
 */
export const createAPIError = {
  unauthorized(message?: string, details?: Record<string, any>) {
    return new APIError(ErrorCode.UNAUTHORIZED, message, details);
  },

  forbidden(message?: string, details?: Record<string, any>) {
    return new APIError(ErrorCode.FORBIDDEN, message, details);
  },

  notFound(
    resource: 'project' | 'task' | 'notebook' | 'user' | 'resource',
    id?: string
  ) {
    const codeMap = {
      project: ErrorCode.PROJECT_NOT_FOUND,
      task: ErrorCode.TASK_NOT_FOUND,
      notebook: ErrorCode.NOTEBOOK_NOT_FOUND,
      user: ErrorCode.USER_NOT_FOUND,
      resource: ErrorCode.RESOURCE_NOT_FOUND,
    };
    return new APIError(codeMap[resource], undefined, { id });
  },

  validation(message: string, details?: Record<string, any>) {
    return new APIError(ErrorCode.VALIDATION_ERROR, message, details);
  },

  invalidInput(field: string, reason: string) {
    return new APIError(ErrorCode.INVALID_INPUT, `字段 ${field} 无效: ${reason}`, {
      field,
      reason,
    });
  },

  missingField(field: string) {
    return new APIError(ErrorCode.MISSING_REQUIRED_FIELD, `缺少必填字段: ${field}`, {
      field,
    });
  },

  duplicate(resource: string, field?: string) {
    return new APIError(
      ErrorCode.DUPLICATE_RESOURCE,
      `${resource} 已存在`,
      { resource, field }
    );
  },

  database(message?: string, details?: Record<string, any>) {
    return new APIError(ErrorCode.DATABASE_ERROR, message, details);
  },

  internal(message?: string, details?: Record<string, any>) {
    return new APIError(ErrorCode.INTERNAL_SERVER_ERROR, message, details);
  },

  externalAPI(service: string, message?: string) {
    return new APIError(
      ErrorCode.EXTERNAL_API_ERROR,
      `外部服务 ${service} 调用失败: ${message}`,
      { service }
    );
  },
};

/**
 * 错误处理中间件
 */
export function handleAPIError(error: unknown): NextResponse {
  console.error('[API Error]', error);

  // 如果是我们的 APIError，直接返回
  if (error instanceof APIError) {
    return error.toResponse();
  }

  // 处理 Supabase 错误
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    'message' in error
  ) {
    const supabaseError = error as { code: string; message: string; details?: string };

    // 常见的 Supabase 错误码映射
    if (supabaseError.code === '23505') {
      // unique_violation
      return createAPIError.duplicate('资源').toResponse();
    }
    if (supabaseError.code === '23503') {
      // foreign_key_violation
      return createAPIError
        .validation('关联的资源不存在', { code: supabaseError.code })
        .toResponse();
    }
    if (supabaseError.code === '42P01') {
      // undefined_table
      return createAPIError
        .database('数据表不存在', { code: supabaseError.code })
        .toResponse();
    }

    // 其他数据库错误
    return createAPIError
      .database(supabaseError.message, {
        code: supabaseError.code,
        details: supabaseError.details,
      })
      .toResponse();
  }

  // 未知错误
  const errorMessage = error instanceof Error ? error.message : '未知错误';
  return createAPIError.internal(errorMessage).toResponse();
}

/**
 * 错误日志记录
 */
export function logAPIError(
  error: APIError,
  context?: {
    userId?: string;
    path?: string;
    method?: string;
    ip?: string;
  }
): void {
  const logData = {
    ...error.toJSON(),
    ...context,
    stack: (error as Error).error.stack,
  };

  // 根据错误级别记录日志
  if (error.statusCode >= 500) {
    console.error('[API ERROR - CRITICAL]', JSON.stringify(logData, null, 2));
  } else if (error.statusCode >= 400) {
    console.warn('[API ERROR - WARNING]', JSON.stringify(logData, null, 2));
  } else {
    console.log('[API ERROR - INFO]', JSON.stringify(logData, null, 2));
  }

  // TODO: 集成外部日志服务（如 Sentry, LogRocket）
}
