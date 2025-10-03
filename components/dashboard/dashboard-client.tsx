'use client';

import { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import dynamic from 'next/dynamic';
import { toast } from "sonner";
import { toggleFeaturedProject } from "@/lib/services/projects";
import { supabase } from "@/lib/supabase/client";
import type {
  EnrichedProjectGroup,
  EnrichedWeekTask,
  OverdueTask,
  RecentAddition,
  FeaturedProject,
} from "@/types/dashboard";

// ========== 动态导入重型组件 ==========
// 任务卡片组件（频繁使用，延迟加载）
const TaskCard = dynamic(
  () => import('@/components/dashboard/task-card').then(mod => mod.TaskCard),
  {
    loading: () => <div className="h-24 bg-[#0f172a] rounded-lg animate-pulse" />,
    ssr: false
  }
);

// 项目进度组件（折叠式，延迟加载）
const CollapsibleProjectProgress = dynamic(
  () => import('@/components/dashboard/collapsible-project-progress').then(mod => mod.CollapsibleProjectProgress),
  {
    loading: () => <div className="h-48 bg-[#0f172a] rounded-lg animate-pulse" />,
    ssr: false
  }
);

// 任务详情对话框（按需加载）
const TaskDetailDialog = dynamic(
  () => import('@/components/task/task-detail-dialog').then(mod => mod.TaskDetailDialog),
  { ssr: false }
);

// 图标懒加载
const Icons = {
  AlertTriangle: lazy(() => import('lucide-react').then(mod => ({ default: mod.AlertTriangle }))),
  CheckCircle2: lazy(() => import('lucide-react').then(mod => ({ default: mod.CheckCircle2 }))),
  AlertCircle: lazy(() => import('lucide-react').then(mod => ({ default: mod.AlertCircle }))),
  TrendingUp: lazy(() => import('lucide-react').then(mod => ({ default: mod.TrendingUp }))),
  Calendar: lazy(() => import('lucide-react').then(mod => ({ default: mod.Calendar }))),
  Target: lazy(() => import('lucide-react').then(mod => ({ default: mod.Target }))),
  BarChart3: lazy(() => import('lucide-react').then(mod => ({ default: mod.BarChart3 }))),
  Plus: lazy(() => import('lucide-react').then(mod => ({ default: mod.Plus }))),
  ArrowRight: lazy(() => import('lucide-react').then(mod => ({ default: mod.ArrowRight }))),
  Zap: lazy(() => import('lucide-react').then(mod => ({ default: mod.Zap }))),
  Clock: lazy(() => import('lucide-react').then(mod => ({ default: mod.Clock }))),
};

// 工具函数（按需导入）
const getRelativeTime = (createdAt: string) => {
  const { parseISO, differenceInHours, format } = require('date-fns');
  const date = parseISO(createdAt);
  const now = new Date();
  const hours = differenceInHours(now, date);

  if (hours < 1) return '刚刚';
  if (hours < 24) return `${hours}小时前`;
  if (hours < 48) return '昨天';
  return format(date, 'MM-dd');
};

interface DashboardClientProps {
  initialData: any;
}

export default function DashboardClient({ initialData }: DashboardClientProps) {
  const router = useRouter();

  // 使用初始数据初始化状态
  const [projectGroups, setProjectGroups] = useState<EnrichedProjectGroup[]>(
    initialData?.data?.projectGroups || []
  );
  const [weekTasks, setWeekTasks] = useState<EnrichedWeekTask[]>(
    initialData?.data?.weekTasks || []
  );
  const [overdueTasks, setOverdueTasks] = useState<OverdueTask[]>(
    initialData?.data?.overdueTasks || []
  );
  const [recentAdditions, setRecentAdditions] = useState<RecentAddition[]>(
    initialData?.data?.recentAdditions || []
  );
  const [featuredProjects, setFeaturedProjects] = useState<FeaturedProject[]>(
    initialData?.data?.featuredProjects || []
  );
  const [featuredNotebooks, setFeaturedNotebooks] = useState<any[]>([]);

  // UI状态
  const [loading, setLoading] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [togglingFeaturedId, setTogglingFeaturedId] = useState<string | null>(null);
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  // 获取重点文档
  const fetchFeaturedNotebooks = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('notebooks')
        .select(`
          *,
          project:projects(id, name),
          task:tasks(id, name)
        `)
        .eq('is_featured', true)
        .order('updated_at', { ascending: false })
        .limit(6);

      if (error) throw error;
      setFeaturedNotebooks(data || []);
    } catch (error) {
      console.error('获取重点文档失败:', error);
    }
  }, []);

  // 刷新数据
  const refreshDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/dashboard', { cache: 'no-cache' });
      if (!response.ok) throw new Error('Failed to fetch dashboard data');

      const result = await response.json();
      if (result.success) {
        const { projectGroups, weekTasks, overdueTasks, recentAdditions, featuredProjects } = result.data;
        setProjectGroups(projectGroups);
        setWeekTasks(weekTasks);
        setOverdueTasks(overdueTasks);
        setRecentAdditions(recentAdditions);
        setFeaturedProjects(featuredProjects || []);
      }
    } catch (error) {
      console.error("Error refreshing dashboard:", error);
      toast.error('刷新失败，请重试');
    } finally {
      setLoading(false);
    }
  }, []);

  // 事件处理函数
  const handleTaskClick = useCallback((taskId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setDetailTaskId(taskId);
    setIsDetailDialogOpen(true);
  }, []);

  const handleTaskEdit = useCallback((taskId: string) => {
    setDetailTaskId(taskId);
    setIsDetailDialogOpen(true);
  }, []);

  const handleToggleFeatured = useCallback(async (projectId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (togglingFeaturedId) return;

    setTogglingFeaturedId(projectId);
    try {
      await toggleFeaturedProject(projectId, false);
      toast.success("已取消重点项目");
      await refreshDashboard();
    } catch (error: any) {
      toast.error(error.message || '操作失败，请重试');
    } finally {
      setTogglingFeaturedId(null);
    }
  }, [togglingFeaturedId, refreshDashboard]);

  const handleNavigateToItem = (item: RecentAddition) => {
    if (item.type === 'project') {
      router.push(`/kanban?projectId=${item.id}`);
    } else {
      handleTaskClick(item.id);
    }
  };

  // 初始化
  useEffect(() => {
    const getCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setCurrentUserId(user.id);
    };

    getCurrentUser();
    fetchFeaturedNotebooks();

    // 降低刷新频率
    const interval = setInterval(() => {
      refreshDashboard();
      fetchFeaturedNotebooks();
    }, 10 * 60 * 1000); // 10分钟

    return () => clearInterval(interval);
  }, [fetchFeaturedNotebooks, refreshDashboard]);

  return (
    <>
      {/* 重点项目展示区 */}
      <Card className="bg-[#1e293b] border-[#475569] min-h-[320px]">
        <CardHeader className="pb-4">
          <CardTitle className="text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Suspense fallback={<span className="text-2xl">⚡</span>}>
                <span className="text-2xl">⚡</span>
              </Suspense>
              <span>重点项目</span>
            </div>
            <Badge variant="secondary" className="font-normal">
              {featuredProjects.length}/6
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {featuredProjects.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {featuredProjects.map((project) => (
                <div
                  key={project.id}
                  className="bg-[#0f172a] rounded-lg p-4 hover:bg-[#475569]/20 transition-colors cursor-pointer group border border-[#475569] hover:border-[#3b82f6]"
                  onClick={() => router.push(`/kanban?projectId=${project.id}`)}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-start gap-2 flex-1 min-w-0">
                      <div className="flex-1 min-w-0">
                        <h4 className="text-white font-medium truncate group-hover:text-[#3b82f6] transition-colors">
                          {project.name}
                        </h4>
                        <p className="text-xs text-gray-400 mt-1">
                          {project.group_name || '未分组'}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 shrink-0 text-yellow-500 hover:text-yellow-600 hover:bg-yellow-500/10 transition-all"
                        onClick={(e) => handleToggleFeatured(project.id, e)}
                        disabled={togglingFeaturedId === project.id}
                        title="取消重点项目"
                      >
                        {togglingFeaturedId === project.id ? (
                          <div className="h-3 w-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Suspense fallback={<span>⚡</span>}>
                            <Icons.Zap className="h-3 w-3 fill-yellow-500" />
                          </Suspense>
                        )}
                      </Button>
                    </div>
                    <Badge className={`text-xs shrink-0 ml-2 ${
                      project.priority === 'urgent' ? 'bg-red-500/20 text-red-500' :
                      project.priority === 'high' ? 'bg-orange-500/20 text-orange-500' :
                      project.priority === 'medium' ? 'bg-blue-500/20 text-blue-500' :
                      'bg-gray-500/20 text-gray-500'
                    }`}>
                      {project.priority === 'urgent' ? '紧急' :
                       project.priority === 'high' ? '高' :
                       project.priority === 'medium' ? '中' : '低'}
                    </Badge>
                  </div>

                  <div className="space-y-1 mb-3">
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-400">进度</span>
                      <span className="text-white">{project.progress || 0}%</span>
                    </div>
                    <div className="h-1.5 bg-[#1e293b] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${project.progress || 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1 text-gray-400">
                      <Suspense fallback={<span>✓</span>}>
                        <Icons.CheckCircle2 className="h-3 w-3" />
                      </Suspense>
                      <span>{project.completed_tasks || 0}/{(project.active_task_count ?? project.task_count) || 0} 任务</span>
                    </div>
                    <div className={`flex items-center gap-1 ${
                      project.status === 'in_progress' ? 'text-blue-500' :
                      project.status === 'completed' ? 'text-green-500' :
                      'text-gray-400'
                    }`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${
                        project.status === 'in_progress' ? 'bg-blue-500' :
                        project.status === 'completed' ? 'bg-green-500' :
                        'bg-gray-400'
                      }`} />
                      <span>
                        {project.status === 'planning' ? '规划中' :
                         project.status === 'in_progress' ? '进行中' :
                         project.status === 'completed' ? '已完成' :
                         project.status === 'on_hold' ? '搁置中' : '已取消'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <span className="text-4xl mb-3">⚡</span>
              <p className="text-center">暂无重点项目</p>
              <p className="text-sm text-gray-500 mt-2">
                在项目列表中点击闪电图标可标记重点项目（最多6个）
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4 border-[#475569] text-gray-300 hover:bg-[#475569]"
                onClick={() => router.push('/projects')}
              >
                前往项目列表
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 重点文档展示区 */}
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader className="pb-4">
          <CardTitle className="text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-2xl">📄</span>
              <span>重点文档</span>
            </div>
            <Badge variant="secondary" className="font-normal">
              {featuredNotebooks.length}/6
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#3b82f6]"></div>
            </div>
          ) : featuredNotebooks.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {featuredNotebooks.map((notebook) => (
                <div
                  key={notebook.id}
                  className="bg-[#0f172a] rounded-lg p-4 hover:bg-[#475569]/20 transition-colors cursor-pointer group border border-[#475569] hover:border-[#3b82f6]"
                  onClick={() => router.push(`/notebooks/${notebook.id}`)}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <h4 className="text-white font-medium truncate group-hover:text-[#3b82f6] transition-colors">
                        {notebook.title}
                      </h4>
                      <p className="text-xs text-gray-400 mt-1 truncate">
                        {notebook.project?.name || notebook.task?.name || '未关联项目'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <Badge className="bg-purple-500/20 text-purple-500 border-0 text-xs">
                      {notebook.type === 'meeting_notes' ? '会议记录' :
                       notebook.type === 'project_overview' ? '项目概览' :
                       notebook.type === 'task_detail' ? '任务详情' :
                       notebook.type === 'knowledge' ? '知识库' :
                       notebook.type === 'weekly_report' ? '周报' :
                       notebook.type === 'monthly_report' ? '月报' : '其他'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <span className="text-4xl mb-3">📄</span>
              <p className="text-center">暂无重点文档</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4 border-[#475569] text-gray-300 hover:bg-[#475569]"
                onClick={() => router.push('/notebooks')}
              >
                前往记事本
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 超期警告 */}
      {overdueTasks.length > 0 && (
        <Card className="bg-[#1e293b] border-red-500/30">
          <CardHeader className="pb-4">
            <CardTitle className="text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Suspense fallback={<span>⚠️</span>}>
                  <Icons.AlertTriangle className="h-5 w-5 text-red-500" />
                </Suspense>
                <span className="text-red-500">超期警告</span>
              </div>
              <Badge variant="destructive" className="font-normal">
                {overdueTasks.length} 项超期
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {overdueTasks.slice(0, 6).map((task) => (
                <Suspense key={task.id} fallback={<div className="h-24 bg-[#0f172a] rounded-lg animate-pulse" />}>
                  <TaskCard
                    task={task}
                    onTaskClick={handleTaskClick}
                    onTaskUpdate={refreshDashboard}
                    onTaskEdit={handleTaskEdit}
                  />
                </Suspense>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 本周任务清单 */}
      <Card className="bg-[#1e293b] border-[#475569] min-h-[480px]">
        <CardHeader className="pb-4">
          <CardTitle className="text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Suspense fallback={<span>📅</span>}>
                <Icons.Calendar className="h-5 w-5" />
              </Suspense>
              本周任务
            </div>
            <Badge variant="secondary" className="font-normal">
              {weekTasks.length} 项
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {weekTasks.length > 0 ? (
            <div className="space-y-6">
              {/* 今日任务 */}
              {weekTasks.filter(t => t.category === 'today').length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-yellow-500 flex items-center gap-2">
                    <Suspense fallback={<span>🎯</span>}>
                      <Icons.Target className="h-4 w-4" />
                    </Suspense>
                    今日待办
                    <Badge className="bg-yellow-500/20 text-yellow-500 border-0 text-xs">
                      {weekTasks.filter(t => t.category === 'today').length}
                    </Badge>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {weekTasks.filter(t => t.category === 'today').map((task) => (
                      <Suspense key={task.id} fallback={<div className="h-24 bg-[#0f172a] rounded-lg animate-pulse" />}>
                        <TaskCard
                          task={task}
                          onTaskClick={handleTaskClick}
                          onTaskUpdate={refreshDashboard}
                          onTaskEdit={handleTaskEdit}
                        />
                      </Suspense>
                    ))}
                  </div>
                </div>
              )}

              {/* 明日任务 */}
              {weekTasks.filter(t => t.category === 'tomorrow').length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-blue-500 flex items-center gap-2">
                    <Suspense fallback={<span>⏰</span>}>
                      <Icons.Clock className="h-4 w-4" />
                    </Suspense>
                    明日任务
                    <Badge className="bg-blue-500/20 text-blue-500 border-0 text-xs">
                      {weekTasks.filter(t => t.category === 'tomorrow').length}
                    </Badge>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {weekTasks.filter(t => t.category === 'tomorrow').map((task) => (
                      <Suspense key={task.id} fallback={<div className="h-24 bg-[#0f172a] rounded-lg animate-pulse" />}>
                        <TaskCard
                          task={task}
                          onTaskClick={handleTaskClick}
                          onTaskUpdate={refreshDashboard}
                          onTaskEdit={handleTaskEdit}
                        />
                      </Suspense>
                    ))}
                  </div>
                </div>
              )}

              {/* 本周其他 */}
              {weekTasks.filter(t => t.category === 'this_week').length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-gray-400 flex items-center gap-2">
                    <Suspense fallback={<span>📅</span>}>
                      <Icons.Calendar className="h-4 w-4" />
                    </Suspense>
                    本周其他
                    <Badge className="bg-gray-500/20 text-gray-400 border-0 text-xs">
                      {weekTasks.filter(t => t.category === 'this_week').length}
                    </Badge>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {weekTasks.filter(t => t.category === 'this_week').map((task) => (
                      <Suspense key={task.id} fallback={<div className="h-24 bg-[#0f172a] rounded-lg animate-pulse" />}>
                        <TaskCard
                          task={task}
                          onTaskClick={handleTaskClick}
                          onTaskUpdate={refreshDashboard}
                          onTaskEdit={handleTaskEdit}
                        />
                      </Suspense>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <Suspense fallback={<span>📅</span>}>
                <Icons.Calendar className="h-12 w-12 mb-4 opacity-50" />
              </Suspense>
              <p>本周暂无任务安排</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 项目完成情况 */}
      <Card className="bg-[#1e293b] border-[#475569] min-h-[340px]">
        <CardHeader className="pb-4">
          <CardTitle className="text-white flex items-center gap-2">
            <Suspense fallback={<span>📊</span>}>
              <Icons.BarChart3 className="h-5 w-5" />
            </Suspense>
            项目完成情况
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<div className="h-48 bg-[#0f172a] rounded-lg animate-pulse" />}>
            <CollapsibleProjectProgress
              projectGroups={projectGroups}
              onProjectClick={(projectId) => router.push(`/kanban?projectId=${projectId}`)}
            />
          </Suspense>
        </CardContent>
      </Card>

      {/* 近期新增模块 */}
      <Card className="bg-[#1e293b] border-[#475569] min-h-[320px]">
        <CardHeader className="pb-4">
          <CardTitle className="text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Suspense fallback={<span>📈</span>}>
                <Icons.TrendingUp className="h-5 w-5" />
              </Suspense>
              近期新增
              <span className="text-xs text-gray-400 font-normal">过去3天</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="font-normal">
                {recentAdditions.filter(item => item.type === 'project').length} 个项目
              </Badge>
              <Badge variant="secondary" className="font-normal">
                {recentAdditions.filter(item => item.type === 'task').length} 个任务
              </Badge>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recentAdditions.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {recentAdditions.map((item) => (
                <div
                  key={`${item.type}-${item.id}`}
                  className="bg-[#0f172a] rounded-lg p-3 hover:bg-[#475569]/20 transition-colors cursor-pointer group"
                  onClick={() => handleNavigateToItem(item)}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <Badge className={item.type === 'project'
                        ? "bg-blue-500/20 text-blue-500 border-0 text-xs shrink-0"
                        : "bg-green-500/20 text-green-500 border-0 text-xs shrink-0"}>
                        {item.type === 'project' ? '项目' : '任务'}
                      </Badge>
                      <span className="text-white text-sm font-medium truncate">
                        {item.name}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0 shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNavigateToItem(item);
                      }}
                    >
                      <Suspense fallback={<span>→</span>}>
                        <Icons.ArrowRight className="h-3 w-3" />
                      </Suspense>
                    </Button>
                  </div>
                  <div className="text-xs text-gray-400 mb-2">
                    {item.type === 'project'
                      ? `项目组：${item.project_group?.name || '未分组'}`
                      : `项目：${item.project?.name || '未分配'} • ${item.project?.project_group?.name || '未分组'}`
                    }
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1">
                      {item.created_by && (
                        <span className={`text-xs ${
                          item.created_by === currentUserId ? "text-blue-400" : "text-gray-500"
                        }`}>
                          创建者：{item.created_by === currentUserId ? "我" : "其他"}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-gray-500 shrink-0">
                      {getRelativeTime(item.created_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <Suspense fallback={<span>➕</span>}>
                <Icons.Plus className="h-12 w-12 mb-4 opacity-50" />
              </Suspense>
              <p>过去3天暂无新增内容</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 任务详情对话框 */}
      {detailTaskId && (
        <Suspense fallback={null}>
          <TaskDetailDialog
            open={isDetailDialogOpen}
            onOpenChange={setIsDetailDialogOpen}
            taskId={detailTaskId}
            onUpdate={refreshDashboard}
          />
        </Suspense>
      )}
    </>
  );
}