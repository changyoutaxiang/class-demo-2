import { createBrowserClient } from '@supabase/ssr'
import type { Database } from './database.types'

// 延迟获取环境变量，只在客户端运行时访问
let cachedSupabaseClient: ReturnType<typeof createBrowserClient<Database>> | null = null

function getSupabaseConfig() {
  // 只在客户端环境检查
  if (typeof window === 'undefined') {
    // 服务端返回空配置，不抛出错误
    return { url: '', key: '' }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('Supabase configuration error:', {
      url: supabaseUrl ? 'exists' : 'missing',
      key: supabaseAnonKey ? 'exists' : 'missing',
      env: process.env.NODE_ENV
    })
    throw new Error('Missing Supabase environment variables. Please check your environment configuration.')
  }

  return { url: supabaseUrl, key: supabaseAnonKey }
}

// 创建 Supabase 浏览器客户端（延迟初始化）
export const supabase = new Proxy({} as ReturnType<typeof createBrowserClient<Database>>, {
  get(target, prop) {
    // 只在客户端初始化
    if (typeof window === 'undefined') {
      // 🛡️ 安全防护：明确抛出错误，防止服务端误用
      throw new Error(
        `Supabase browser client cannot be used on the server. ` +
        `Please use 'createClient' from '@/lib/supabase/server' instead.`
      )
    }

    if (!cachedSupabaseClient) {
      const { url, key } = getSupabaseConfig()
      cachedSupabaseClient = createBrowserClient<Database>(url, key)
    }

    return Reflect.get(cachedSupabaseClient, prop)
  }
})

// 创建函数形式的客户端，供组件使用
export function createSupabaseClient() {
  if (typeof window === 'undefined') {
    throw new Error('createSupabaseClient can only be called on the client side.')
  }

  const { url, key } = getSupabaseConfig()
  return createBrowserClient<Database>(url, key)
}