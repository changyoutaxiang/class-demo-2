'use client'

import { useEffect, useState, useRef } from 'react'
import { useAuthStore } from '@/store/auth-store'

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const initialize = useAuthStore((state) => state.initialize)
  const initialized = useAuthStore((state) => state.initialized)
  const [isClient, setIsClient] = useState(false)
  const [initError, setInitError] = useState(false)
  const initStartedRef = useRef(false)
  const timeoutRef = useRef<NodeJS.Timeout>()

  useEffect(() => {
    setIsClient(true)
  }, [])

  useEffect(() => {
    // 只在客户端执行，且只执行一次
    if (isClient && !initialized && !initStartedRef.current) {
      initStartedRef.current = true

      // 设置5秒超时，防止无限等待
      timeoutRef.current = setTimeout(() => {
        if (!useAuthStore.getState().initialized) {
          console.error('Auth initialization timeout')
          setInitError(true)
          // 强制设置为已初始化，允许应用继续运行
          useAuthStore.setState({ initialized: true, loading: false })
        }
      }, 5000)

      // 立即开始初始化
      initialize().catch((error) => {
        console.error('Auth initialization error:', error)
        setInitError(true)
      }).finally(() => {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current)
        }
      })
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [isClient, initialized, initialize])

  // 服务端渲染期间
  if (!isClient) {
    return <>{children}</>
  }

  // 初始化错误时，仍然显示内容
  if (initError) {
    console.warn('Auth initialization failed, continuing without auth')
    return <>{children}</>
  }

  // 等待初始化完成（最多5秒）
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