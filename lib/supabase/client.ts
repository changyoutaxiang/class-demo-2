import { createBrowserClient } from '@supabase/ssr'
import type { Database } from './database.types'

// 从环境变量获取配置
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

// 在生产环境中提供更详细的错误信息
if (!supabaseUrl || !supabaseAnonKey) {
  if (typeof window !== 'undefined') {
    console.error('Supabase configuration error:', {
      url: supabaseUrl ? 'exists' : 'missing',
      key: supabaseAnonKey ? 'exists' : 'missing',
      env: process.env.NODE_ENV
    })
  }
  throw new Error('Missing Supabase environment variables. Please check your environment configuration.')
}

// 创建 Supabase 浏览器客户端
export const supabase = createBrowserClient<Database>(
  supabaseUrl,
  supabaseAnonKey
)

// 创建函数形式的客户端，供组件使用
export function createSupabaseClient() {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables.')
  }
  return createBrowserClient<Database>(
    supabaseUrl,
    supabaseAnonKey
  )
}