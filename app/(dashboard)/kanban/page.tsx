"use client";

import { Suspense, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { KanbanLoadingSkeleton } from "@/components/common/LoadingSkeletons";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { useProjectDashboard } from "@/hooks/kanban/useProjectDashboard";
import { useToggleKeyResult } from "@/hooks/kanban/useToggleKeyResult";
import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

// 静态导入小型、总是可见的组件（提升初始渲染速度，减少网络请求）
import { ProjectHeader } from "./components/ProjectHeader";
import { ProjectInfoCard } from "./components/ProjectInfoCard";
import { OKRCard } from "./components/OKRCard";
import { KeyInfoCard } from "./components/KeyInfoCard";
import { TeamMembersCard } from "./components/TeamMembersCard";
import { ProjectGanttChart } from "@/components/kanban/ProjectGanttChart";
import { BaselineTestPanel } from "@/components/kanban/BaselineTestPanel";
import type { BaselineData } from "@/lib/utils/gantt-baseline";
import { tasksToGanttTasks } from "@/lib/adapters/gantt-adapter";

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
  const { data, isLoading, error, refetch, kanbanData, moveTask, reload } = useProjectDashboard(projectId);

  // 乐观更新关键任务的本地状态
  const [optimisticKeyTaskIds, setOptimisticKeyTaskIds] = useState<string[]>([]);

  // 基线状态管理
  const [currentBaseline, setCurrentBaseline] = useState<BaselineData | undefined>(undefined);

  // 处理关键任务更新的回调
  const handleKeyTaskUpdate = useCallback((newKeyTaskIds: string[]) => {
    console.log('【页面回调】乐观更新关键任务:', newKeyTaskIds);
    setOptimisticKeyTaskIds(newKeyTaskIds);
  }, []);

  // 清除乐观状态
  const clearOptimisticKeyTasks = useCallback(() => {
    setOptimisticKeyTaskIds([]);
  }, []);

  // 处理基线创建
  const handleBaselineCreated = useCallback((baseline: BaselineData | undefined) => {
    setCurrentBaseline(baseline);
  }, []);

  // 使用 mutation hook 处理 OKR 切换（带乐观更新）
  const toggleKeyResultMutation = useToggleKeyResult();

  // ✅ 直接使用 useProjectDashboard 返回的 keyTasks（已转换为名称）
  // 注意：data.keyTasks 来自 useProjectDashboard hook，它已经处理了ID到名称的转换
  const keyTaskNames = data?.keyTasks || [];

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

  // 提取 project，帮助 TypeScript 进行类型收窄
  const project = data?.project;

  // 使用乐观更新后的 keyTaskIds，如果没有则使用 API 返回的值
  const currentKeyTaskIds = optimisticKeyTaskIds.length > 0
    ? optimisticKeyTaskIds
    : (project?.key_tasks || []);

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

  // 确保 project 存在才渲染主要内容
  if (!project) {
    return (
      <Card className="bg-[#1e293b] border-[#475569] p-8 text-center">
        <div className="text-gray-400 space-y-4">
          <p className="text-xl">项目数据不完整</p>
          <p className="text-sm">请刷新页面重试</p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-3 pb-8">
      {/* 母元素：项目标题 */}
      <ProjectHeader projectName={project.name} />

      {/* 子元素：三列布局 - 使用 Grid 让列自动等高 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 lg:gap-6 px-2 sm:px-4">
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

        {/* 第三列：便利贴 + 文档区域 */}
        <KeyInfoCard projectId={projectId} documents={data.documents} />
      </div>

      {/* 渐变分隔线 - 与项目标题下方样式一致 */}
      <div className="h-px bg-gradient-to-r from-transparent via-sky-400/30 to-transparent" />

      {/* 项目时间线 - 甘特图 */}
      <ProjectGanttChart
        tasks={data?.project?.tasks || []}
        projectStartDate={project.start_date}
        projectEndDate={project.estimated_end_date}
        projectId={projectId}
        currentBaseline={currentBaseline}
      />

      {/* 基线测试面板 */}
      <BaselineTestPanel
        tasks={tasksToGanttTasks(data?.project?.tasks || [])}
        onBaselineCreated={handleBaselineCreated}
      />

      {/* 中：任务看板（占满全宽） */}
      <div>
        <DynamicKanbanBoard
          projectId={projectId}
          project={project}
          tasks={data?.project?.tasks || []}
          keyTaskIds={currentKeyTaskIds}
          onKeyTaskUpdate={handleKeyTaskUpdate}
          onKeyTaskSuccess={clearOptimisticKeyTasks}
          kanbanData={kanbanData}
          moveTask={moveTask}
          reload={reload}
        />
      </div>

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