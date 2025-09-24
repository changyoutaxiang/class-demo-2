'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase/client'

export default function TestAuthPage() {
  const [status, setStatus] = useState<string>('Testing...')
  const [user, setUser] = useState<any>(null)
  const [error, setError] = useState<string>('')

  useEffect(() => {
    testSupabaseConnection()
  }, [])

  const testSupabaseConnection = async () => {
    try {
      // 测试 Supabase 连接
      setStatus('Testing Supabase connection...')

      // 检查当前会话
      const { data: session, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) {
        throw new Error(`Session error: ${sessionError.message}`)
      }

      setStatus('Connection successful!')
      setUser(session.session?.user || null)

      // 监听认证状态变化
      supabase.auth.onAuthStateChange((event, session) => {
        console.log('Auth state changed:', event, session)
        setUser(session?.user || null)
      })

    } catch (err: any) {
      console.error('Supabase connection error:', err)
      setError(err.message)
      setStatus('Connection failed')
    }
  }

  const testLogin = async () => {
    try {
      setError('')
      setStatus('Testing login...')

      const { data, error } = await supabase.auth.signInWithPassword({
        email: 'wangdong@51talk.com',
        password: 'your-password-here' // 请替换为实际密码
      })

      if (error) {
        throw error
      }

      setStatus('Login successful!')
      setUser(data.user)
    } catch (err: any) {
      console.error('Login error:', err)
      setError(`Login failed: ${err.message}`)
      setStatus('Login failed')
    }
  }

  const testLogout = async () => {
    try {
      setError('')
      setStatus('Testing logout...')

      const { error } = await supabase.auth.signOut()
      if (error) throw error

      setStatus('Logout successful!')
      setUser(null)
    } catch (err: any) {
      console.error('Logout error:', err)
      setError(`Logout failed: ${err.message}`)
      setStatus('Logout failed')
    }
  }

  return (
    <div className="min-h-screen p-8 bg-gray-100">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">Supabase Authentication Test</h1>

        <div className="bg-white p-6 rounded-lg shadow mb-6">
          <h2 className="text-lg font-semibold mb-4">Connection Status</h2>
          <p className="mb-2"><strong>Status:</strong> {status}</p>
          {error && (
            <p className="text-red-600 mb-2"><strong>Error:</strong> {error}</p>
          )}
          <p className="mb-4"><strong>User:</strong> {user ? user.email : 'Not logged in'}</p>

          <div className="space-x-4">
            <button
              onClick={testLogin}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Test Login
            </button>
            <button
              onClick={testLogout}
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Test Logout
            </button>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Environment Variables</h2>
          <p><strong>NEXT_PUBLIC_SUPABASE_URL:</strong> {process.env.NEXT_PUBLIC_SUPABASE_URL || 'Missing'}</p>
          <p><strong>NEXT_PUBLIC_SUPABASE_ANON_KEY:</strong> {process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? 'Present' : 'Missing'}</p>
        </div>

        <div className="mt-6">
          <a
            href="/login"
            className="text-blue-600 hover:underline"
          >
            Back to Login
          </a>
        </div>
      </div>
    </div>
  )
}