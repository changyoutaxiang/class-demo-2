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
    if (state.initialized) {
      return
    }

    // 如果已经在加载中，等待
    if (state.loading) {
      // 返回一个 Promise，等待初始化完成
      return new Promise<void>((resolve) => {
        const unsubscribe = useAuthStore.subscribe((state) => {
          if (state.initialized || !state.loading) {
            unsubscribe()
            resolve()
          }
        })
      })
    }

    try {
      set({ loading: true })

      // 获取当前会话 - 添加超时
      const sessionPromise = supabase.auth.getSession()
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Session fetch timeout')), 3000)
      )

      const result = await Promise.race([
        sessionPromise,
        timeoutPromise
      ]).catch(() => ({ data: { session: null }, error: null })) as any

      const { data: { session }, error } = result

      if (error) {
        console.error('Error getting session:', error)
      }

      // 无论成功与否，都设置为已初始化
      set({
        user: session?.user ?? null,
        session: session ?? null,
        loading: false,
        initialized: true,
      })

      // 监听认证状态变化
      if (typeof window !== 'undefined') {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
          // 忽略 INITIAL_SESSION 事件
          if (event === 'INITIAL_SESSION') {
            return
          }

          console.log('Auth state changed:', event, session?.user?.email)

          // 异步更新状态
          requestAnimationFrame(() => {
            set({
              user: session?.user ?? null,
              session: session ?? null,
              loading: false,
            })
          })
        })

        // 存储订阅
        (window as any).__authSubscription = subscription
      }
    } catch (error) {
      console.error('Error initializing auth:', error)
      // 确保总是设置为已初始化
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