'use client'

import { useEffect } from 'react'

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode
}) {
  useEffect(() => {
    // 只在客户端执行一次初始化
    if (typeof window !== 'undefined') {
      import('@/store/auth-store').then(({ useAuthStore }) => {
        const initialize = useAuthStore.getState().initialize
        initialize().catch((error) => {
          console.warn('Auth initialization failed:', error)
        })
      }).catch((error) => {
        console.error('Failed to load auth store:', error)
      })
    }
  }, [])

  return <>{children}</>
}