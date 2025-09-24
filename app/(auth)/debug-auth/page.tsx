'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function DebugAuthPage() {
  const [sessionInfo, setSessionInfo] = useState<any>(null)
  const [userInfo, setUserInfo] = useState<any>(null)
  const [localStorage, setLocalStorageData] = useState<any>(null)
  const [cookies, setCookies] = useState<string>('')

  const checkAuth = async () => {
    // 检查会话
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()
    setSessionInfo({ session, error: sessionError })

    // 检查用户
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    setUserInfo({ user, error: userError })

    // 检查 localStorage
    const localData: any = {}
    if (typeof window !== 'undefined') {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i)
        if (key && key.includes('supabase')) {
          localData[key] = window.localStorage.getItem(key)
        }
      }
    }
    setLocalStorageData(localData)

    // 检查 cookies
    setCookies(document.cookie)
  }

  const testLogin = async () => {
    const email = prompt('请输入邮箱:')
    const password = prompt('请输入密码:')

    if (email && password) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      console.log('Login result:', { data, error })
      alert(error ? `登录失败: ${error.message}` : '登录成功！')

      setTimeout(checkAuth, 1000)
    }
  }

  const testLogout = async () => {
    const { error } = await supabase.auth.signOut()
    console.log('Logout result:', { error })
    alert(error ? `登出失败: ${error.message}` : '登出成功！')
    setTimeout(checkAuth, 1000)
  }

  useEffect(() => {
    checkAuth()

    // 监听认证状态变化
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('Auth state changed:', event, session)
      checkAuth()
    })

    return () => subscription.unsubscribe()
  }, [])

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>认证调试页面</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Button onClick={checkAuth}>刷新状态</Button>
            <Button onClick={testLogin} variant="outline">测试登录</Button>
            <Button onClick={testLogout} variant="destructive">测试登出</Button>
          </div>

          <div className="space-y-4">
            <div>
              <h3 className="font-bold text-lg">Session 信息:</h3>
              <pre className="bg-gray-100 p-2 rounded text-xs overflow-auto">
                {JSON.stringify(sessionInfo, null, 2)}
              </pre>
            </div>

            <div>
              <h3 className="font-bold text-lg">User 信息:</h3>
              <pre className="bg-gray-100 p-2 rounded text-xs overflow-auto">
                {JSON.stringify(userInfo, null, 2)}
              </pre>
            </div>

            <div>
              <h3 className="font-bold text-lg">LocalStorage (Supabase):</h3>
              <pre className="bg-gray-100 p-2 rounded text-xs overflow-auto">
                {JSON.stringify(localStorage, null, 2)}
              </pre>
            </div>

            <div>
              <h3 className="font-bold text-lg">Cookies:</h3>
              <pre className="bg-gray-100 p-2 rounded text-xs overflow-auto">
                {cookies || '(empty)'}
              </pre>
            </div>

            <div>
              <h3 className="font-bold text-lg">环境变量:</h3>
              <pre className="bg-gray-100 p-2 rounded text-xs overflow-auto">
                {JSON.stringify({
                  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
                  hasAnonKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
                }, null, 2)}
              </pre>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}