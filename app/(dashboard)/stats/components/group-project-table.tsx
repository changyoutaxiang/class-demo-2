import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'
import type { ProjectDetail } from '@/types/stats'

interface GroupProjectTableProps {
  /** 项目列表 */
  projects: ProjectDetail[]
  /** 表格标题 */
  title?: string
  /** Loading状态 */
  loading?: boolean
}

/**
 * 项目组详情表格组件
 *
 * 展示项目组内的项目列表,支持:
 * - 项目名称(可点击跳转)
 * - 状态徽章
 * - 进度条
 * - 任务统计
 * - 风险等级
 */
export function GroupProjectTable({
  projects,
  title = '项目列表',
  loading = false
}: GroupProjectTableProps) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 bg-muted animate-pulse rounded" />
        ))}
      </div>
    )
  }

  if (projects.length === 0) {
    return (
      <div className="text-center text-muted-foreground py-8">
        暂无项目数据
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {title && (
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
      )}

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b text-left">
              <th className="p-3 text-sm font-medium text-muted-foreground">项目名称</th>
              <th className="p-3 text-sm font-medium text-muted-foreground">状态</th>
              <th className="p-3 text-sm font-medium text-muted-foreground">进度</th>
              <th className="p-3 text-sm font-medium text-muted-foreground">任务</th>
              <th className="p-3 text-sm font-medium text-muted-foreground">风险</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project.id} className="border-b hover:bg-muted/50 transition-colors">
                <td className="p-3">
                  <Link
                    href={`/projects/${project.id}/sandbox`}
                    className="text-blue-500 hover:underline font-medium"
                    prefetch={false}
                  >
                    {project.name}
                  </Link>
                </td>
                <td className="p-3">
                  <Badge
                    variant="outline"
                    className={cn(
                      project.status === 'in_progress' && 'bg-green-500/10 text-green-500 border-green-500/20',
                      project.status === 'planning' && 'bg-blue-500/10 text-blue-500 border-blue-500/20',
                      project.status === 'completed' && 'bg-purple-500/10 text-purple-500 border-purple-500/20',
                      project.status === 'archived' && 'bg-gray-500/10 text-gray-500 border-gray-500/20'
                    )}
                  >
                    {getStatusLabel(project.status)}
                  </Badge>
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <Progress
                      value={project.progress_percentage}
                      className="h-2 w-20"
                    />
                    <span className="text-sm text-muted-foreground min-w-[3ch]">
                      {project.progress_percentage}%
                    </span>
                  </div>
                </td>
                <td className="p-3 text-sm">
                  <span className="text-muted-foreground">
                    {project.task_stats?.completed_tasks || 0}/
                    {project.task_stats?.total_tasks || 0}
                  </span>
                </td>
                <td className="p-3">
                  <Badge
                    variant="outline"
                    className={cn(
                      project.risk_info?.risk_level === 'critical' && 'bg-red-500/10 text-red-500 border-red-500/20',
                      project.risk_info?.risk_level === 'high' && 'bg-orange-500/10 text-orange-500 border-orange-500/20',
                      project.risk_info?.risk_level === 'medium' && 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
                      project.risk_info?.risk_level === 'low' && 'bg-green-500/10 text-green-500 border-green-500/20'
                    )}
                  >
                    {getRiskLabel(project.risk_info?.risk_level || 'low')}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/**
 * 获取状态标签
 */
function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    planning: '规划中',
    in_progress: '进行中',
    completed: '已完成',
    archived: '已归档'
  }
  return labels[status] || status
}

/**
 * 获取风险等级标签
 */
function getRiskLabel(level: string): string {
  const labels: Record<string, string> = {
    low: '低风险',
    medium: '中风险',
    high: '高风险',
    critical: '紧急'
  }
  return labels[level] || level
}
