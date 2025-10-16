import { create } from 'zustand'
import { User, Session } from '@supabase/supabase-js'

// 延迟导入 supabase client,避免 SSR 问题
let supabaseClient: any = null
const getSupabase = () => {
  if (typeof window === 'undefined') return null
  if (!supabaseClient) {
    // @ts-ignore - 动态导入
    import('@/lib/supabase/client').then(({ supabase }) => {
      supabaseClient = supabase
    })
  }
  return supabaseClient
}

interface AuthState {
  user: User | null
  session: Session | null
  loading: boolean
  initialized: boolean
}

interface AuthActions {
  setUser: (user: User | null) => void
  setSession: (session: Session | null) => void
  setLoading: (loading: boolean) => void
  setInitialized: (initialized: boolean) => void
  signOut: () => Promise<void>
  initialize: () => Promise<void>
  refreshUser: () => Promise<void>
}

type AuthStore = AuthState & AuthActions

export const useAuthStore = create<AuthStore>((set, get) => ({
  // State
  user: null,
  session: null,
  loading: true,
  initialized: false,

  // Actions
  setUser: (user) => set({ user }),
  setSession: (session) => set({ session }),
  setLoading: (loading) => set({ loading }),
  setInitialized: (initialized) => set({ initialized }),

  signOut: async () => {
    try {
      set({ loading: true })
      const supabase = getSupabase()
      if (!supabase) {
        console.warn('Supabase not available')
        set({ loading: false })
        return
      }
      const { error } = await supabase.auth.signOut()
      if (error) throw error

      set({
        user: null,
        session: null,
        loading: false,
      })
    } catch (error) {
      console.error('Error signing out:', error)
      set({ loading: false })
    }
  },

  initialize: async () => {
    // 避免重复初始化
    const state = get()
    if (state.initialized) {
      return
    }

    // SSR 环境下直接返回
    if (typeof window === 'undefined') {
      set({ initialized: true, loading: false })
      return
    }

    set({ loading: true })

    try {
      const supabase = getSupabase()
      if (!supabase) {
        console.warn('Supabase not available during initialization')
        set({ initialized: true, loading: false })
        return
      }

      // 简单地尝试获取会话，不设置超时
      const { data: { session }, error } = await supabase.auth.getSession().catch(() => ({
        data: { session: null },
        error: new Error('Failed to get session')
      }))

      if (error) {
        console.warn('Session fetch error (non-critical):', error)
      }

      // 设置状态
      set({
        user: session?.user ?? null,
        session: session ?? null,
        loading: false,
        initialized: true,
      })

      // 监听认证状态变化
      supabase.auth.onAuthStateChange((event: string, session: Session | null) => {
        // 忽略 INITIAL_SESSION 事件
        if (event === 'INITIAL_SESSION') {
          return
        }

        console.log('Auth state changed:', event, session?.user?.email)

        // 直接更新状态
        set({
          user: session?.user ?? null,
          session: session ?? null,
          loading: false,
        })
      })
    } catch (error) {
      console.error('Critical auth initialization error:', error)
      // 确保总是设置为已初始化
      set({
        user: null,
        session: null,
        loading: false,
        initialized: true,
      })
    }
  },

  refreshUser: async () => {
    try {
      const supabase = getSupabase()
      if (!supabase) {
        console.warn('Supabase not available')
        return
      }

      const { data: { user }, error } = await supabase.auth.getUser()
      if (error) throw error

      const { data: { session } } = await supabase.auth.getSession()

      set({
        user: user,
        session: session,
      })
    } catch (error) {
      console.error('Error refreshing user:', error)
    }
  },
}))

// 辅助 hooks
export const useUser = () => useAuthStore((state) => state.user)
export const useSession = () => useAuthStore((state) => state.session)
export const useAuthLoading = () => useAuthStore((state) => state.loading)
export const useAuthInitialized = () => useAuthStore((state) => state.initialized)