'use client'

import { useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function TestLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [session, setSession] = useState<any>(null)

  // 直接创建新的 Supabase 客户端
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const handleLogin = async () => {
    setMessage('登录中...')

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setMessage(`登录失败: ${error.message}`)
    } else {
      setMessage('登录成功！')
      setSession(data.session)

      // 等待一秒后跳转
      setTimeout(() => {
        window.location.href = '/'
      }, 1000)
    }
  }

  const checkSession = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    setSession(session)
    setMessage(session ? '已登录' : '未登录')
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setSession(null)
    setMessage('已登出')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>测试登录页面</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            type="email"
            placeholder="邮箱"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            type="password"
            placeholder="密码"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <div className="flex gap-2">
            <Button onClick={handleLogin}>登录</Button>
            <Button onClick={checkSession} variant="outline">检查会话</Button>
            <Button onClick={handleLogout} variant="destructive">登出</Button>
          </div>

          {message && (
            <div className="p-4 bg-gray-100 rounded">
              <p className="text-sm">{message}</p>
            </div>
          )}

          {session && (
            <div className="p-4 bg-green-50 rounded">
              <p className="text-sm text-green-800">
                用户: {session.user?.email}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}