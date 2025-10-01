// Supabase服务端配置（Server Components）
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest } from 'next/server'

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