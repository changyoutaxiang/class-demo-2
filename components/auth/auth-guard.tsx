'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth-store'

interface AuthGuardProps {
  children: React.ReactNode
  fallback?: React.ReactNode
  requireAuth?: boolean
}

function AuthGuardContent({
  children,
  fallback = null,
  requireAuth = true
}: AuthGuardProps) {
  const user = useAuthStore((state) => state.user)
  const loading = useAuthStore((state) => state.loading)
  const initialized = useAuthStore((state) => state.initialized)
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [shouldRedirect, setShouldRedirect] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted && initialized && !loading && requireAuth && !user) {
      setShouldRedirect(true)
      const timer = setTimeout(() => {
        router.push('/login')
      }, 100) // 小延迟避免渲染冲突
      return () => clearTimeout(timer)
    }
  }, [mounted, initialized, loading, user, requireAuth, router])

  // 服务端渲染期间或未挂载时
  if (!mounted) {
    return fallback || (
      <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-white flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          加载中...
        </div>
      </div>
    )
  }

  // 未初始化完成
  if (!initialized || loading) {
    return fallback || (
      <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-white flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          初始化...
        </div>
      </div>
    )
  }

  // 需要认证但用户未登录
  if (requireAuth && !user) {
    if (shouldRedirect) {
      return fallback || (
        <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
          <div className="text-center">
            <p className="text-gray-400 mb-4">正在跳转到登录页...</p>
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          </div>
        </div>
      )
    }
    return fallback || (
      <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-white flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          检查认证...
        </div>
      </div>
    )
  }

  return <>{children}</>
}

export function AuthGuard(props: AuthGuardProps) {
  return (
    <Suspense
      fallback={
        props.fallback || (
          <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
            <div className="text-white flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              加载中...
            </div>
          </div>
        )
      }
    >
      <AuthGuardContent {...props} />
    </Suspense>
  )
}

// 专门用于仪表盘页面的认证保护
export function DashboardAuthGuard({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
          <div className="text-white flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            加载仪表盘...
          </div>
        </div>
      }
    >
      <AuthGuard requireAuth={true}>
        {children}
      </AuthGuard>
    </Suspense>
  )
}