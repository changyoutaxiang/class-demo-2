"use client";

/**
 * 仪表盘页面 - 性能优化版
 *
 * 优化策略：
 * 1. 动态导入重型组件
 * 2. 按需加载图标库
 * 3. 优化date-fns导入
 * 4. 使用React.memo缓存组件
 */

import { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { useRouter } from "next/navigation";
import dynamic from 'next/dynamic';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase/client";
import { zhCN } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { toggleFeaturedProject } from "@/lib/services/projects";
import type {
  EnrichedProjectGroup,
  EnrichedWeekTask,
  OverdueTask,
  RecentAddition,
  FeaturedProject,
} from "@/types/dashboard";

// ========== 性能优化：动态导入 ==========

// 1. 动态导入重型组件
const TaskDetailDialog = dynamic(
  () => import('@/components/task/task-detail-dialog').then(mod => mod.TaskDetailDialog),
  {
    loading: () => null,
    ssr: false
  }
);

const TaskCard = dynamic(
  () => import('@/components/dashboard/task-card').then(mod => mod.TaskCard),
  {
    loading: () => <div className="h-24 bg-[#0f172a] rounded-lg animate-pulse" />,
    ssr: false
  }
);

const CollapsibleProjectProgress = dynamic(
  () => import('@/components/dashboard/collapsible-project-progress').then(mod => mod.CollapsibleProjectProgress),
  {
    loading: () => <div className="h-48 bg-[#0f172a] rounded-lg animate-pulse" />,
    ssr: false
  }
);

const DashboardSkeleton = dynamic(
  () => import('@/components/dashboard/dashboard-skeleton').then(mod => mod.DashboardSkeleton),
  { ssr: false }
);

// 2. 按需导入date-fns函数
const format = lazy(() => import('date-fns').then(mod => ({ default: mod.format })));
const startOfWeek = lazy(() => import('date-fns').then(mod => ({ default: mod.startOfWeek })));
const endOfWeek = lazy(() => import('date-fns').then(mod => ({ default: mod.endOfWeek })));
const differenceInHours = lazy(() => import('date-fns').then(mod => ({ default: mod.differenceInHours })));
const parseISO = lazy(() => import('date-fns').then(mod => ({ default: mod.parseISO })));

// 3. 动态导入lucide图标（减少初始包大小）
const Icons = {
  AlertTriangle: lazy(() => import('lucide-react').then(mod => ({ default: mod.AlertTriangle }))),
  Clock: lazy(() => import('lucide-react').then(mod => ({ default: mod.Clock }))),
  CheckCircle2: lazy(() => import('lucide-react').then(mod => ({ default: mod.CheckCircle2 }))),
  AlertCircle: lazy(() => import('lucide-react').then(mod => ({ default: mod.AlertCircle }))),
  TrendingUp: lazy(() => import('lucide-react').then(mod => ({ default: mod.TrendingUp }))),
  Calendar: lazy(() => import('lucide-react').then(mod => ({ default: mod.Calendar }))),
  Target: lazy(() => import('lucide-react').then(mod => ({ default: mod.Target }))),
  BarChart3: lazy(() => import('lucide-react').then(mod => ({ default: mod.BarChart3 }))),
  Plus: lazy(() => import('lucide-react').then(mod => ({ default: mod.Plus }))),
  ArrowRight: lazy(() => import('lucide-react').then(mod => ({ default: mod.ArrowRight }))),
  Zap: lazy(() => import('lucide-react').then(mod => ({ default: mod.Zap }))),
  ChevronDown: lazy(() => import('lucide-react').then(mod => ({ default: mod.ChevronDown }))),
  ChevronRight: lazy(() => import('lucide-react').then(mod => ({ default: mod.ChevronRight }))),
};

// 仪表盘页面 - 优化版
export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [projectGroups, setProjectGroups] = useState<EnrichedProjectGroup[]>([]);
  const [weekTasks, setWeekTasks] = useState<EnrichedWeekTask[]>([]);
  const [overdueTasks, setOverdueTasks] = useState<OverdueTask[]>([]);
  const [recentAdditions, setRecentAdditions] = useState<RecentAddition[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [featuredProjects, setFeaturedProjects] = useState<FeaturedProject[]>([]);
  const [togglingFeaturedId, setTogglingFeaturedId] = useState<string | null>(null);
  const [featuredNotebooks, setFeaturedNotebooks] = useState<any[]>([]);
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [isRecentAdditionsExpanded, setIsRecentAdditionsExpanded] = useState(false); // 默认折叠

  // 优化：使用统一的Dashboard API路由
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/dashboard', { cache: 'no-cache' });

      if (!response.ok) {
        throw new Error('Failed to fetch dashboard data');
      }

      const result = await response.json();

      if (result.success) {
        const { projectGroups, weekTasks, overdueTasks, recentAdditions, featuredProjects } = result.data;

        setProjectGroups(projectGroups);
        setWeekTasks(weekTasks);
        setOverdueTasks(overdueTasks);
        setRecentAdditions(recentAdditions);
        setFeaturedProjects(featuredProjects || []);

        if (result.warnings && result.warnings.length > 0) {
          toast.warning('部分数据加载失败', {
            description: result.warnings.join('、'),
            duration: 5000,
          });
        }
      } else {
        toast.error('加载仪表盘数据失败');
      }
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      toast.error('加载仪表盘数据失败，请刷新重试');
    } finally {
      setLoading(false);
    }
  }, []);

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

  useEffect(() => {
    // 获取当前用户
    const getCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUserId(user.id);
      }
    };

    getCurrentUser();
    fetchDashboardData();
    fetchFeaturedNotebooks();

    // 优化：降低自动刷新频率
    const interval = setInterval(() => {
      fetchDashboardData();
      fetchFeaturedNotebooks();
    }, 10 * 60 * 1000); // 10分钟刷新
    return () => clearInterval(interval);
  }, [fetchDashboardData, fetchFeaturedNotebooks]);

  // 使用 useCallback 优化回调函数
  const handleTaskClick = useCallback((taskId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setDetailTaskId(taskId);
    setIsDetailDialogOpen(true);
  }, []);

  const refreshDashboard = useCallback(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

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
      await fetchDashboardData();
    } catch (error: any) {
      console.error('取消重点项目失败:', error);
      toast.error(error.message || '操作失败，请重试');
    } finally {
      setTogglingFeaturedId(null);
    }
  }, [togglingFeaturedId, fetchDashboardData]);

  // 获取相对时间显示
  const getRelativeTime = useCallback((createdAt: string) => {
    const { parseISO, differenceInHours, format } = require('date-fns');
    const date = parseISO(createdAt);
    const now = new Date();
    const hours = differenceInHours(now, date);

    if (hours < 1) return '刚刚';
    if (hours < 24) return `${hours}小时前`;
    if (hours < 48) return '昨天';
    return format(date, 'MM-dd');
  }, []);

  const handleNavigateToItem = (item: RecentAddition) => {
    if (item.type === 'project') {
      router.push(`/kanban?projectId=${item.id}`);
    } else {
      handleTaskClick(item.id);
    }
  };

  // 在数据加载期间显示骨架屏
  if (loading) {
    return (
      <Suspense fallback={<div className="animate-pulse h-screen bg-[#0f172a]" />}>
        <DashboardSkeleton />
      </Suspense>
    );
  }

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-white">仪表盘</h2>
          <p className="text-gray-400 mt-1">
            <Suspense fallback="加载中...">
              {(() => {
                const { format } = require('date-fns');
                return format(new Date(), "yyyy年MM月dd日 EEEE", { locale: zhCN });
              })()}
            </Suspense>
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Suspense fallback={<span className="w-4 h-4 bg-gray-700 rounded animate-pulse" />}>
            <Icons.Clock className="h-4 w-4" />
          </Suspense>
          <span>自动刷新：10分钟</span>
        </div>
      </div>

      {/* 重点项目展示区 */}
      <Card className="bg-[#1e293b] border-[#475569] min-h-[320px]">
        <CardHeader className="pb-4">
          <CardTitle className="text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-2xl">⚡</span>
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
                          <Suspense fallback={<span className="text-xs">⚡</span>}>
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
                      <Suspense fallback={<span className="text-xs">✓</span>}>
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
          {featuredNotebooks.length > 0 ? (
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
                    <div className="flex items-center gap-2">
                      <Badge className="bg-purple-500/20 text-purple-500 border-0 text-xs">
                        {notebook.type === 'meeting_notes' ? '会议记录' :
                         notebook.type === 'project_overview' ? '项目概览' :
                         notebook.type === 'task_detail' ? '任务详情' :
                         notebook.type === 'knowledge' ? '知识库' :
                         notebook.type === 'weekly_report' ? '周报' :
                         notebook.type === 'monthly_report' ? '月报' : '其他'}
                      </Badge>
                      {notebook.category && (
                        <span className="text-gray-500">
                          {notebook.category}
                        </span>
                      )}
                    </div>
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
                <Suspense fallback={<span className="text-red-500">⚠</span>}>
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
            {overdueTasks.length > 6 && (
              <p className="text-sm text-gray-400 text-center mt-4">
                还有 {overdueTasks.length - 6} 项超期任务未显示
              </p>
            )}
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
                    {weekTasks
                      .filter(t => t.category === 'today')
                      .map((task) => (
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
                    {weekTasks
                      .filter(t => t.category === 'tomorrow')
                      .map((task) => (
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
                    {weekTasks
                      .filter(t => t.category === 'this_week')
                      .map((task) => (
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
              <Suspense fallback={<span className="h-12 w-12 mb-4 opacity-50">📅</span>}>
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

      {/* 近期新增模块 - 支持折叠 */}
      <Card className="bg-[#1e293b] border-[#475569] min-h-[80px]">
        <CardHeader className="pb-4">
          <CardTitle className="text-white flex items-center justify-between">
            <button
              onClick={() => setIsRecentAdditionsExpanded(!isRecentAdditionsExpanded)}
              className="flex items-center gap-2 hover:text-gray-200 transition-colors"
              aria-expanded={isRecentAdditionsExpanded}
              aria-controls="recent-additions-content"
            >
              <Suspense fallback={<span className="w-5 h-5" />}>
                {isRecentAdditionsExpanded ? (
                  <Icons.ChevronDown className="h-5 w-5" />
                ) : (
                  <Icons.ChevronRight className="h-5 w-5" />
                )}
              </Suspense>
              <Suspense fallback={<span>📈</span>}>
                <Icons.TrendingUp className="h-5 w-5" />
              </Suspense>
              近期新增
              <span className="text-xs text-gray-400 font-normal">
                过去3天
              </span>
            </button>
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
        {isRecentAdditionsExpanded && (
          <CardContent id="recent-additions-content">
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
                      {item.type === 'project' ? (
                        <Badge className="bg-blue-500/20 text-blue-500 border-0 text-xs shrink-0">
                          项目
                        </Badge>
                      ) : (
                        <Badge className="bg-green-500/20 text-green-500 border-0 text-xs shrink-0">
                          任务
                        </Badge>
                      )}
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
                        <span className={cn(
                          "text-xs",
                          item.created_by === currentUserId ? "text-blue-400" : "text-gray-500"
                        )}>
                          创建者：{item.created_by === currentUserId ? "我" : "其他"}
                        </span>
                      )}
                      {item.type === 'task' && item.priority && (
                        <Badge
                          variant="secondary"
                          className={cn(
                            "text-xs h-4 px-1",
                            item.priority === 'urgent' && "bg-red-500/20 text-red-500",
                            item.priority === 'high' && "bg-orange-500/20 text-orange-500",
                            item.priority === 'medium' && "bg-yellow-500/20 text-yellow-500",
                            item.priority === 'low' && "bg-green-500/20 text-green-500"
                          )}
                        >
                          {item.priority === 'urgent' && '紧急'}
                          {item.priority === 'high' && '高'}
                          {item.priority === 'medium' && '中'}
                          {item.priority === 'low' && '低'}
                        </Badge>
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
              <Suspense fallback={<span className="h-12 w-12 mb-4 opacity-50">➕</span>}>
                <Icons.Plus className="h-12 w-12 mb-4 opacity-50" />
              </Suspense>
              <p>过去3天暂无新增内容</p>
            </div>
          )}
        </CardContent>
      )}
      </Card>

      {/* 任务详情对话框 */}
      {detailTaskId && (
        <Suspense fallback={null}>
          <TaskDetailDialog
            open={isDetailDialogOpen}
            onOpenChange={setIsDetailDialogOpen}
            taskId={detailTaskId}
            onUpdate={fetchDashboardData}
          />
        </Suspense>
      )}
    </div>
  );
}