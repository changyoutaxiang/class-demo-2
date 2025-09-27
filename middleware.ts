import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'
import type { Database } from '@/lib/supabase/database.types'

export async function middleware(req: NextRequest) {
  // 创建响应对象
  const response = NextResponse.next({
    request: {
      headers: req.headers,
    },
  })

  // 获取当前路径
  const path = req.nextUrl.pathname

  // 定义公开路径（不需要认证）- 注意添加了 debug-auth
  const publicPaths = ['/login', '/register', '/auth', '/debug-auth', '/api/auth']
  const isPublicPath = publicPaths.some(p => path.startsWith(p))

  // 如果是公开路径，直接返回，不做任何处理
  if (isPublicPath) {
    return response
  }

  try {
    // 创建 Supabase 客户端
    const supabase = createServerClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return req.cookies.get(name)?.value
          },
          set(name: string, value: string, options: any) {
            // 更新 cookie
            response.cookies.set({
              name,
              value,
              ...options,
            })
          },
          remove(name: string, options: any) {
            // 删除 cookie
            response.cookies.set({
              name,
              value: '',
              ...options,
            })
          },
        },
      }
    )

    // 获取用户会话
    const { data: { user }, error } = await supabase.auth.getUser()

    // 只有在非公开路径且没有用户会话时才重定向
    if (!user && !isPublicPath) {
      console.log(`No user session for ${path}, redirecting to login`)
      const redirectUrl = new URL('/login', req.url)
      redirectUrl.searchParams.set('from', path)
      return NextResponse.redirect(redirectUrl)
    }

  } catch (error) {
    console.error('Middleware error:', error)
    // 发生错误时允许访问，避免阻塞
  }

  return response
}

export const config = {
  matcher: [
    /*
     * 匹配所有请求路径，除了:
     * - _next/static (静态文件)
     * - _next/image (图片优化)
     * - favicon.ico (favicon文件)
     * - public 文件夹中的文件
     * - .well-known (认证相关)
     */
    '/((?!_next/static|_next/image|favicon.ico|public|.well-known).*)',
  ],
}