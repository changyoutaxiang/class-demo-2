"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Calendar,
  Target,
  BarChart3,
  Plus,
  ArrowRight,
  Zap,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import {
  format,
  startOfWeek,
  endOfWeek,
  differenceInDays,
  differenceInHours,
  isToday,
  isTomorrow,
  parseISO,
  subDays
} from "date-fns";
import { zhCN } from "date-fns/locale";
import { cn, getStatusColor, getPriorityColor } from "@/lib/utils";
import { TaskDetailDialog } from "@/components/task/task-detail-dialog";
import { TaskCard } from "@/components/dashboard/task-card";
import { CollapsibleProjectProgress } from "@/components/dashboard/collapsible-project-progress";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { toast } from "sonner";
import { toggleFeaturedProject } from "@/lib/services/projects";
import type {
  EnrichedProjectGroup,
  EnrichedWeekTask,
  OverdueTask,
  RecentAddition,
  FeaturedProject,
} from "@/types/dashboard";

// 仪表盘页面 - 重构版本
export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [projectGroups, setProjectGroups] = useState<EnrichedProjectGroup[]>([]);
  const [weekTasks, setWeekTasks] = useState<EnrichedWeekTask[]>([]);
  const [overdueTasks, setOverdueTasks] = useState<OverdueTask[]>([]);
  const [riskTasks, setRiskTasks] = useState<EnrichedWeekTask[]>([]); // 风险任务使用相同类型
  const [upcomingTasks, setUpcomingTasks] = useState<EnrichedWeekTask[]>([]); // 即将到来的任务使用相同类型
  const [recentAdditions, setRecentAdditions] = useState<RecentAddition[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [featuredProjects, setFeaturedProjects] = useState<FeaturedProject[]>([]); // 重点项目
  const [togglingFeaturedId, setTogglingFeaturedId] = useState<string | null>(null); // 正在切换的项目ID
  const [featuredNotebooks, setFeaturedNotebooks] = useState<any[]>([]); // 重点文档

  // 任务详情对话框状态
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  // 获取本周的起止日期
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 }); // 周一开始
  const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 }); // 周日结束

  // ✅ 优化：使用统一的Dashboard API路由
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      // Dashboard页面需要完整数据，使用默认参数(全部为true)
      // API支持以下可选参数来优化性能:
      // - includeWeekTasks=false: 不查询本周任务
      // - includeOverdue=false: 不查询超期任务
      // - includeRecent=false: 不查询最近新增
      // 示例: fetch('/api/dashboard?includeRecent=false')
      // 使用 no-cache 确保获取最新数据，避免显示过期的重点项目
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

        // 处理部分查询失败的警告
        if (result.warnings && result.warnings.length > 0) {
          toast.warning('部分数据加载失败', {
            description: result.warnings.join('、'),
            duration: 5000,
          });
        }

        // 打印性能指标(开发环境)
        if (process.env.NODE_ENV === 'development' && result.meta) {
          console.log('📊 Dashboard数据加载完成:', {
            查询耗时: `${result.meta.queryTime}ms`,
            项目数: result.meta.projectsCount,
            任务数: result.meta.tasksCount,
            警告: result.warnings || '无',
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
  }, []); // 无依赖，避免不必要的重新创建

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

    // ✅ 优化：降低自动刷新频率,利用HTTP缓存
    const interval = setInterval(() => {
      fetchDashboardData();
      fetchFeaturedNotebooks();
    }, 10 * 60 * 1000); // 10分钟刷新(API有5分钟缓存)
    return () => clearInterval(interval);
  }, [fetchDashboardData, fetchFeaturedNotebooks]);

  // ✅ 使用 useCallback 优化回调函数，避免子组件不必要的重渲染
  const handleTaskClick = useCallback((taskId: string, e?: React.MouseEvent) => {
    e?.stopPropagation(); // 阻止冒泡到项目卡片
    setDetailTaskId(taskId);
    setIsDetailDialogOpen(true);
  }, []);

  // 刷新仪表盘数据（供子组件调用）
  const refreshDashboard = useCallback(() => {
    fetchDashboardData();
  }, [fetchDashboardData]); // ✅ 修复：添加正确的依赖

  // 处理任务编辑，直接打开编辑对话框
  const handleTaskEdit = useCallback((taskId: string) => {
    setDetailTaskId(taskId);
    setIsDetailDialogOpen(true);
    // 通过URL参数标识为编辑模式
    const url = new URL(window.location.href);
    url.searchParams.set('editMode', 'true');
    window.history.pushState({}, '', url.toString());
  }, []);

  // 处理切换重点项目状态
  const handleToggleFeatured = useCallback(async (projectId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // 阻止冒泡到卡片的点击事件
    if (togglingFeaturedId) return; // 防止重复点击

    setTogglingFeaturedId(projectId);
    try {
      // 重点项目卡片中显示的都是已标记的，所以这里取消标记
      await toggleFeaturedProject(projectId, false);
      toast.success("已取消重点项目");
      await fetchDashboardData(); // 刷新数据
    } catch (error: any) {
      console.error('取消重点项目失败:', error);
      toast.error(error.message || '操作失败，请重试');
    } finally {
      setTogglingFeaturedId(null);
    }
  }, [togglingFeaturedId, fetchDashboardData]);

  // ⚠️ 旧的客户端查询函数已移除,现在使用统一的 /api/dashboard API路由
  // 减少了约250行代码,提升了性能和可维护性

  // 获取相对时间显示
  const getRelativeTime = (createdAt: string) => {
    const date = parseISO(createdAt);
    const now = new Date();
    const hours = differenceInHours(now, date);

    if (hours < 1) return '刚刚';
    if (hours < 24) return `${hours}小时前`;
    if (hours < 48) return '昨天';
    return format(date, 'MM-dd');
  };

  // 处理导航到项目或任务
  const handleNavigateToItem = (item: RecentAddition) => {
    if (item.type === 'project') {
      router.push(`/kanban?projectId=${item.id}`);
    } else {
      handleTaskClick(item.id);
    }
  };

  // 健康状态图标
  const getHealthIcon = (status: string) => {
    switch (status) {
      case 'good':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'warning':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case 'danger':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  // 在数据加载期间显示骨架屏，防止CLS
  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-white">仪表盘</h2>
          <p className="text-gray-400 mt-1">
            {format(new Date(), "yyyy年MM月dd日 EEEE", { locale: zhCN })}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Clock className="h-4 w-4" />
          <span>自动刷新：6小时</span>
        </div>
      </div>

      {/* 重点项目展示区 - 固定最小高度防止CLS */}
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
                  {/* 项目标题和优先级 */}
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
                      {/* 闪电图标按钮 - 取消重点项目 */}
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
                          <Zap className="h-3 w-3 fill-yellow-500" />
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

                  {/* 进度条 */}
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

                  {/* 任务统计 */}
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1 text-gray-400">
                      <CheckCircle2 className="h-3 w-3" />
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
                  {/* 文档标题 */}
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

                  {/* 文档类型和分类 */}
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
              <p className="text-sm text-gray-500 mt-2">
                在记事本列表中点击闪电图标可标记重点文档（最多6个）
              </p>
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

      {/* 超期警告 - 只在有超期任务时显示 */}
      {overdueTasks.length > 0 && (
        <Card className="bg-[#1e293b] border-red-500/30">
          <CardHeader className="pb-4">
            <CardTitle className="text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" />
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
                <TaskCard
                  key={task.id}
                  task={task}
                  onTaskClick={handleTaskClick}
                  onTaskUpdate={refreshDashboard}
                  onTaskEdit={handleTaskEdit}
                />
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

      {/* 模块1：本周任务清单 - 移到前面，因为使用频率更高 */}
      {/* ✅ 性能优化：使用min-h保持与骨架屏一致，减少CLS */}
      <div className="w-full">
        <Card className="bg-[#1e293b] border-[#475569] min-h-[480px]">
          <CardHeader className="pb-4">
            <CardTitle className="text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                本周任务
              </div>
              <Badge variant="secondary" className="font-normal">
                {weekTasks.length} 项
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#3b82f6]"></div>
              </div>
            ) : weekTasks.length > 0 ? (
              <div className="space-y-6">
                {/* 今日任务 */}
                {weekTasks.filter(t => t.category === 'today').length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-yellow-500 flex items-center gap-2">
                      <Target className="h-4 w-4" />
                      今日待办
                      <Badge className="bg-yellow-500/20 text-yellow-500 border-0 text-xs">
                        {weekTasks.filter(t => t.category === 'today').length}
                      </Badge>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {weekTasks
                        .filter(t => t.category === 'today')
                        .map((task) => (
                          <TaskCard key={task.id} task={task} onTaskClick={handleTaskClick} onTaskUpdate={refreshDashboard} onTaskEdit={handleTaskEdit} />
                        ))}
                    </div>
                  </div>
                )}

                {/* 明日任务 */}
                {weekTasks.filter(t => t.category === 'tomorrow').length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-blue-500 flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      明日任务
                      <Badge className="bg-blue-500/20 text-blue-500 border-0 text-xs">
                        {weekTasks.filter(t => t.category === 'tomorrow').length}
                      </Badge>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {weekTasks
                        .filter(t => t.category === 'tomorrow')
                        .map((task) => (
                          <TaskCard key={task.id} task={task} onTaskClick={handleTaskClick} onTaskUpdate={refreshDashboard} onTaskEdit={handleTaskEdit} />
                        ))}
                    </div>
                  </div>
                )}

                {/* 本周其他 */}
                {weekTasks.filter(t => t.category === 'this_week').length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-gray-400 flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      本周其他
                      <Badge className="bg-gray-500/20 text-gray-400 border-0 text-xs">
                        {weekTasks.filter(t => t.category === 'this_week').length}
                      </Badge>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {weekTasks
                        .filter(t => t.category === 'this_week')
                        .map((task) => (
                          <TaskCard key={task.id} task={task} onTaskClick={handleTaskClick} onTaskUpdate={refreshDashboard} onTaskEdit={handleTaskEdit} />
                        ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                <Calendar className="h-12 w-12 mb-4 opacity-50" />
                <p>本周暂无任务安排</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 模块2：项目完成情况 - 轻量级折叠式展示 */}
      {/* ✅ 性能优化：使用min-h保持与骨架屏一致，减少CLS */}
      <div className="w-full">
        <Card className="bg-[#1e293b] border-[#475569] min-h-[340px]">
          <CardHeader className="pb-4">
            <CardTitle className="text-white flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              项目完成情况
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#3b82f6]"></div>
              </div>
            ) : (
              <CollapsibleProjectProgress
                projectGroups={projectGroups}
                onProjectClick={(projectId) => router.push(`/kanban?projectId=${projectId}`)}
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* 近期新增模块 - 放在项目完成情况后面 */}
      {/* ✅ 性能优化：使用min-h保持与骨架屏一致，减少CLS */}
      <div className="w-full">
        <Card className="bg-[#1e293b] border-[#475569] min-h-[320px]">
          <CardHeader className="pb-4">
            <CardTitle className="text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                近期新增
                <span className="text-xs text-gray-400 font-normal">
                  过去3天
                </span>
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
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#3b82f6]"></div>
              </div>
            ) : recentAdditions.length > 0 ? (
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
                        <ArrowRight className="h-3 w-3" />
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

                {/* 查看更多提示 */}
                {recentAdditions.length >= 10 && (
                  <div className="text-center pt-2">
                    <p className="text-xs text-gray-500">
                      仅显示最近10条记录
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                <Plus className="h-12 w-12 mb-4 opacity-50" />
                <p>过去3天暂无新增内容</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 任务详情对话框 */}
      {detailTaskId && (
        <TaskDetailDialog
          open={isDetailDialogOpen}
          onOpenChange={setIsDetailDialogOpen}
          taskId={detailTaskId}
          onUpdate={fetchDashboardData}
        />
      )}
    </div>
  );
}

