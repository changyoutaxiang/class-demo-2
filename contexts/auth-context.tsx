'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { User, Session } from '@supabase/supabase-js'
import { createSupabaseClient } from '@/lib/supabase/client'
import type { Database } from '@/lib/supabase/database.types'

// 注意：客户端创建函数将在 useEffect 内调用，避免服务器端渲染错误

interface AuthContextType {
  user: User | null
  session: Session | null
  loading: boolean
  signOut: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [supabase, setSupabase] = useState<any>(null)

  useEffect(() => {
    // 只在客户端执行
    if (typeof window === 'undefined') return

    // 创建 Supabase 客户端
    const supabaseClient = createSupabaseClient()
    setSupabase(supabaseClient)

    // 获取初始会话
    const initAuth = async () => {
      try {
        const { data: { session }, error } = await supabaseClient.auth.getSession()

        if (error) {
          console.warn('Session fetch error:', error)
        }

        setSession(session)
        setUser(session?.user ?? null)
      } catch (error) {
        console.error('Auth initialization error:', error)
      } finally {
        setLoading(false)
      }
    }

    initAuth()

    // 监听认证状态变化
    const { data: { subscription } } = supabaseClient.auth.onAuthStateChange(
      (event, session) => {
        console.log('Auth state changed:', event, session?.user?.email)
        setSession(session)
        setUser(session?.user ?? null)
        setLoading(false)
      }
    )

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const signOut = async () => {
    if (!supabase) return

    try {
      setLoading(true)
      const { error } = await supabase.auth.signOut()
      if (error) throw error

      setUser(null)
      setSession(null)
    } catch (error) {
      console.error('Error signing out:', error)
    } finally {
      setLoading(false)
    }
  }

  const refreshUser = async () => {
    if (!supabase) return

    try {
      const { data: { user }, error } = await supabase.auth.getUser()
      if (error) throw error

      const { data: { session } } = await supabase.auth.getSession()

      setUser(user)
      setSession(session)
    } catch (error) {
      console.error('Error refreshing user:', error)
    }
  }

  const value = {
    user,
    session,
    loading,
    signOut,
    refreshUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

// 便捷 hooks
export const useUser = () => useAuth().user
export const useSession = () => useAuth().session
export const useAuthLoading = () => useAuth().loading
