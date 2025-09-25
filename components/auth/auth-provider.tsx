'use client'

import { useEffect, useState } from 'react'
import { useAuthStore } from '@/store/auth-store'

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const initialize = useAuthStore((state) => state.initialize)
  const initialized = useAuthStore((state) => state.initialized)
  const [isClient, setIsClient] = useState(false)
  const [isInitializing, setIsInitializing] = useState(false)

  useEffect(() => {
    setIsClient(true)
  }, [])

  useEffect(() => {
    // 只在客户端且未初始化时执行
    if (isClient && !initialized && !isInitializing) {
      setIsInitializing(true)
      // 使用 setTimeout 避免在渲染期间触发状态更新
      const timer = setTimeout(() => {
        initialize().finally(() => {
          setIsInitializing(false)
        })
      }, 0)
      return () => clearTimeout(timer)
    }
  }, [isClient, initialized, isInitializing, initialize])

  // 服务端渲染期间或客户端未准备好
  if (!isClient) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-400">正在加载...</p>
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
          <p className="text-gray-400">正在初始化...</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}