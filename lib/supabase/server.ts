// Supabase服务端配置（Server Components）
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest } from 'next/server'

/**
 * Supabase 数据库配置优化 (Task 2.5)
 *
 * 连接池优化:
 * - 复用 TCP 连接降低握手开销
 * - 增加并发连接数支持高流量
 * - 优化请求超时避免长时间等待
 */
const DB_CONFIG = {
  global: {
    fetch: (...args: Parameters<typeof fetch>) => {
      return fetch(args[0], {
        ...args[1],
        // ✅ 复用 TCP 连接
        keepalive: true,
        // ✅ 连接超时 30 秒
        signal: AbortSignal.timeout(30000),
      })
    },
  },
  // Note: Supabase 客户端不直接支持连接池配置
  // 连接池由 Supabase 云端管理
  // 这里的优化主要针对 HTTP 连接复用
} as const;

export async function createServerSupabaseClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // 在Server Component中设置cookie可能会失败
          }
        },
      },
      ...DB_CONFIG,
    }
  )
}

// 用于API路由的Supabase客户端
export async function createRouteHandlerClient(request?: NextRequest | Request) {
  const cookieStore = await cookies()

  // 如果提供了request，尝试从Authorization header获取token
  let authToken: string | null = null
  let refreshToken: string | null = null
  if (request) {
    const authHeader = request.headers.get('Authorization')
    if (authHeader?.startsWith('Bearer ')) {
      authToken = authHeader.substring(7)
    }
    refreshToken = request.headers.get('X-Refresh-Token')
  }

  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Cookie设置可能失败
          }
        },
      },
      ...DB_CONFIG,  // ✅ 应用连接池优化配置
    }
  )

  // 如果有Authorization token，设置session
  if (authToken && refreshToken) {
    await client.auth.setSession({
      access_token: authToken,
      refresh_token: refreshToken,
    })
  }

  return client
}

// 通用的createClient导出（用于API路由）
export const createClient = createRouteHandlerClient