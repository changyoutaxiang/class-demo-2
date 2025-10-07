import { NextRequest, NextResponse } from 'next/server'

export enum ErrorCode {
  // 通用错误
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  NOT_FOUND = 'NOT_FOUND',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',

  // 业务错误
  PROJECT_NOT_FOUND = 'PROJECT_NOT_FOUND',
  TASK_NOT_FOUND = 'TASK_NOT_FOUND',
  INVALID_PROJECT_STATUS = 'INVALID_PROJECT_STATUS',
  DEPENDENCY_ERROR = 'DEPENDENCY_ERROR',

  // 数据库错误
  DATABASE_ERROR = 'DATABASE_ERROR',
  CONSTRAINT_VIOLATION = 'CONSTRAINT_VIOLATION',

  // AI 错误
  AI_MODEL_ERROR = 'AI_MODEL_ERROR',
  AI_QUOTA_EXCEEDED = 'AI_QUOTA_EXCEEDED',

  // 文件错误
  FILE_TOO_LARGE = 'FILE_TOO_LARGE',
  INVALID_FILE_TYPE = 'INVALID_FILE_TYPE',
}

export interface AppError extends Error {
  code: ErrorCode
  statusCode: number
  details?: any
  timestamp: Date
}

export class CustomError extends Error implements AppError {
  public readonly code: ErrorCode
  public readonly statusCode: number
  public readonly details?: any
  public readonly timestamp: Date

  constructor(
    message: string,
    code: ErrorCode,
    statusCode: number = 500,
    details?: any
  ) {
    super(message)
    this.name = 'CustomError'
    this.code = code
    this.statusCode = statusCode
    this.details = details
    this.timestamp = new Date()

    // 确保错误栈追踪正确
    Error.captureStackTrace(this, CustomError)
  }
}

// 常用错误类型的快捷构造函数
export class ValidationError extends CustomError {
  constructor(message: string, details?: unknown) {
    super(message, ErrorCode.VALIDATION_ERROR, 400, details)
  }
}

export class NotFoundError extends CustomError {
  constructor(resource: string = '资源') {
    super(`${resource}不存在`, ErrorCode.NOT_FOUND, 404)
  }
}

export class UnauthorizedError extends CustomError {
  constructor(message: string = '未授权访问') {
    super(message, ErrorCode.UNAUTHORIZED, 401)
  }
}

export class ForbiddenError extends CustomError {
  constructor(message: string = '禁止访问') {
    super(message, ErrorCode.FORBIDDEN, 403)
  }
}

export class DatabaseError extends CustomError {
  constructor(message: string, details?: unknown) {
    super(message, ErrorCode.DATABASE_ERROR, 500, details)
  }
}

export class AIError extends CustomError {
  constructor(message: string, details?: unknown) {
    super(message, ErrorCode.AI_MODEL_ERROR, 500, details)
  }
}

// 错误映射器 - 将第三方错误转换为我们的错误类型
export function mapSupabaseError(error: unknown): CustomError {
  // 类型守卫：检查 error 是否有 code 属性
  if (!error || typeof error !== 'object' || !('code' in error)) {
    return new DatabaseError('数据库操作失败', error);
  }

  const errorCode = (error as { code: string }).code;
  const errorMessage = 'message' in error && typeof (error as { message: unknown }).message === 'string'
    ? (error as { message: string }).message
    : '数据库操作失败';

  // Supabase 错误代码映射
  switch (errorCode) {
    case '23505': // unique_violation
      return new CustomError(
        '数据已存在，违反唯一性约束',
        ErrorCode.CONSTRAINT_VIOLATION,
        409,
        error
      )
    case '23503': // foreign_key_violation
      return new CustomError(
        '引用的数据不存在',
        ErrorCode.CONSTRAINT_VIOLATION,
        400,
        error
      )
    case '42P01': // undefined_table
      return new CustomError(
        '数据表不存在',
        ErrorCode.DATABASE_ERROR,
        500,
        error
      )
    case 'PGRST116': // no rows returned
      return new NotFoundError('请求的数据')
    default:
      return new DatabaseError(errorMessage, error)
  }
}

