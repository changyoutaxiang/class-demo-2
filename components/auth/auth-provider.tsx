'use client'

import { useEffect, useState } from 'react'
import { useAuthStore } from '@/store/auth-store'

let initializationStarted = false

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const initialize = useAuthStore((state) => state.initialize)
  const initialized = useAuthStore((state) => state.initialized)
  const [isClient, setIsClient] = useState(false)
  const [showLoading, setShowLoading] = useState(true)

  useEffect(() => {
    setIsClient(true)
    // 在客户端后1秒隐藏加载画面
    const timer = setTimeout(() => {
      setShowLoading(false)
    }, 1000)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    // 只在客户端执行，且只执行一次
    if (isClient && !initialized && !initializationStarted) {
      initializationStarted = true

      // 异步初始化，不阻塞渲染
      initialize().catch((error) => {
        console.warn('Auth initialization failed:', error)
      })
    }
  }, [isClient, initialized, initialize])

  // 服务端渲染期间直接返回内容
  if (!isClient) {
    return <>{children}</>
  }

  // 客户端加载后，如果还在初始化且显示加载画面
  if (!initialized && showLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-400">正在初始化...</p>
        </div>
      </div>
    )
  }

  // 超时后或初始化完成后显示内容
  return <>{children}</>
}