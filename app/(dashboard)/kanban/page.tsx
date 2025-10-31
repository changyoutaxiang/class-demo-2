"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { KanbanLoadingSkeleton } from "@/components/common/LoadingSkeletons";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { useProjectDashboard } from "@/hooks/kanban/useProjectDashboard";
import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

// 静态导入小型、总是可见的组件（提升初始渲染速度，减少网络请求）
import { ProjectInfoCard } from "./components/ProjectInfoCard";
import { OKRCard } from "./components/OKRCard";
import { DocumentsCard } from "./components/DocumentsCard";
import { GanttPlaceholder } from "./components/GanttPlaceholder";
import { TeamMembersCard } from "./components/TeamMembersCard";

// Skeleton 加载组件（用于动态导入的组件）
const CardSkeleton = ({ className = "" }: { className?: string }) => (
  <Card className={`bg-slate-800/50 border-slate-700/50 p-6 animate-pulse ${className}`}>
    <div className="space-y-4">
      <div className="h-6 bg-slate-700/50 rounded w-1/3" />
      <div className="h-4 bg-slate-700/50 rounded w-2/3" />
      <div className="h-4 bg-slate-700/50 rounded w-1/2" />
    </div>
  </Card>
);

// 动态导入大型或复杂组件（减少初始 bundle 大小）
const DynamicKanbanBoard = dynamic(
  () => import("@/components/kanban/KanbanBoard").then((mod) => mod.KanbanBoard),
  {
    loading: () => <KanbanLoadingSkeleton />,
    ssr: false,
  }
);

const AIAssistantCard = dynamic(
  () => import("./components/AIAssistantCard"),
  {
    ssr: false,
    loading: () => <CardSkeleton className="h-64" />
  }
);

// 使用useSearchParams的包装组件
function KanbanDashboardWrapper() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('projectId');

  // 加载项目仪表板数据
  const { data, isLoading, error, refetch } = useProjectDashboard(projectId);

  // 处理关键结果达成状态切换
  const handleToggleKeyResultAchieved = async (krId: string, isAchieved: boolean) => {
    if (!projectId) return;

    try {
      // 调用后端 API 更新关键结果达成状态
      const response = await fetch(`/api/projects/${projectId}/key-results/${krId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAchieved }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '更新失败');
      }

      // 成功：刷新数据并显示成功提示
      await refetch();
      toast.success(
        isAchieved ? '🏆 已标记为达成！' : '已取消达成标记',
        { duration: 2000 }
      );
    } catch (error) {
      // 失败：显示错误提示
      console.error('更新关键结果失败:', error);
      toast.error('更新失败', {
        description: error instanceof Error ? error.message : '请稍后重试',
        duration: 3000,
      });
    }
  };

  // 无项目时显示提示
  if (!projectId) {
    return (
      <Card className="bg-[#1e293b] border-[#475569] p-8 text-center">
        <div className="text-gray-400 space-y-4">
          <p className="text-xl">请选择一个项目来查看项目仪表板</p>
          <p className="text-sm">
            从项目选择器中选择一个项目，或访问项目页面后点击"查看看板"
          </p>
        </div>
      </Card>
    );
  }

  // 加载中状态
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-sky-400 mx-auto" />
          <p className="text-slate-400">加载项目仪表板数据...</p>
        </div>
      </div>
    );
  }

  // 错误状态
  if (error || !data || !data.project) {
    return (
      <Card className="bg-[#1e293b] border-red-500/50 p-8 text-center">
        <div className="text-red-400 space-y-4">
          <p className="text-xl">加载失败</p>
          <p className="text-sm">{error?.message || '未知错误'}</p>
        </div>
      </Card>
    );
  }

  // 提取 project，帮助 TypeScript 进行类型收窄
  const project = data.project!; // 已在上方检查非 null

  return (
    <div className="space-y-6 pb-8">
      {/* 响应式网格布局：移动端单列，桌面端双列 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 左上：项目信息 */}
        <ProjectInfoCard
          project={project}
          owner={data.owner}
          budget={data.budget}
          progress={project.progress || 0}
          timeProgress={project.timeProgress || 0}
          keyTask={data.keyTask}
        />

        {/* 右上：OKR */}
        <OKRCard
          objective={data.okr.objective}
          keyResults={data.okr.keyResults}
          risks={data.risks}
          onToggleKeyResultAchieved={handleToggleKeyResultAchieved}
        />
      </div>

      {/* 中：任务看板（占满全宽） */}
      <div>
        <DynamicKanbanBoard projectId={projectId} searchParams={searchParams} />
      </div>

      {/* 文档区域（占满全宽） */}
      <DocumentsCard documents={data.documents} />

      {/* 甘特图占位符（占满全宽） */}
      <GanttPlaceholder projectId={projectId} />

      {/* 底部：团队成员 + AI助手 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 左下：团队成员 */}
        <TeamMembersCard members={data.members} />

        {/* 右下：AI 助手 */}
        <AIAssistantCard projectId={projectId} projectName={project.name} />
      </div>
    </div>
  );
}

// 主页面组件
export default function KanbanPage() {
  return (
    <ErrorBoundary
      onReset={() => window.location.reload()}
      showHomeButton
    >
      <Suspense fallback={<KanbanLoadingSkeleton />}>
        <KanbanDashboardWrapper />
      </Suspense>
    </ErrorBoundary>
  );
}