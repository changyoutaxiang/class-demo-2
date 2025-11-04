"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { KanbanLoadingSkeleton } from "@/components/common/LoadingSkeletons";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { useProjectDashboard } from "@/hooks/kanban/useProjectDashboard";
import { useToggleKeyResult } from "@/hooks/kanban/useToggleKeyResult";
import { useKanbanProjectStore } from "@/lib/stores/kanban-project-store";
import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

// 静态导入小型、总是可见的组件（提升初始渲染速度，减少网络请求）
import { ProjectHeader } from "./components/ProjectHeader";
import { ProjectInfoCard } from "./components/ProjectInfoCard";
import { OKRCard } from "./components/OKRCard";
import { KeyInfoCard } from "./components/KeyInfoCard";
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
  const { data, isLoading, error } = useProjectDashboard(projectId);

  // 使用 mutation hook 处理 OKR 切换（带乐观更新）
  const toggleKeyResultMutation = useToggleKeyResult();

  // ✅ 读取KanbanBoard store中的关键任务数据（确保同步）
  const projectDetails = useKanbanProjectStore((state) => state.projectDetails);
  const projectKeyTasks = projectDetails?.key_tasks || [];

  // ✅ 将关键任务ID转换为任务名称（用于ProjectInfoCard显示）
  const keyTaskNames = projectKeyTasks.map(taskId => {
    const task = data?.project?.tasks?.find(t => t.id === taskId);
    return task ? task.name : `任务ID: ${taskId.substring(0, 8)}`;
  });

  // 处理关键结果达成状态切换
  const handleToggleKeyResultAchieved = (krId: string, isAchieved: boolean) => {
    if (!projectId) return;

    toggleKeyResultMutation.mutate({
      projectId,
      krId,
      isAchieved,
    });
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
    <div className="space-y-3 pb-8">
      {/* 母元素：项目标题 */}
      <ProjectHeader projectName={project.name} />

      {/* 子元素：三列布局 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 第一列：项目信息 */}
        <ProjectInfoCard
          project={project}
          owner={data.owner}
          budget={data.budget}
          progress={project.progress || 0}
          timeProgress={project.timeProgress || 0}
          keyTasks={keyTaskNames}
          risks={data.risks}
        />

        {/* 第二列：OKR */}
        <OKRCard
          objective={data.okr.objective}
          keyResults={data.okr.keyResults}
          onToggleKeyResultAchieved={handleToggleKeyResultAchieved}
          budget={data.budget}
        />

        {/* 第三列：便利贴 */}
        <KeyInfoCard projectId={projectId} />
      </div>

      {/* 中：任务看板（占满全宽） */}
      <div>
        <DynamicKanbanBoard projectId={projectId} />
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