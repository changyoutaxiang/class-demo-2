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
    if (state.initialized || state.loading) {
      return
    }

    try {
      set({ loading: true })

      // 获取当前会话
      const { data: { session }, error } = await supabase.auth.getSession()
      if (error) throw error

      set({
        user: session?.user ?? null,
        session: session ?? null,
        loading: false,
        initialized: true,
      })

      // 监听认证状态变化 - 使用 setTimeout 避免同步更新
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        // 忽略 INITIAL_SESSION 事件，因为我们已经处理过了
        if (event === 'INITIAL_SESSION') {
          return
        }

        console.log('Auth state changed:', event, session?.user?.email)

        // 使用 setTimeout 避免在渲染期间更新状态
        setTimeout(() => {
          set({
            user: session?.user ?? null,
            session: session ?? null,
            loading: false,
          })
        }, 0)
      })

      // 存储订阅以便清理
      if (typeof window !== 'undefined') {
        (window as any).__authSubscription = subscription
      }
    } catch (error) {
      console.error('Error initializing auth:', error)
      set({
        user: null,
        session: null,
        loading: false,
        initialized: true,
      })
    }
  },
}))

// 辅助 hooks
export const useUser = () => useAuthStore((state) => state.user)
export const useSession = () => useAuthStore((state) => state.session)
export const useAuthLoading = () => useAuthStore((state) => state.loading)
export const useAuthInitialized = () => useAuthStore((state) => state.initialized)