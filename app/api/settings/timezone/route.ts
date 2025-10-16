import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';

import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { isValidTimezone, isTimezoneMode } from '@/types/timezone'
import type {
  TimezonePreferenceInput,
  GetTimezonePreferenceResponse,
  UpdateTimezonePreferenceResponse
} from '@/types/timezone'

/**
 * GET /api/settings/timezone
 * 获取用户时区偏好设置
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()

    // 1. 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { data: null, error: 'Unauthorized' } as GetTimezonePreferenceResponse,
        { status: 401 }
      )
    }

    // 2. 查询用户时区偏好
    const { data, error } = await supabase
      .from('user_settings')
      .select('user_id, timezone_mode, timezone_value, timezone_updated_at')
      .eq('user_id', user.id)
      .single()

    if (error) {
      // 如果记录不存在,自动创建默认记录
      if (error.code === 'PGRST116') {
        const { data: newData, error: insertError } = await supabase
          .from('user_settings')
          .insert({
            user_id: user.id,
            timezone_mode: 'auto',
            timezone_value: null
            // timezone_updated_at 由数据库触发器自动生成
          })
          .select('user_id, timezone_mode, timezone_value, timezone_updated_at')
          .single()

        if (insertError) {
          console.error('[GET /api/settings/timezone] Auto-create error for user:', user.id, insertError)
          return NextResponse.json(
            { data: null, error: 'Failed to initialize timezone preference' } as GetTimezonePreferenceResponse,
            { status: 500 }
          )
        }

        return NextResponse.json({
          data: newData
        } as GetTimezonePreferenceResponse)
      }

      console.error('[GET /api/settings/timezone] Error for user:', user.id, error)
      return NextResponse.json(
        { data: null, error: 'Failed to fetch timezone preference' } as GetTimezonePreferenceResponse,
        { status: 500 }
      )
    }

    // 3. 返回成功响应
    return NextResponse.json({
      data: {
        user_id: data.user_id,
        timezone_mode: data.timezone_mode,
        timezone_value: data.timezone_value,
        timezone_updated_at: data.timezone_updated_at
      }
    } as GetTimezonePreferenceResponse)

  } catch (error) {
    console.error('[GET /api/settings/timezone] Unexpected error:', error)
    return NextResponse.json(
      { data: null, error: 'Internal server error' } as GetTimezonePreferenceResponse,
      { status: 500 }
    )
  }
}

/**
 * PUT /api/settings/timezone
 * 更新用户时区偏好设置
 */
export async function PUT(req: NextRequest) {
  try {
    const supabase = await createClient()

    // 1. 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { data: null, error: 'Unauthorized' } as UpdateTimezonePreferenceResponse,
        { status: 401 }
      )
    }

    // 2. 解析请求体
    let body: TimezonePreferenceInput
    try {
      body = await req.json()
    } catch (parseError) {
      return NextResponse.json(
        { data: null, error: 'Invalid request body' } as UpdateTimezonePreferenceResponse,
        { status: 400 }
      )
    }

    const { timezone_mode, timezone_value } = body

    // 3. 验证输入
    // 3.1 验证 timezone_mode
    if (!timezone_mode || !isTimezoneMode(timezone_mode)) {
      return NextResponse.json(
        { data: null, error: 'Invalid timezone_mode. Must be "auto" or "manual"' } as UpdateTimezonePreferenceResponse,
        { status: 400 }
      )
    }

    // 3.2 验证 timezone_value (manual 模式必须提供)
    if (timezone_mode === 'manual') {
      if (!timezone_value) {
        return NextResponse.json(
          { data: null, error: 'timezone_value is required for manual mode' } as UpdateTimezonePreferenceResponse,
          { status: 400 }
        )
      }

      if (!isValidTimezone(timezone_value)) {
        return NextResponse.json(
          { data: null, error: 'Invalid timezone_value. Must be a valid IANA timezone identifier' } as UpdateTimezonePreferenceResponse,
          { status: 400 }
        )
      }
    }

    // 4. 更新或插入时区偏好
    const { data, error } = await supabase
      .from('user_settings')
      .upsert({
        user_id: user.id,
        timezone_mode,
        timezone_value: timezone_mode === 'auto' ? null : timezone_value
        // timezone_updated_at 由数据库触发器自动更新
      }, {
        onConflict: 'user_id'
      })
      .select('user_id, timezone_mode, timezone_value, timezone_updated_at')
      .single()

    if (error) {
      console.error('[PUT /api/settings/timezone] Error for user:', user.id, {
        error,
        input: { timezone_mode, timezone_value }
      })
      return NextResponse.json(
        { data: null, error: 'Failed to update timezone preference' } as UpdateTimezonePreferenceResponse,
        { status: 500 }
      )
    }

    // 5. 返回成功响应
    return NextResponse.json({
      data: {
        user_id: data.user_id,
        timezone_mode: data.timezone_mode,
        timezone_value: data.timezone_value,
        timezone_updated_at: data.timezone_updated_at
      }
    } as UpdateTimezonePreferenceResponse)

  } catch (error) {
    console.error('[PUT /api/settings/timezone] Unexpected error:', error)
    return NextResponse.json(
      { data: null, error: 'Internal server error' } as UpdateTimezonePreferenceResponse,
      { status: 500 }
    )
  }
}
