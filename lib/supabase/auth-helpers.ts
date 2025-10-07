import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import type { Database } from './database.types'

export async function updateSession(request: NextRequest) {
  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: any) {
          // 同时设置请求和响应的cookie
          request.cookies.set({
            name,
            value,
            ...(options as object),
          })
          response.cookies.set({
            name,
            value,
            ...(options as object),
          })
        },
        remove(name: string, options: any) {
          // 同时删除请求和响应的cookie
          request.cookies.set({
            name,
            value: '',
            ...(options as object),
          })
          response.cookies.set({
            name,
            value: '',
            ...(options as object),
          })
        },
      },
    }
  )

  // 这会刷新会话并确保cookie被正确设置
  await supabase.auth.getUser()

  return response
}