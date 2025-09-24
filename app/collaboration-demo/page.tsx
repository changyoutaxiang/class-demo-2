'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ActiveUsersIndicator, EditingWarning } from '@/components/collaboration/active-users-indicator'
import { CollaborativeTaskCard } from '@/components/collaboration/collaborative-task-card'
import { useEditingActivity } from '@/hooks/use-user-activity'
import { useUser } from '@/store/auth-store'
import { useCollaborationStore } from '@/store/collaboration-store'

export default function CollaborationDemoPage() {
  const user = useUser()
  const [selectedTask, setSelectedTask] = useState<string>('demo-task-1')
  const [isEditingDemo, setIsEditingDemo] = useState(false)
  const { startEditing, stopEditing } = useEditingActivity('task', selectedTask)
  const { startTracking, isTracking } = useCollaborationStore()

  useEffect(() => {
    if (!isTracking) {
      startTracking()
    }
  }, [startTracking, isTracking])

  const demoTasks = [
    {
      id: 'demo-task-1',
      name: '设计用户界面原型',
      status: 'in_progress',
      priority: 'high',
      description: '创建移动端用户界面的原型设计'
    },
    {
      id: 'demo-task-2',
      name: '实现后端API接口',
      status: 'todo',
      priority: 'medium',
      description: '开发用户认证相关的API接口'
    },
    {
      id: 'demo-task-3',
      name: '编写单元测试',
      status: 'todo',
      priority: 'low',
      description: '为核心功能模块编写单元测试'
    }
  ]

  const handleStartEditing = () => {
    setIsEditingDemo(true)
    startEditing()
  }

  const handleStopEditing = () => {
    setIsEditingDemo(false)
    stopEditing()
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            实时协作演示页面
          </h1>
          <p className="text-gray-600">
            测试多用户实时协作功能 - 打开多个浏览器窗口或邀请其他用户一起测试
          </p>
        </div>

        {/* 当前用户信息 */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>当前用户</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-semibold">
                {user?.user_metadata?.full_name?.[0] || user?.email?.[0] || 'U'}
              </div>
              <div>
                <p className="font-medium">{user?.user_metadata?.full_name || '用户'}</p>
                <p className="text-sm text-gray-500">{user?.email}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 协作功能演示 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 任务列表 */}
          <div>
            <h2 className="text-xl font-semibold mb-4">任务列表（支持协作）</h2>
            <div className="space-y-4">
              {demoTasks.map((task) => (
                <CollaborativeTaskCard
                  key={task.id}
                  task={task}
                  onEdit={() => {
                    setSelectedTask(task.id)
                    handleStartEditing()
                  }}
                  onView={() => {
                    setSelectedTask(task.id)
                  }}
                >
                  <div>
                    <h3 className="font-medium text-gray-900 mb-2">{task.name}</h3>
                    <p className="text-sm text-gray-600 mb-3">{task.description}</p>
                    <div className="flex items-center space-x-2">
                      <Badge variant={task.priority === 'high' ? 'destructive' : 'secondary'}>
                        {task.priority === 'high' ? '高优先级' : task.priority === 'medium' ? '中优先级' : '低优先级'}
                      </Badge>
                      <Badge variant="outline">
                        {task.status === 'in_progress' ? '进行中' : task.status === 'todo' ? '待办' : '已完成'}
                      </Badge>
                    </div>
                  </div>
                </CollaborativeTaskCard>
              ))}
            </div>
          </div>

          {/* 协作状态控制面板 */}
          <div>
            <h2 className="text-xl font-semibold mb-4">协作控制面板</h2>

            <Card className="mb-4">
              <CardHeader>
                <CardTitle className="text-lg">模拟编辑操作</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="task-select">选择任务</Label>
                  <select
                    id="task-select"
                    value={selectedTask}
                    onChange={(e) => setSelectedTask(e.target.value)}
                    className="w-full p-2 border rounded-md"
                  >
                    {demoTasks.map((task) => (
                      <option key={task.id} value={task.id}>
                        {task.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex space-x-2">
                  <Button
                    onClick={handleStartEditing}
                    disabled={isEditingDemo}
                    className="flex-1"
                  >
                    {isEditingDemo ? '正在编辑...' : '开始编辑'}
                  </Button>
                  <Button
                    onClick={handleStopEditing}
                    disabled={!isEditingDemo}
                    variant="outline"
                    className="flex-1"
                  >
                    停止编辑
                  </Button>
                </div>

                <div className="text-sm text-gray-600">
                  <p>💡 提示：</p>
                  <ul className="list-disc list-inside space-y-1 mt-2">
                    <li>点击"开始编辑"模拟编辑任务</li>
                    <li>其他用户会看到您正在编辑的提示</li>
                    <li>打开多个浏览器窗口测试效果</li>
                    <li>编辑状态会在60秒后自动清除</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            {/* 当前任务的协作状态 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">当前任务协作状态</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <Label>选中任务</Label>
                    <p className="text-sm font-medium">
                      {demoTasks.find(t => t.id === selectedTask)?.name}
                    </p>
                  </div>

                  <div>
                    <Label>活跃用户</Label>
                    <div className="mt-2">
                      <ActiveUsersIndicator
                        resourceId={selectedTask}
                        size="lg"
                        showActivity={true}
                        maxUsers={5}
                      />
                    </div>
                  </div>

                  <EditingWarning resourceId={selectedTask} />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* 使用说明 */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>多用户协作测试指南</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-semibold mb-3">🧪 如何测试</h3>
                <ol className="list-decimal list-inside space-y-2 text-sm">
                  <li>在另一个浏览器窗口中打开此页面</li>
                  <li>注册另一个用户账户</li>
                  <li>两个窗口同时选择同一个任务</li>
                  <li>在其中一个窗口点击"开始编辑"</li>
                  <li>观察另一个窗口的变化</li>
                </ol>
              </div>

              <div>
                <h3 className="font-semibold mb-3">👀 期待效果</h3>
                <ul className="list-disc list-inside space-y-2 text-sm">
                  <li>实时显示其他用户的头像</li>
                  <li>编辑状态的视觉提示（橙色边框）</li>
                  <li>编辑冲突警告</li>
                  <li>活动类型徽章（查看/编辑/创建）</li>
                  <li>60秒后自动清除非活跃状态</li>
                </ul>
              </div>
            </div>

            <div className="mt-6 p-4 bg-blue-50 rounded-lg">
              <h4 className="font-semibold text-blue-900 mb-2">🚀 生产环境使用</h4>
              <p className="text-sm text-blue-800">
                这个协作系统已经集成到任务详情对话框中。在实际使用时，当您打开任务详情时，
                其他用户会看到您正在查看或编辑该任务，从而避免冲突操作。
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}