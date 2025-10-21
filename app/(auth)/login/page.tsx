'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Eye, EyeOff, Mail, Lock, LogIn } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { toast } from 'sonner'

export default function LoginPage() {
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })
  const isRedirecting = useRef(false)

  // 检查是否已经登录
  useEffect(() => {
    // 只在客户端执行
    if (typeof window === 'undefined') return

    const checkSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (session && !isRedirecting.current) {
          // 如果已登录，直接跳转到工作台
          isRedirecting.current = true
          const from = searchParams.get('from') || '/workspace'
          window.location.href = from // 使用 window.location 确保跳转
        }
      } catch (error) {
        console.error('Error checking session:', error)
      }
    }
    checkSession()
  }, [searchParams])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (error) setError('')
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()

    if (isRedirecting.current) return // 防止重复提交

    setLoading(true)
    setError('')

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      })

      if (error) {
        console.error('Login error:', error)
        setError(error.message === 'Invalid login credentials' ? '邮箱或密码错误' : error.message)
        setLoading(false)
        return
      }

      if (data.session) {
        toast.success('登录成功！')
        isRedirecting.current = true

        // 获取跳转目标,默认跳转到工作台
        const from = searchParams.get('from') || '/workspace'

        // 使用 window.location.href 强制页面刷新和跳转
        // 这确保中间件能正确识别新的认证状态
        setTimeout(() => {
          window.location.href = from
        }, 100) // 短暂延迟确保 session 已保存
      }
    } catch (error) {
      console.error('Login error:', error)
      setError('登录过程中发生错误，请稍后重试')
      setLoading(false)
    }
  }

  // 如果正在重定向，显示加载状态
  if (isRedirecting.current) {
    return (
      <Card className="w-full shadow-xl border-0">
        <CardContent className="py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">登录成功，正在跳转...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full shadow-xl border-0">
      <CardHeader className="space-y-1 pb-6">
        <CardTitle className="text-2xl font-bold text-center flex items-center justify-center gap-2">
          <LogIn className="h-6 w-6 text-blue-600" />
          登录账户
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleLogin} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-medium">
              邮箱地址
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="请输入您的邮箱"
                value={formData.email}
                onChange={handleInputChange}
                className="pl-10"
                required
                disabled={loading}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-sm font-medium">
              密码
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="请输入您的密码"
                value={formData.password}
                onChange={handleInputChange}
                className="pl-10 pr-10"
                required
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 h-4 w-4 text-gray-400 hover:text-gray-600"
                disabled={loading}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={loading || !formData.email || !formData.password}
          >
            {loading ? (
              <div className="flex items-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                登录中...
              </div>
            ) : (
              '登录'
            )}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm">
          <span className="text-gray-600">还没有账户？</span>
          <Link
            href="/register"
            className="ml-1 text-blue-600 hover:text-blue-500 font-medium hover:underline"
          >
            立即注册
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}