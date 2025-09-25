'use client'

import { useEffect, useState, use } from 'react'
import { useAuthStore } from '@/store/auth-store'

let initPromise: Promise<void> | null = null

function AuthInitializer({ children }: { children: React.ReactNode }) {
  const initialize = useAuthStore((state) => state.initialize)
  const initialized = useAuthStore((state) => state.initialized)
  const [isClient, setIsClient] = useState(false)

  useEffect(() => {
    setIsClient(true)
  }, [])

  // 创建或获取初始化Promise
  if (isClient && !initialized && !initPromise) {
    initPromise = initialize().finally(() => {
      initPromise = null
    })
  }

  // 如果有正在进行的初始化，使用use()来挂起
  if (initPromise) {
    use(initPromise)
  }

  // 服务端渲染期间
  if (!isClient) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-400">正在初始化...</p>
        </div>
      </div>
    )
  }

  // 等待初始化完成
  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-400">正在初始化认证...</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode
}) {
  return <AuthInitializer>{children}</AuthInitializer>
}