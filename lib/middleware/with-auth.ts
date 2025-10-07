import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

/**
 * 认证上下文 - 传递给路由处理器
 */
export interface AuthContext {
  user: User
  supabase: SupabaseClient<Database>
}

/**
 * 可选认证上下文 - 用户可能为 null
 */
export interface OptionalAuthContext {
  user: User | null
  supabase: SupabaseClient<Database>
}

/**
 * 认证路由处理器类型
 */
export type AuthHandler = (
  req: NextRequest,
  context: AuthContext
) => Promise<NextResponse> | NextResponse

/**
 * 统一认证中间件配置
 */
export interface WithAuthOptions {
  /**
   * 是否允许匿名访问
   * @default false
   */
  allowAnonymous?: boolean

  /**
   * 自定义未认证响应
   */
  onUnauthorized?: () => NextResponse
}

/**
 * 统一认证中间件 - 包装 API 路由处理器
 *
 * @description
 * 提供统一的用户认证和 Supabase 客户端注入:
 * - 自动验证用户认证状态
 * - 注入认证用户和 Supabase 客户端
 * - 统一错误处理
 * - 支持可选的匿名访问
 *
 * @example
 * ```typescript
 * // 基础使用
 * export const POST = withAuth(async (req, { user, supabase }) => {
 *   const taskData: TaskInsert = {
 *     user_id: user.id, // ✅ 自动注入
 *     project_id: projectId,
 *     name: params.name,
 *   };
 *
 *   const { data, error } = await supabase
 *     .from('tasks')
 *     .insert(taskData);
 *
 *   return NextResponse.json({ data });
 * });
 *
 * // 允许匿名访问
 * export const GET = withAuth(
 *   async (req, { user, supabase }) => {
 *     // user 可能为 null
 *     const query = supabase.from('projects').select('*');
 *     if (user) {
 *       query.eq('created_by', user.id);
 *     }
 *     const { data } = await query;
 *     return NextResponse.json({ data });
 *   },
 *   { allowAnonymous: true }
 * );
 * ```
 *
 * @param handler - API 路由处理器
 * @param options - 认证配置选项
 * @returns 包装后的路由处理器
 */
export function withAuth(
  handler: AuthHandler,
  options: WithAuthOptions = {}
): (req: NextRequest) => Promise<NextResponse> {
  const {
    allowAnonymous = false,
    onUnauthorized,
  } = options

  return async (req: NextRequest): Promise<NextResponse> => {
    try {
      // 1. 创建 Supabase 客户端
      const supabase = await createClient()

      // 2. 获取用户认证状态
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()

      // 3. 验证认证状态
      if (authError) {
        console.error('[withAuth] Auth error:', authError)
        return NextResponse.json(
          { error: 'Authentication failed', details: authError.message },
          { status: 401 }
        )
      }

      if (!user && !allowAnonymous) {
        console.warn('[withAuth] Unauthorized access attempt')

        // 使用自定义未认证响应或默认响应
        if (onUnauthorized) {
          return onUnauthorized()
        }

        return NextResponse.json(
          { error: 'Unauthorized', message: '未登录,请先登录' },
          { status: 401 }
        )
      }

      // 4. 调用实际的路由处理器,注入认证上下文
      if (!user && allowAnonymous) {
        // 匿名访问,user 为 null
        return await handler(req, {
          user: null,
          supabase,
        } as OptionalAuthContext as AuthContext) // 类型断言为 allowAnonymous 时需要
      }

      // 已认证用户
      return await handler(req, {
        user: user!,
        supabase,
      })
    } catch (error) {
      // 5. 统一错误处理
      console.error('[withAuth] Unexpected error:', error)

      return NextResponse.json(
        {
          error: 'Internal server error',
          message: error instanceof Error ? error.message : 'Unknown error',
        },
        { status: 500 }
      )
    }
  }
}

/**
 * 简化版认证中间件 - 仅验证用户,不需要额外上下文
 *
 * @example
 * ```typescript
 * export const DELETE = requireAuth(async (req, user) => {
 *   // 只需要用户信息,不需要 Supabase 客户端
 *   return NextResponse.json({ userId: user.id });
 * });
 * ```
 */
export function requireAuth(
  handler: (req: NextRequest, user: User) => Promise<NextResponse> | NextResponse
): (req: NextRequest) => Promise<NextResponse> {
  return withAuth(async (req, { user }) => {
    return await handler(req, user)
  })
}

/**
 * 可选认证中间件 - 用户可能已登录,也可能未登录
 *
 * @example
 * ```typescript
 * export const GET = optionalAuth(async (req, user) => {
 *   if (user) {
 *     // 返回用户特定数据
 *   } else {
 *     // 返回公开数据
 *   }
 * });
 * ```
 */
export function optionalAuth(
  handler: (req: NextRequest, user: User | null) => Promise<NextResponse> | NextResponse
): (req: NextRequest) => Promise<NextResponse> {
  return withAuth(
    async (req, { user }) => {
      return await handler(req, user)
    },
    { allowAnonymous: true }
  )
}
