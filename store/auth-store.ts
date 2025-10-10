import { create } from 'zustand'
import { User, Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase/client'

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

    set({ loading: true })

    try {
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
      if (typeof window !== 'undefined') {
        supabase.auth.onAuthStateChange((event, session) => {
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
      }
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