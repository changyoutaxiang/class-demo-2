'use client'

import { useEffect, useState } from 'react'
import { createSupabaseClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { CheckCircle2, XCircle, AlertCircle, Loader2 } from 'lucide-react'

interface DebugInfo {
  environment: {
    nodeEnv: string | undefined
    isDevelopment: boolean
    isProduction: boolean
    vercelUrl: string | undefined
  }
  supabase: {
    url: string | undefined
    hasAnonKey: boolean
    connectionTest: 'pending' | 'success' | 'failed' | 'error'
    connectionError?: string
    tablesCount?: number
    projectGroups?: number
  }
  openRouter: {
    hasApiKey: boolean
  }
}

export default function DebugPage() {
  const [debugInfo, setDebugInfo] = useState<DebugInfo>({
    environment: {
      nodeEnv: process.env.NODE_ENV,
      isDevelopment: process.env.NODE_ENV === 'development',
      isProduction: process.env.NODE_ENV === 'production',
      vercelUrl: process.env.NEXT_PUBLIC_VERCEL_URL
    },
    supabase: {
      url: process.env.NEXT_PUBLIC_SUPABASE_URL,
      hasAnonKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      connectionTest: 'pending'
    },
    openRouter: {
      hasApiKey: !!process.env.OPENROUTER_API_KEY
    }
  })

  useEffect(() => {
    async function testSupabaseConnection() {
      try {
        const supabase = createSupabaseClient()

        // 测试基础连接 - 获取表信息
        const { data: tables, error: tablesError } = await supabase
          .from('project_groups')
          .select('*', { count: 'exact', head: true })

        if (tablesError) {
          setDebugInfo(prev => ({
            ...prev,
            supabase: {
              ...prev.supabase,
              connectionTest: 'failed',
              connectionError: tablesError.message
            }
          }))
          return
        }

        // 尝试获取项目组数据
        const { data: projectGroups, error: pgError, count } = await supabase
          .from('project_groups')
          .select('*', { count: 'exact' })

        if (pgError) {
          setDebugInfo(prev => ({
            ...prev,
            supabase: {
              ...prev.supabase,
              connectionTest: 'error',
              connectionError: pgError.message
            }
          }))
          return
        }

        setDebugInfo(prev => ({
          ...prev,
          supabase: {
            ...prev.supabase,
            connectionTest: 'success',
            projectGroups: count ?? 0
          }
        }))
      } catch (error) {
        setDebugInfo(prev => ({
          ...prev,
          supabase: {
            ...prev.supabase,
            connectionTest: 'error',
            connectionError: error instanceof Error ? error.message : 'Unknown error'
          }
        }))
      }
    }

    testSupabaseConnection()
  }, [])

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />
      case 'failed':
      case 'error':
        return <XCircle className="w-5 h-5 text-red-500" />
      case 'pending':
        return <Loader2 className="w-5 h-5 animate-spin text-gray-500" />
      default:
        return <AlertCircle className="w-5 h-5 text-yellow-500" />
    }
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6">🔧 Supabase 连接调试</h1>

      <div className="space-y-6">
        {/* 环境信息 */}
        <Card>
          <CardHeader>
            <CardTitle>环境信息</CardTitle>
            <CardDescription>当前部署环境配置</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between">
              <span>Node 环境:</span>
              <Badge variant={debugInfo.environment.isProduction ? 'default' : 'secondary'}>
                {debugInfo.environment.nodeEnv}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span>Vercel URL:</span>
              <code className="text-sm bg-gray-100 px-2 py-1 rounded">
                {debugInfo.environment.vercelUrl || 'Not deployed on Vercel'}
              </code>
            </div>
          </CardContent>
        </Card>

        {/* Supabase 连接状态 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Supabase 连接状态
              {getStatusIcon(debugInfo.supabase.connectionTest)}
            </CardTitle>
            <CardDescription>数据库连接测试结果</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center">
              <span>Supabase URL:</span>
              <Badge variant={debugInfo.supabase.url ? 'success' : 'destructive'}>
                {debugInfo.supabase.url ? '已配置' : '未配置'}
              </Badge>
            </div>

            <div className="flex justify-between items-center">
              <span>Anon Key:</span>
              <Badge variant={debugInfo.supabase.hasAnonKey ? 'success' : 'destructive'}>
                {debugInfo.supabase.hasAnonKey ? '已配置' : '未配置'}
              </Badge>
            </div>

            {debugInfo.supabase.url && (
              <div className="text-sm text-gray-600">
                <span>URL: </span>
                <code className="bg-gray-100 px-2 py-1 rounded">
                  {debugInfo.supabase.url}
                </code>
              </div>
            )}

            {debugInfo.supabase.connectionTest === 'success' && (
              <Alert className="bg-green-50">
                <CheckCircle2 className="h-4 w-4" />
                <AlertTitle>连接成功!</AlertTitle>
                <AlertDescription>
                  成功连接到 Supabase 数据库。找到 {debugInfo.supabase.projectGroups} 个项目组。
                </AlertDescription>
              </Alert>
            )}

            {debugInfo.supabase.connectionError && (
              <Alert variant="destructive">
                <XCircle className="h-4 w-4" />
                <AlertTitle>连接失败</AlertTitle>
                <AlertDescription>
                  {debugInfo.supabase.connectionError}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* OpenRouter 配置 */}
        <Card>
          <CardHeader>
            <CardTitle>OpenRouter AI 配置</CardTitle>
            <CardDescription>AI 功能配置状态</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex justify-between items-center">
              <span>API Key:</span>
              <Badge variant={debugInfo.openRouter.hasApiKey ? 'success' : 'warning'}>
                {debugInfo.openRouter.hasApiKey ? '已配置' : '未配置 (AI 功能不可用)'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* 解决方案提示 */}
        <Card>
          <CardHeader>
            <CardTitle>🚀 部署检查清单</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex items-start gap-2">
                {debugInfo.supabase.url ? '✅' : '❌'}
                <span>在 Vercel 项目设置中配置 NEXT_PUBLIC_SUPABASE_URL</span>
              </div>
              <div className="flex items-start gap-2">
                {debugInfo.supabase.hasAnonKey ? '✅' : '❌'}
                <span>在 Vercel 项目设置中配置 NEXT_PUBLIC_SUPABASE_ANON_KEY</span>
              </div>
              <div className="flex items-start gap-2">
                {debugInfo.supabase.connectionTest === 'success' ? '✅' : '❌'}
                <span>Supabase 数据库连接正常</span>
              </div>
              <div className="flex items-start gap-2">
                {debugInfo.openRouter.hasApiKey ? '✅' : '⚠️'}
                <span>OpenRouter API Key 配置（可选，用于 AI 功能）</span>
              </div>
            </div>

            {debugInfo.supabase.connectionTest !== 'success' && (
              <Alert className="mt-4">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>需要在 Vercel 中配置环境变量</AlertTitle>
                <AlertDescription className="mt-2 space-y-2">
                  <p>请在 Vercel 项目设置 → Environment Variables 中添加以下变量：</p>
                  <ul className="list-disc list-inside text-sm space-y-1">
                    <li>NEXT_PUBLIC_SUPABASE_URL</li>
                    <li>NEXT_PUBLIC_SUPABASE_ANON_KEY</li>
                    <li>SUPABASE_SERVICE_ROLE_KEY</li>
                    <li>OPENROUTER_API_KEY (可选)</li>
                  </ul>
                  <p className="text-sm mt-2">添加后需要重新部署项目才能生效。</p>
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}