export function mapOpenRouterError(error: unknown): CustomError {
  // 类型守卫：检查 error 是否有 status 属性
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status: number }).status;

    if (status === 429) {
      return new CustomError(
        'AI服务调用频率过高，请稍后重试',
        ErrorCode.AI_QUOTA_EXCEEDED,
        429,
        error
      )
    }

    if (status >= 400 && status < 500) {
      return new CustomError(
        'AI请求参数错误',
        ErrorCode.AI_MODEL_ERROR,
        400,
        error
      )
    }
  }

  return new AIError('AI服务暂时不可用', error)
}

// 全局错误处理器
export function handleError(error: unknown): NextResponse {
  console.error('Error occurred:', error)

  // 如果是我们自定义的错误
  if (error instanceof CustomError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          timestamp: error.timestamp.toISOString(),
          ...(process.env.NODE_ENV === 'development' && {
            details: error.details,
            stack: error.stack
          })
        }
      },
      { status: error.statusCode }
    )
  }

  // 处理 Supabase 错误
  if (error && typeof error === 'object' && 'code' in error) {
    const mappedError = mapSupabaseError(error)
    return handleError(mappedError)
  }

  // 处理标准 JavaScript 错误
  if (error instanceof Error) {
    // 检查是否是常见的网络或系统错误
    if (error.message.includes('fetch')) {
      const networkError = new CustomError(
        '网络连接失败，请检查网络连接',
        ErrorCode.INTERNAL_SERVER_ERROR,
        503
      )
      return handleError(networkError)
    }

    // 默认的 Error 处理
    const serverError = new CustomError(
      process.env.NODE_ENV === 'development'
        ? error.message
        : '服务器内部错误',
      ErrorCode.INTERNAL_SERVER_ERROR,
      500,
      process.env.NODE_ENV === 'development' ? error : undefined
    )
    return handleError(serverError)
  }

  // 处理未知错误
  return NextResponse.json(
    {
      success: false,
      error: {
        code: ErrorCode.INTERNAL_SERVER_ERROR,
        message: '未知错误',
        timestamp: new Date().toISOString()
      }
    },
    { status: 500 }
  )
}

// 异步错误处理包装器
export function withErrorHandling<T extends any[], R>(
  fn: (...args: T) => Promise<R>
) {
  return async (...args: T): Promise<R | NextResponse> => {
    try {
      return await fn(...args)
    } catch (error) {
      return handleError(error)
    }
  }
}

// API 路由错误处理装饰器
export function withApiErrorHandling(
  handler: (req: NextRequest, context?: unknown) => Promise<NextResponse>
) {
  return async (req: NextRequest, context?: unknown): Promise<NextResponse> => {
    try {
      return await handler(req, context)
    } catch (error) {
      return handleError(error)
    }
  }
}

// 错误日志记录
export function logError(error: CustomError | Error, context?: string, details?: any) {
  const logData = {
    timestamp: new Date().toISOString(),
    context,
    message: error.message,
    ...(error instanceof CustomError && {
      code: error.code,
      statusCode: error.statusCode,
      details: error.details
    }),
    ...(details && { additionalDetails: details as object }),
    stack: error.stack
  }

  // 在生产环境中，这里可以集成外部日志服务
  console.error('Application Error:', JSON.stringify(logData, null, 2))
}

// 业务逻辑错误断言工具
export function assert(condition: boolean, message: string, code: ErrorCode = ErrorCode.VALIDATION_ERROR, statusCode: number = 400): asserts condition {
  if (!condition) {
    throw new CustomError(message, code, statusCode)
  }
}

// 资源存在性检查
export function assertExists<T>(resource: T | null | undefined, name: string = '资源'): asserts resource is T {
  if (resource === null || resource === undefined) {
    throw new NotFoundError(name)
  }
}