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

  try {
    // 获取当前会话，增强错误处理
    const { data: { session }, error } = await supabase.auth.getSession()

    // 如果获取会话失败，允许访问（避免阻塞）
    if (error) {
      console.error('Middleware auth error:', error)
      return response
    }

    // 定义公共路由（不需要认证）
    const publicPaths = ['/login', '/register', '/auth/callback', '/test-auth', '/collaboration-demo']
    const isPublicPath = publicPaths.some(path => req.nextUrl.pathname.startsWith(path))

    // 获取用户信息，增加多重检查
    const user = session?.user
    const hasValidSession = session && user && session.expires_at && session.expires_at > Math.floor(Date.now() / 1000)

    // 如果是认证相关的路由且用户已登录，重定向到首页
    if (isPublicPath && hasValidSession) {
      console.log('Redirecting authenticated user from auth page to home')
      return NextResponse.redirect(new URL('/', req.url))
    }

    // 如果是受保护的路由且用户未登录，重定向到登录页
    if (!isPublicPath && !hasValidSession) {
      console.log('Redirecting unauthenticated user to login')
      const redirectUrl = new URL('/login', req.url)
      redirectUrl.searchParams.set('from', req.nextUrl.pathname)
      return NextResponse.redirect(redirectUrl)
    }

    // 为已认证用户添加会话信息到响应头
    if (hasValidSession) {
      response.headers.set('x-user-email', user.email || '')
      response.headers.set('x-user-id', user.id)
    }

  } catch (error) {
    console.error('Middleware critical error:', error)
    // 发生错误时，允许请求通过避免阻塞
    return response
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