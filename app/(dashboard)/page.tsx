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
import { toast } from "sonner";
import type {
  EnrichedProjectGroup,
  EnrichedWeekTask,
  OverdueTask,
  RecentAddition,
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
      const response = await fetch('/api/dashboard');

      if (!response.ok) {
        throw new Error('Failed to fetch dashboard data');
      }

      const result = await response.json();

      if (result.success) {
        const { projectGroups, weekTasks, overdueTasks, recentAdditions } = result.data;

        setProjectGroups(projectGroups);
        setWeekTasks(weekTasks);
        setOverdueTasks(overdueTasks);
        setRecentAdditions(recentAdditions);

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

    // ✅ 优化：降低自动刷新频率,利用HTTP缓存
    const interval = setInterval(fetchDashboardData, 10 * 60 * 1000); // 10分钟刷新(API有5分钟缓存)
    return () => clearInterval(interval);
  }, [fetchDashboardData]);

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

      {/* 统计摘要 - 移到顶部 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">活跃项目</p>
                <p className="text-2xl font-bold text-white">
                  {projectGroups.reduce((acc, g) => acc + g.projects.length, 0)}
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-blue-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">本周任务</p>
                <p className="text-2xl font-bold text-white">{weekTasks.length}</p>
              </div>
              <Calendar className="h-8 w-8 text-green-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">超期任务</p>
                <p className="text-2xl font-bold text-red-500">{overdueTasks.length}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-red-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">今日待办</p>
                <p className="text-2xl font-bold text-yellow-500">
                  {weekTasks.filter(t => t.category === 'today').length}
                </p>
              </div>
              <Target className="h-8 w-8 text-yellow-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 🔥 关键CLS修复：超期警告始终渲染，空状态时显示友好提示 */}
      {/* ✅ 修复前：条件渲染导致0.15-0.20的CLS */}
      {/* ✅ 修复后：始终占位，预期CLS降至0.05-0.10 */}
      <Card className="bg-[#1e293b] border-red-500/30 min-h-[280px]">
        <CardHeader className="pb-4">
          <CardTitle className="text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className={cn(
                "h-5 w-5",
                overdueTasks.length > 0 ? "text-red-500" : "text-gray-500"
              )} />
              <span className={cn(
                overdueTasks.length > 0 ? "text-red-500" : "text-gray-400"
              )}>
                超期警告
              </span>
            </div>
            {overdueTasks.length > 0 && (
              <Badge variant="destructive" className="font-normal">
                {overdueTasks.length} 项超期
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {overdueTasks.length > 0 ? (
            <>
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
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <CheckCircle2 className="h-12 w-12 mb-4 opacity-50 text-green-500" />
              <p className="text-base font-medium text-gray-300">太棒了！当前没有超期任务</p>
              <p className="text-sm text-gray-500 mt-2">继续保持良好的进度管理</p>
            </div>
          )}
        </CardContent>
      </Card>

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

