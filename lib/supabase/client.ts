import { createBrowserClient } from '@supabase/ssr'
import type { Database } from './database.types'

// 获取环境变量
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// 验证环境变量
if (typeof window !== 'undefined' && (!supabaseUrl || !supabaseAnonKey)) {
  console.error('Supabase configuration error:', {
    url: supabaseUrl ? 'exists' : 'missing',
    key: supabaseAnonKey ? 'exists' : 'missing',
    env: process.env.NODE_ENV
  })
}

// 创建单例客户端（仅在浏览器环境）
let browserClient: ReturnType<typeof createBrowserClient<Database>> | null = null

// 导出 supabase 客户端
export const supabase = typeof window !== 'undefined' && supabaseUrl && supabaseAnonKey
  ? (browserClient || (browserClient = createBrowserClient<Database>(supabaseUrl, supabaseAnonKey)))
  : ({} as ReturnType<typeof createBrowserClient<Database>>)

// 创建函数形式的客户端，供组件使用
export function createSupabaseClient() {
  if (typeof window === 'undefined') {
    throw new Error('createSupabaseClient can only be called on the client side.')
  }

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables')
  }

  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey)
}