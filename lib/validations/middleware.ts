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
  } catch (error) {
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
    const params: any = {}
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
  } catch (error) {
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
  params: any,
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
  } catch (error) {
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
 * 通用API验证装饰器
 *
 * Next.js 15+: params 是 Promise,需要 await
 */
export function withValidation<TBody = any, TQuery = any, TParams = any>(
  handler: (
    request: NextRequest,
    context: {
      params?: TParams
      body?: TBody
      query?: TQuery
    }
  ) => Promise<NextResponse>,
  validationSchemas?: {
    body?: z.ZodSchema<TBody>
    query?: z.ZodSchema<TQuery>
    params?: z.ZodSchema<TParams>
  }
) {
  return withApiErrorHandling(async (request: NextRequest, routeContext: { params: Promise<any> }) => {
    const context: any = {}

    // Next.js 15+: params 是 Promise,需要 await
    const resolvedParams = await routeContext.params

    // 验证路径参数
    if (validationSchemas?.params) {
      const paramsValidation = validatePathParams(resolvedParams, validationSchemas.params)
      if (!paramsValidation.success) {
        createValidationErrorResponse(paramsValidation.errors!)
      }
      context.params = paramsValidation.data
    } else {
      context.params = resolvedParams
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
      context.query = queryValidation.data
    }

    // 验证请求体（仅对POST、PUT、PATCH请求）
    if (validationSchemas?.body && ['POST', 'PUT', 'PATCH'].includes(request.method)) {
      const bodyValidation = await validateRequestBody(request, validationSchemas.body)
      if (!bodyValidation.success) {
        createValidationErrorResponse(bodyValidation.errors!)
      }
      context.body = bodyValidation.data
    }

    return await handler(request, context)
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

  static validateParams<T>(params: any, schema: z.ZodSchema<T>) {
    const validation = validatePathParams(params, schema)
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
export function createSuccessResponse(data: any, message?: string, status: number = 200) {
  return NextResponse.json(
    {
      success: true,
      data,
      ...(message && { message })
    },
    { status }
  )
}