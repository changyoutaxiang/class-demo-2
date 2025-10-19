/**
 * 项目沙盘页面
 * 提供项目全景汇报中心,聚合关键指标与叙述
 */

import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import dynamic from 'next/dynamic'
import { getProjectSandboxData } from '@/lib/data/project-sandbox'

// 懒加载大型组件以优化首屏加载
const ProjectSandboxView = dynamic(
  () => import('@/components/project-sandbox/ProjectSandboxView').then(mod => ({ default: mod.ProjectSandboxView })),
  {
    loading: () => (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-muted-foreground">加载中...</div>
      </div>
    )
  }
)

export const metadata: Metadata = {
  title: '项目沙盘',
  description: '项目全景汇报中心',
}

interface PageProps {
  params: Promise<{
    projectId: string
  }>
}

export default async function ProjectSandboxPage({ params }: PageProps) {
  try {
    const { projectId } = await params

    // 获取项目沙盘数据
    const data = await getProjectSandboxData(projectId)

    return <ProjectSandboxView data={data} />
  } catch (error) {
    console.error('Failed to load project sandbox:', error)
    notFound()
  }
}
