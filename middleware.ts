import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'
import type { Database } from '@/lib/supabase/database.types'

export async function middleware(req: NextRequest) {
  // 获取客户端时区偏移量（从 cookie 中读取，由客户端设置）
  const timezoneOffset = req.cookies.get('timezone-offset')?.value || '0'

  // 创建新的 headers 并添加时区信息
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-timezone-offset', timezoneOffset)

  // 创建响应对象
  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })

  // 获取当前路径
  const path = req.nextUrl.pathname

  // 定义公开路径（不需要认证）
  const publicPaths = ['/login', '/register', '/auth', '/debug-auth']
  const isPublicPath = publicPaths.some(p => path.startsWith(p))

  // 定义公开API路径（不需要认证的API）
  const publicApiPaths = ['/api/auth', '/api/health']
  const isPublicApi = publicApiPaths.some(p => path.startsWith(p))

  // 如果是公开路径或公开API，直接返回，不做任何处理
  if (isPublicPath || isPublicApi) {
    return response
  }

  try {
    // 检查是否使用Authorization header（用于API测试）
    const authHeader = req.headers.get('Authorization')
    const refreshTokenHeader = req.headers.get('X-Refresh-Token')

    // ✅ 验证JWT token格式（防止注入攻击）
    function isValidJWT(token: string): boolean {
      // JWT格式: header.payload.signature (3部分，使用base64编码)
      const parts = token.split('.')
      if (parts.length !== 3) return false

      // 验证每部分是否是合法的base64
      const base64Regex = /^[A-Za-z0-9_-]+$/
      return parts.every(part => base64Regex.test(part) && part.length > 0)
    }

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
              ...(options as object),
            })
          },
          remove(name: string, options: any) {
            // 删除 cookie
            response.cookies.set({
              name,
              value: '',
              ...(options as object),
            })
          },
        },
      }
    )

    // 如果有Authorization header，设置session
    if (authHeader?.startsWith('Bearer ') && refreshTokenHeader) {
      const accessToken = authHeader.substring(7)

      // ✅ 验证access token格式，防止注入（refresh token可以是任意格式）
      if (!isValidJWT(accessToken)) {
        console.warn('Invalid access token format detected')
        // 对于API请求，返回401
        if (path.startsWith('/api/')) {
          return NextResponse.json(
            { error: '无效的认证令牌' },
            { status: 401 }
          )
        }
        // 对于页面请求，重定向到登录
        const redirectUrl = new URL('/login', req.url)
        redirectUrl.searchParams.set('error', 'invalid_token')
        return NextResponse.redirect(redirectUrl)
      }

      await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshTokenHeader,
      })
    }

    // 获取用户会话
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { data: { user }, error } = await supabase.auth.getUser()

    // 只有在非公开路径且没有用户会话时才处理
    if (!user && !isPublicPath && !isPublicApi) {
      console.log(`No user session for ${path}`)

      // API路由返回JSON错误
      if (path.startsWith('/api/')) {
        return NextResponse.json(
          { error: '未授权', message: '请先登录' },
          { status: 401 }
        )
      }

      // 页面路由重定向到登录
      const redirectUrl = new URL('/login', req.url)
      redirectUrl.searchParams.set('from', path)
      return NextResponse.redirect(redirectUrl)
    }

  } catch (error) {
    console.error('Middleware error:', error)

    // ❌ 认证错误时不应该允许访问
    // API路由返回JSON错误
    if (path.startsWith('/api/')) {
      return NextResponse.json(
        { error: '认证服务异常', message: '请稍后重试' },
        { status: 503 }
      )
    }

    // 页面路由重定向到登录
    const redirectUrl = new URL('/login', req.url)
    redirectUrl.searchParams.set('error', 'auth_error')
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
     * - public 文件夹中的文件
     * - .well-known (认证相关)
     */
    '/((?!_next/static|_next/image|favicon.ico|public|.well-known).*)',
  ],
}