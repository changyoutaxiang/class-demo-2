'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth-store'

interface AuthGuardProps {
  children: React.ReactNode
  fallback?: React.ReactNode
  requireAuth?: boolean
}

export function AuthGuard({
  children,
  fallback = null,
  requireAuth = true
}: AuthGuardProps) {
  const user = useAuthStore((state) => state.user)
  const loading = useAuthStore((state) => state.loading)
  const initialized = useAuthStore((state) => state.initialized)
  const router = useRouter()
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
  }, [])

  useEffect(() => {
    // 只在客户端已挂载、初始化完成、不在加载中、需要认证且无用户时跳转
    if (isMounted && initialized && !loading && requireAuth && !user) {
      // 使用 requestAnimationFrame 确保在渲染后跳转
      requestAnimationFrame(() => {
        router.push('/login')
      })
    }
  }, [isMounted, initialized, loading, user, requireAuth, router])

  // SSR 或未挂载时的加载状态
  if (!isMounted) {
    return fallback || (
      <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-white flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          加载中...
        </div>
      </div>
    )
  }

  // 认证初始化中
  if (!initialized || loading) {
    return fallback || (
      <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-white flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          初始化中...
        </div>
      </div>
    )
  }

  // 需要认证但用户未登录
  if (requireAuth && !user) {
    return fallback || (
      <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-center">
          <p className="text-gray-400 mb-4">正在跳转到登录页...</p>
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

// 专门用于仪表盘页面的认证保护
export function DashboardAuthGuard({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard requireAuth={true}>
      {children}
    </AuthGuard>
  )
}