import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'
import type { Database } from '@/lib/supabase/database.types'

export async function middleware(req: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: req.headers,
    },
  })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return req.cookies.get(name)?.value
        },
        set(name: string, value: string, options: any) {
          req.cookies.set({
            name,
            value,
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: req.headers,
            },
          })
          response.cookies.set({
            name,
            value,
            ...options,
          })
        },
        remove(name: string, options: any) {
          req.cookies.set({
            name,
            value: '',
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: req.headers,
            },
          })
          response.cookies.set({
            name,
            value: '',
            ...options,
          })
        },
      },
    }
  )

  // 获取当前会话
  const { data: { session }, error } = await supabase.auth.getSession()

  // 如果获取会话失败，记录错误但继续处理
  if (error) {
    console.error('Middleware auth error:', error)
  }

  // 定义公共路由（不需要认证）
  const publicPaths = ['/login', '/register', '/auth/callback', '/test-auth']
  const isPublicPath = publicPaths.some(path => req.nextUrl.pathname.startsWith(path))

  // 如果是认证相关的路由且用户已登录，重定向到首页
  if (isPublicPath && session?.user) {
    return NextResponse.redirect(new URL('/', req.url))
  }

  // 如果是受保护的路由且用户未登录，重定向到登录页
  if (!isPublicPath && !session?.user) {
    const redirectUrl = new URL('/login', req.url)
    // 保存原始路径，登录后可以回到这里
    redirectUrl.searchParams.set('from', req.nextUrl.pathname)
    return NextResponse.redirect(redirectUrl)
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
     * - 以 . 开头的文件 (隐藏文件)
     * - api 路由
     */
    '/((?!_next/static|_next/image|favicon.ico|api/|.*\\.).*)',
  ],
}