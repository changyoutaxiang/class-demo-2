'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'

export default function AuthCallbackPage() {
  const router = useRouter()

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        // 处理认证回调
        const { data, error } = await supabase.auth.getSession()

        if (error) {
          console.error('Auth callback error:', error)
          router.push('/login?error=callback_failed')
          return
        }

        if (data.session?.user) {
          // 确保会话已保存，然后跳转
          await new Promise(resolve => setTimeout(resolve, 1000))
          window.location.href = '/'
        } else {
          router.push('/login')
        }
      } catch (error) {
        console.error('Callback processing error:', error)
        router.push('/login?error=processing_failed')
      }
    }

    handleAuthCallback()
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600 text-lg">正在验证登录状态...</p>
        <p className="text-sm text-gray-500 mt-2">请稍候，即将跳转到主页</p>
      </div>
    </div>
  )
}