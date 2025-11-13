"use client";

import { Suspense, useState, useCallback, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { KanbanLoadingSkeleton } from "@/components/common/LoadingSkeletons";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { useProjectDashboard } from "@/hooks/kanban/useProjectDashboard";
import { useToggleKeyResult } from "@/hooks/kanban/useToggleKeyResult";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

// 静态导入小型、总是可见的组件（提升初始渲染速度，减少网络请求）
import { ProjectHeader } from "./components/ProjectHeader";
import { ProjectInfoCard } from "./components/ProjectInfoCard";
import { OKRCard } from "./components/OKRCard";
import { KeyInfoCard } from "./components/KeyInfoCard";
import { TeamMembersCard } from "./components/TeamMembersCard";

// Skeleton 加载组件（用于动态导入的组件） - 暂时移除未使用的组件
// const CardSkeleton = ({ className = "" }: { className?: string }) => (
//   <Card className={`bg-slate-800/50 border-slate-700/50 p-6 animate-pulse ${className}`}>
//     <div className="space-y-4">
//       <div className="h-6 bg-slate-700/50 rounded w-1/3" />
//       <div className="h-4 bg-slate-700/50 rounded w-2/3" />
//       <div className="h-4 bg-slate-700/50 rounded w-1/2" />
//     </div>
//   </Card>
// );

// 甘特图组件已移除（2025-11-12）
// const FrappeGanttChart = dynamic(
//   () => import("@/components/kanban/FrappeGanttChart").then((mod) => mod.FrappeGanttChart),
//   {
//     ssr: false,
//     loading: () => <CardSkeleton className="h-96" />
//   }
// );

// 新的简约甘特图组件（原生实现）
import { SimpleGanttChart } from "@/components/kanban/SimpleGanttChart";
import { GanttDebugPanel } from "@/components/kanban/GanttDebugPanel";
import { filterGanttTasks, fixGanttTasks, getDataQualityReport } from "@/lib/utils/gantt-data-filter";

// 动态导入大型或复杂组件（减少初始 bundle 大小）
const DynamicKanbanBoard = dynamic(
  () => import("@/components/kanban/KanbanBoard").then((mod) => mod.KanbanBoard),
  {
    loading: () => <KanbanLoadingSkeleton />,
    ssr: false,
  }
);

// 使用useSearchParams的包装组件
function KanbanDashboardWrapper() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawProjectId = searchParams.get('projectId');

  // 验证和清理项目ID
  const projectId = useMemo(() => {
    if (!rawProjectId) return null;

    // 如果是测试用的简单数字ID，转换为合法的UUID格式
    if (/^\d+$/.test(rawProjectId)) {
      // 为测试目的生成一个基于数字的UUID
      // 格式：00000000-0000-0000-0000-000000000001
      const paddedId = rawProjectId.padStart(12, '0');
      return `00000000-0000-0000-0000-${paddedId}`;
    }

    // 验证UUID格式
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (uuidRegex.test(rawProjectId)) {
      return rawProjectId;
    }

    // 如果都不是有效格式，返回null
    console.warn('【看板页面】无效的项目ID格式:', rawProjectId);
    return null;
  }, [rawProjectId]);

  // 加载项目仪表板数据
  const { data, isLoading, error, kanbanData, moveTask, reload } = useProjectDashboard(projectId);

  // 乐观更新关键任务的本地状态
  const [optimisticKeyTaskIds, setOptimisticKeyTaskIds] = useState<string[]>([]);

  // 处理关键任务更新的回调
  const handleKeyTaskUpdate = useCallback((newKeyTaskIds: string[]) => {
    // 乐观更新关键任务列表
    setOptimisticKeyTaskIds(newKeyTaskIds);
  }, []);

  // 清除乐观状态
  const clearOptimisticKeyTasks = useCallback(() => {
    setOptimisticKeyTaskIds([]);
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

  // 无项目或项目ID无效时显示提示
  if (!projectId) {
    return (
      <Card className="bg-[#1e293b] border-[#475569] p-8 text-center">
        <div className="text-gray-400 space-y-4">
          <p className="text-xl">
            {rawProjectId ? '项目ID格式无效' : '请选择一个项目来查看项目仪表板'}
          </p>
          <p className="text-sm">
            {rawProjectId
              ? `项目ID "${rawProjectId}" 不是有效的UUID格式，请选择正确的项目`
              : '从项目列表中选择一个项目，或创建新项目'
            }
          </p>
          <Button
            variant="outline"
            onClick={() => router.push('/projects')}
            className="mt-4"
          >
            返回项目列表
          </Button>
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

  // 错误状态 - 只在项目ID有效但数据加载失败时显示
  if (error) {
    return (
      <Card className="bg-red-50 border-red-200 p-8 text-center">
        <div className="text-red-600 space-y-4">
          <h3 className="text-xl font-semibold">数据加载失败</h3>
          <p className="text-sm">{error.message}</p>
          <div className="flex justify-center gap-4 mt-4">
            <Button
              variant="outline"
              onClick={() => window.location.reload()}
            >
              刷新页面
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push('/projects')}
            >
              返回项目列表
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  // 数据为空或不完整时显示提示
  if (!data || !data.project) {
    return (
      <Card className="bg-[#1e293b] border-[#475569] p-8 text-center">
        <div className="text-gray-400 space-y-4">
          <p className="text-xl">项目数据不完整</p>
          <p className="text-sm">请刷新页面重试</p>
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

      {/* 子元素：三列布局 - 桌面端固定布局 */}
      <div className="grid grid-cols-3 gap-6 px-4">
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

      {/* 甘特图数据质量检查和修复 */}
      {(() => {
        const originalTasks = data?.project?.tasks || [];

        if (originalTasks.length === 0) {
          return null;
        }

        // 数据质量检查
        const qualityReport = getDataQualityReport(originalTasks);

        // 如果有过多的异常数据，显示警告
        if (qualityReport.qualityScore < 80) {
          console.log('=== 甘特图数据质量报告 ===');
          console.log('原始任务数:', qualityReport.originalCount);
          console.log('有效任务数:', qualityReport.validCount);
          console.log('可修复任务数:', qualityReport.fixableCount);
          console.log('无法修复任务数:', qualityReport.unfixableCount);
          console.log('数据质量评分:', qualityReport.qualityScore.toFixed(1) + '%');
          console.log('过滤原因:', qualityReport.filterReasons);
          console.log('修复日志:', qualityReport.fixLog);
        }

        // 过滤异常数据
        const filterResult = filterGanttTasks(originalTasks, {
          minValidYear: 2024, // 设置合理的起始年份
          maxValidYear: new Date().getFullYear() + 2, // 最多看到2年后
          maxTimeSpanMonths: 12 // 最大12个月的时间跨度
        });

        // 尝试修复可修复的数据
        const fixResult = fixGanttTasks(filterResult.invalidTasks);

        // 最终用于显示的任务 = 有效任务 + 修复后的任务
        const displayTasks = [...filterResult.validTasks, ...fixResult.fixedTasks];

        console.log('=== 甘特图数据处理结果 ===');
        console.log('原始任务数:', originalTasks.length);
        console.log('过滤后有效任务:', filterResult.validTasks.length);
        console.log('修复后任务:', fixResult.fixedTasks.length);
        console.log('最终显示任务:', displayTasks.length);
        console.log('被排除任务:', filterResult.invalidTasks.length - fixResult.fixedTasks.length);

        return (
          <>
            {/* 数据质量警告 */}
            {qualityReport.qualityScore < 80 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                <h4 className="text-yellow-800 font-semibold mb-2">⚠️ 数据质量警告</h4>
                <p className="text-yellow-700 text-sm mb-2">
                  检测到 {qualityReport.unfixableCount} 个异常任务数据，数据质量评分: {qualityReport.qualityScore.toFixed(1)}%
                </p>
                <div className="text-xs text-yellow-600">
                  {Object.entries(qualityReport.filterReasons).map(([reason, count]) => (
                    <div key={reason}>{reason}: {count}个</div>
                  ))}
                </div>
                {fixResult.fixLog.length > 0 && (
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer text-yellow-700">查看修复详情</summary>
                    <div className="mt-2 space-y-1">
                      {fixResult.fixLog.map((log, index) => (
                        <div key={index} className="text-yellow-600">
                          {log.taskName}: {log.issue} → {log.fix}
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}

            {/* 甘特图调试面板 - 用于排查部署问题 */}
            <GanttDebugPanel
              tasks={displayTasks}
              title="甘特图时间计算调试信息（已过滤异常数据）"
            />

            {/* 新的简约甘特图组件 */}
            <SimpleGanttChart
              tasks={displayTasks}
              className="mb-6"
              onTaskClick={(task) => {
                // TODO: 实现任务详情查看
              }}
            />
          </>
        );
      })()}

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

      {/* 底部：团队成员 */}
      <div className="grid grid-cols-1">
        <TeamMembersCard members={data.members} />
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