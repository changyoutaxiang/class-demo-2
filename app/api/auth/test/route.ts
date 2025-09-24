import { createRouteHandlerClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const supabase = await createRouteHandlerClient()

    // 获取当前用户
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    // 获取会话
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()

    return NextResponse.json({
      success: true,
      user: user ? {
        id: user.id,
        email: user.email,
        created_at: user.created_at
      } : null,
      session: session ? {
        access_token: session.access_token ? 'exists' : 'missing',
        refresh_token: session.refresh_token ? 'exists' : 'missing',
        expires_at: session.expires_at,
        expires_in: session.expires_in
      } : null,
      errors: {
        userError: userError?.message || null,
        sessionError: sessionError?.message || null
      },
      environment: {
        url: process.env.NEXT_PUBLIC_SUPABASE_URL,
        hasAnonKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        nodeEnv: process.env.NODE_ENV
      }
    })
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}