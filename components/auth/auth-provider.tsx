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

  useEffect(() => {
    setIsClient(true)
  }, [])

  useEffect(() => {
    if (isClient && !initialized) {
      initialize()
    }
  }, [initialize, initialized, isClient])

  // 在初始化期间显示加载状态
  if (!isClient || !initialized) {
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