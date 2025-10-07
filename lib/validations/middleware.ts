import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { ValidationError, withApiErrorHandling } from '@/lib/error/error-handler'

export interface ValidationDetail {
  field: string
  message: string
}

export interface ValidationResult<T> {
  success: boolean
  data?: T
  errors?: ValidationDetail[]
}

/**
 * 验证请求体数据
 */
export async function validateRequestBody<T>(
  request: NextRequest,
  schema: z.ZodSchema<T>
): Promise<ValidationResult<T>> {
  try {
    const body = await request.json()
    const result = schema.safeParse(body)

    if (result.success) {
      return {
        success: true,
        data: result.data
      }
    } else {
      return {
        success: false,
        errors: result.error.issues.map(issue => ({
          field: issue.path.join('.'),
          message: issue.message
        }))
      }
    }
  } catch {
    return {
      success: false,
      errors: [{ field: 'body', message: '请求体格式错误，必须是有效的JSON' }]
    }
  }
}

/**
 * 验证查询参数
 */
export function validateSearchParams<T>(
  searchParams: URLSearchParams,
  schema: z.ZodSchema<T>
): ValidationResult<T> {
  try {
    // ✅ 使用明确的类型而不是 any
    const params: Record<string, string> = {}
    searchParams.forEach((value, key) => {
      params[key] = value
    })

    const result = schema.safeParse(params)

    if (result.success) {
      return {
        success: true,
        data: result.data
      }
    } else {
      return {
        success: false,
        errors: result.error.issues.map(issue => ({
          field: issue.path.join('.'),
          message: issue.message
        }))
      }
    }
  } catch {
    return {
      success: false,
      errors: [{ field: 'params', message: '查询参数格式错误' }]
    }
  }
}

/**
 * 验证路径参数
 */
export function validatePathParams<T>(
  params: Record<string, string>,
  schema: z.ZodSchema<T>
): ValidationResult<T> {
  try {
    const result = schema.safeParse(params)

    if (result.success) {
      return {
        success: true,
        data: result.data
      }
    } else {
      return {
        success: false,
        errors: result.error.issues.map(issue => ({
          field: issue.path.join('.'),
          message: issue.message
        }))
      }
    }
  } catch {
    return {
      success: false,
      errors: [{ field: 'path', message: '路径参数格式错误' }]
    }
  }
}

/**
 * 创建验证错误响应
 */
export function createValidationErrorResponse(errors: ValidationDetail[]) {
  const validationError = new ValidationError('输入验证失败', errors)
  throw validationError
}

/**
 * 验证上下文类型
 */
export interface ValidationContext<TBody = unknown, TQuery = unknown, TParams = unknown> {
  params?: TParams
  body?: TBody
  query?: TQuery
}

/**
 * 通用API验证装饰器
 *
 * Next.js 15+: params 是 Promise,需要 await
 *
 * @example
 * ```ts
 * // 定义验证 schema
 * const bodySchema = z.object({ name: z.string() })
 * const querySchema = z.object({ page: z.string().optional() })
 *
 * // 使用类型推断
 * export const POST = withValidation(
 *   async (req, context) => {
 *     const { body } = context // body 自动推断类型
 *     return NextResponse.json({ success: true })
 *   },
 *   { body: bodySchema, query: querySchema }
 * )
 * ```
 */
export function withValidation<TBody = unknown, TQuery = unknown, TParams = unknown>(
  handler: (
    request: NextRequest,
    context: ValidationContext<TBody, TQuery, TParams>
  ) => Promise<NextResponse>,
  validationSchemas?: {
    body?: z.ZodSchema<TBody>
    query?: z.ZodSchema<TQuery>
    params?: z.ZodSchema<TParams>
  }
) {
  return withApiErrorHandling(async (request: NextRequest, routeContext?: unknown) => {
    // 类型守卫：确保 routeContext 存在且有 params
    if (!routeContext || typeof routeContext !== 'object' || !('params' in routeContext)) {
      throw new Error('Invalid route context');
    }

    const contextWithParams = routeContext as { params: Promise<Record<string, string>> };
    // ✅ 使用 Partial 因为字段是逐步填充的
    const context: Partial<ValidationContext<TBody, TQuery, TParams>> = {}

    // Next.js 15+: params 是 Promise,需要 await
    const resolvedParams = await contextWithParams.params

    // 验证路径参数
    if (validationSchemas?.params) {
      const paramsValidation = validatePathParams(resolvedParams, validationSchemas.params)
      if (!paramsValidation.success) {
        createValidationErrorResponse(paramsValidation.errors!)
      }
      // ✅ Zod safeParse 返回的 data 已经是 TParams 类型，不需要断言
      context.params = paramsValidation.data
    } else {
      // ⚠️ 没有 schema 时，这个断言是必要的（将 Record<string, string> 转为 TParams）
      context.params = resolvedParams as unknown as TParams
    }

    // 验证查询参数
    if (validationSchemas?.query) {
      const queryValidation = validateSearchParams(
        request.nextUrl.searchParams,
        validationSchemas.query
      )
      if (!queryValidation.success) {
        createValidationErrorResponse(queryValidation.errors!)
      }
      // ✅ Zod safeParse 返回的 data 已经是 TQuery 类型，不需要断言
      context.query = queryValidation.data
    }

    // 验证请求体（仅对POST、PUT、PATCH请求）
    if (validationSchemas?.body && ['POST', 'PUT', 'PATCH'].includes(request.method)) {
      const bodyValidation = await validateRequestBody(request, validationSchemas.body)
      if (!bodyValidation.success) {
        createValidationErrorResponse(bodyValidation.errors!)
      }
      // ✅ Zod safeParse 返回的 data 已经是 TBody 类型，不需要断言
      context.body = bodyValidation.data
    }

    // ✅ 这里需要断言，因为我们知道在 handler 执行前已经填充了必要的字段
    return await handler(request, context as ValidationContext<TBody, TQuery, TParams>)
  })
}

/**
 * 快速验证助手函数
 */
export class ApiValidator {
  static async validateBody<T>(request: NextRequest, schema: z.ZodSchema<T>) {
    const validation = await validateRequestBody(request, schema)
    if (!validation.success) {
      throw new Error(JSON.stringify(validation.errors))
    }
    return validation.data!
  }

  static validateQuery<T>(searchParams: URLSearchParams, schema: z.ZodSchema<T>) {
    const validation = validateSearchParams(searchParams, schema)
    if (!validation.success) {
      throw new Error(JSON.stringify(validation.errors))
    }
    return validation.data!
  }

  static validateParams<T>(params: unknown, schema: z.ZodSchema<T>) {
    // 类型守卫：确保 params 是对象
    if (!params || typeof params !== 'object') {
      throw new Error('Invalid params: must be an object');
    }
    const validation = validatePathParams(params as Record<string, string>, schema)
    if (!validation.success) {
      throw new Error(JSON.stringify(validation.errors))
    }
    return validation.data!
  }
}

/**
 * 创建标准的错误响应
 */
export function createErrorResponse(message: string, status: number = 400, details?: any) {
  return NextResponse.json(
    {
      error: message,
      ...(details && { details })
    },
    { status }
  )
}

/**
 * 创建标准的成功响应
 */
export function createSuccessResponse(data: unknown, message?: string, status: number = 200) {
  return NextResponse.json(
    {
      success: true,
      data,
      ...(message && { message })
    },
    { status }
  )
}