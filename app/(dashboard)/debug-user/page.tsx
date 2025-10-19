'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function DebugUserPage() {
  const [userInfo, setUserInfo] = useState<any>(null)
  const [projects, setProjects] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadUserInfo() {
      const supabase = createClient()

      // 获取当前用户
      const { data: { user } } = await supabase.auth.getUser()
      setUserInfo(user)

      if (user) {
        // 获取用户的项目成员关系
        const { data: memberships } = await supabase
          .from('project_members')
          .select(`
            project_id,
            role,
            projects:project_id (
              id,
              name
            )
          `)
          .eq('user_id', user.id)

        setProjects(memberships || [])
      }

      setLoading(false)
    }

    loadUserInfo()
  }, [])

  if (loading) {
    return <div className="p-8">加载中...</div>
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">用户调试信息</h1>

      <div className="bg-gray-800 p-6 rounded-lg mb-6">
        <h2 className="text-xl font-semibold mb-4">当前用户</h2>
        {userInfo ? (
          <div className="space-y-2 font-mono text-sm">
            <div><span className="text-gray-400">ID:</span> {userInfo.id}</div>
            <div><span className="text-gray-400">Email:</span> {userInfo.email}</div>
            <div><span className="text-gray-400">Created:</span> {new Date(userInfo.created_at).toLocaleString('zh-CN')}</div>
          </div>
        ) : (
          <div className="text-red-400">未登录</div>
        )}
      </div>

      <div className="bg-gray-800 p-6 rounded-lg">
        <h2 className="text-xl font-semibold mb-4">项目成员关系</h2>
        {projects.length > 0 ? (
          <div className="space-y-2">
            {projects.map((membership: any) => (
              <div key={membership.project_id} className="border-l-2 border-blue-500 pl-4 py-2">
                <div className="font-semibold">{membership.projects?.name || '未知项目'}</div>
                <div className="text-sm text-gray-400">
                  角色: {membership.role} | 项目ID: {membership.project_id}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-yellow-400">您还没有加入任何项目</div>
        )}
      </div>

      <div className="mt-6 p-4 bg-blue-900/30 border border-blue-500 rounded-lg">
        <h3 className="font-semibold mb-2">💡 如果您看到403错误:</h3>
        <ul className="list-disc list-inside space-y-1 text-sm text-gray-300">
          <li>检查您是否是该项目的成员</li>
          <li>运行修复脚本: <code className="bg-gray-700 px-2 py-1 rounded">npm run fix:project-members</code></li>
          <li>联系项目管理员将您添加为成员</li>
        </ul>
      </div>
    </div>
  )
}
