import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'
import type { Database } from '@/lib/supabase/database.types'

/**
 * Stage 1 Task 1.4: 中间件逻辑精简
 * - 提取JWT验证函数到外部，避免每次请求重复定义
 * - 提取路径检查逻辑，减少代码重复
 * - 优化控制流，减少嵌套层级
 */

// 公开路径配置（不需要认证）
const PUBLIC_PATHS = ['/login', '/register', '/auth', '/debug-auth', '/test-gantt', '/@vite', '/_next']
const PUBLIC_API_PATHS = ['/api/auth', '/api/health']

/**
 * 验证JWT token格式（防止注入攻击）
 * JWT格式: header.payload.signature (3部分，使用base64编码)
 */
function isValidJWT(token: string): boolean {
  const parts = token.split('.')
  if (parts.length !== 3) return false

  // 验证每部分是否是合法的base64
  const base64Regex = /^[A-Za-z0-9_-]+$/
  return parts.every(part => base64Regex.test(part) && part.length > 0)
}

/**
 * 检查路径是否为公开路径
 */
function isPublicPath(path: string): boolean {
  return PUBLIC_PATHS.some(p => path.startsWith(p)) ||
         PUBLIC_API_PATHS.some(p => path.startsWith(p))
}

/**
 * 检查路径是否为API路径
 */
function isApiPath(path: string): boolean {
  return path.startsWith('/api/')
}

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname

  // 处理 OPTIONS 请求（CORS 预检）
  if (req.method === 'OPTIONS') {
    return new NextResponse(null, {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Refresh-Token',
        'Access-Control-Max-Age': '86400',
      },
    })
  }

  // 开发环境的客户端与 HMR 资源直接放行
  if (path.startsWith('/@vite') || path.startsWith('/_next')) {
    return NextResponse.next()
  }

  // 提前返回：公开路径不需要认证检查
  if (isPublicPath(path)) {
    return NextResponse.next()
  }

  // 创建响应对象并添加时区信息
  const timezoneOffset = req.cookies.get('timezone-offset')?.value || '0'
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-timezone-offset', timezoneOffset)

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  })

  try {
    // 检查Authorization header（用于API测试）
    const authHeader = req.headers.get('Authorization')
    const refreshTokenHeader = req.headers.get('X-Refresh-Token')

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

    // 如果有Authorization header，设置session（用于API测试）
    if (authHeader?.startsWith('Bearer ') && refreshTokenHeader) {
      const accessToken = authHeader.substring(7)

      // 验证access token格式，防止注入
      if (!isValidJWT(accessToken)) {
        console.warn('[Middleware] Invalid access token format')
        return isApiPath(path)
          ? NextResponse.json({ error: '无效的认证令牌' }, { status: 401 })
          : NextResponse.redirect(new URL('/login?error=invalid_token', req.url))
      }

      await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshTokenHeader,
      })
    }

    // 获取用户会话
    const { data: { user } } = await supabase.auth.getUser()

    // 没有用户会话时，返回未授权
    if (!user) {
      console.log(`[Middleware] No user session for ${path}`)

      return isApiPath(path)
        ? NextResponse.json({ error: '未授权', message: '请先登录' }, { status: 401 })
        : NextResponse.redirect(new URL(`/login?from=${encodeURIComponent(path)}`, req.url))
    }

  } catch (error) {
    console.error('[Middleware] Auth error:', error)

    // 认证错误时拒绝访问
    return isApiPath(path)
      ? NextResponse.json({ error: '认证服务异常', message: '请稍后重试' }, { status: 503 })
      : NextResponse.redirect(new URL('/login?error=auth_error', req.url))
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
    '/((?!_next|_next/static|_next/image|_next/webpack-hmr|favicon.ico|public|.well-known|@vite).*)',
  ],
}
