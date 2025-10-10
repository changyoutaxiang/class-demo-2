"use client";

import { memo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  MoreVertical,
  Calendar,
  Users,
  CheckCircle2,
  Edit,
  Trash2,
  DollarSign,
  Zap,
  Archive,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotebookButton } from "@/components/notebook/NotebookButton";
import { formatBudget, getBudgetUtilizationColor } from "@/lib/utils/budget";
import { toast } from "sonner";
import { UserDisplay } from "@/components/members/UserSelector";

interface ProjectCardProps {
  project: {
    id: string;
    name: string;
    description?: string | null;  // ✅ 允许 null
    priority: string | null;  // ✅ 允许 null
    status: string | null;  // ✅ 允许 null
    progress?: number | null;  // ✅ 允许 null
    completed_tasks?: number;
    task_count?: number;
    active_task_count?: number;  // 添加活动任务数类型定义
    budget?: number;
    budget_utilization?: number;
    allocated_budget?: number;
    unallocated_budget?: number;
    owner?: string;
    start_date?: string;
    estimated_end_date?: string;
    is_featured?: boolean;
    is_archived?: boolean;
  };
  getPriorityColor: (priority: string | null) => string;  // ✅ 接受 null
  getStatusColor: (status: string | null) => string;  // ✅ 接受 null
  onEdit: (project: any) => void;
  onDelete: (projectId: string) => void;
  onToggleFeatured?: (projectId: string, isFeatured: boolean) => Promise<void>;
  onArchive?: (projectId: string, isArchived: boolean) => Promise<void>;
}

// ✅ 使用React.memo优化ProjectCard渲染性能
export const ProjectCard = memo(function ProjectCard({
  project,
  getPriorityColor,
  getStatusColor,
  onEdit,
  onDelete,
  onToggleFeatured,
  onArchive,
}: ProjectCardProps) {
  const router = useRouter();
  const [isTogglingFeatured, setIsTogglingFeatured] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  // 处理切换重点项目状态
  const handleToggleFeatured = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onToggleFeatured || isTogglingFeatured) return;

    setIsTogglingFeatured(true);
    try {
      await onToggleFeatured(project.id, !project.is_featured);
      // 成功提示已在父组件处理，无需重复
    } catch (error: unknown) {
      console.error('切换重点项目状态失败:', error);
      // ✅ 添加用户可见的错误提示
      toast.error((error as Error)?.message || '操作失败，请重试');
    } finally {
      setIsTogglingFeatured(false);
    }
  };

  // 处理归档项目
  const handleArchive = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onArchive || isArchiving) return;

    // ✅ 添加二次确认对话框
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const _action = project.is_archived ? '恢复' : '归档';
    const message = project.is_archived
      ? `确定要恢复项目"${project.name}"吗？\n恢复后将重新显示在项目列表中。`
      : `确定要归档项目"${project.name}"吗？\n归档后将不再显示在常规视图中，但可以随时恢复。`;

    if (!confirm(message)) {
      return;
    }

    setIsArchiving(true);
    try {
      await onArchive(project.id, !project.is_archived);
      // 成功提示已在父组件处理，无需重复
    } catch (error: unknown) {
      console.error('归档项目失败:', error);
      toast.error((error as Error)?.message || '操作失败，请重试');
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <Card
      className="bg-[#0f172a] border-[#475569] hover:border-[#3b82f6] transition-colors cursor-pointer"
      onClick={() => router.push(`/kanban?projectId=${project.id}`)}
    >
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start">
          <div className="space-y-2">
            <CardTitle className="text-white hover:text-[#3b82f6] text-lg">
              {project.name}
            </CardTitle>
            <div className="flex items-center gap-2 mt-2">
              <Badge className={`${getPriorityColor(project.priority)} text-xs`}>
                {project.priority === "urgent" ? "紧急" :
                 project.priority === "high" ? "高" :
                 project.priority === "medium" ? "中" : "低"}
              </Badge>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {/* 闪电图标按钮 - 标记/取消重点项目 */}
            <Button
              variant="ghost"
              size="icon"
              className={`transition-all ${
                project.is_featured
                  ? "text-yellow-500 hover:text-yellow-600 hover:bg-yellow-500/10"
                  : "text-gray-400 hover:text-yellow-500 hover:bg-yellow-500/10"
              } ${isTogglingFeatured ? 'opacity-50 cursor-not-allowed' : ''}`}
              onClick={handleToggleFeatured}
              disabled={isTogglingFeatured}
              title={project.is_featured ? "取消重点项目" : "标记为重点项目（最多3个）"}
            >
              {isTogglingFeatured ? (
                <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <Zap className={`h-4 w-4 ${project.is_featured ? "fill-yellow-500" : ""}`} />
              )}
            </Button>
            <NotebookButton
              projectId={project.id}
              projectTitle={project.name}
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-gray-400 hover:text-white"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-[#1e293b] border-[#475569]">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(project);
                  }}
                  className="text-white hover:bg-[#475569]"
                >
                  <Edit className="h-4 w-4 mr-2" />
                  编辑
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleArchive}
                  disabled={isArchiving}
                  className="text-orange-400 hover:bg-[#475569]"
                >
                  {isArchiving ? (
                    <>
                      <div className="h-4 w-4 mr-2 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      {project.is_archived ? '恢复中...' : '归档中...'}
                    </>
                  ) : (
                    <>
                      <Archive className="h-4 w-4 mr-2" />
                      {project.is_archived ? '恢复项目' : '归档项目'}
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(project.id);
                  }}
                  className="text-red-400 hover:bg-[#475569]"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  删除
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* 进度条 */}
        <div className="space-y-1">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400" id={`progress-label-${project.id}`}>进度</span>
            <span className="text-white" id={`progress-value-${project.id}`}>{project.progress ?? 0}%</span>
          </div>
          <div
            className="h-2 bg-slate-600 rounded-full overflow-hidden border border-slate-500"
            role="progressbar"
            aria-labelledby={`progress-label-${project.id}`}
            aria-valuenow={project.progress ?? 0}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-describedby={`progress-value-${project.id}`}
          >
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-300 shadow-sm"
              style={{ width: `${project.progress ?? 0}%` }}
            />
          </div>
        </div>

        {/* 统计信息 */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              <span className="text-gray-400">任务进度</span>
            </div>
            <span className="text-white" title={`活动任务数: ${project.active_task_count}, 总任务数: ${project.task_count}`}>
              {project.completed_tasks || 0}/{(project.active_task_count ?? project.task_count) || 0}
            </span>
          </div>

          {/* 预算分配信息 */}
          {project.budget && project.budget > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-green-500" />
                  <span className="text-gray-400">预算</span>
                </div>
                <span className="text-white">
                  {formatBudget(project.budget)}
                </span>
              </div>

              {/* 预算使用率条 */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500">已分配</span>
                  <span className={`${getBudgetUtilizationColor(project.budget_utilization || 0)}`}>
                    {project.budget_utilization?.toFixed(1) || 0}%
                  </span>
                </div>
                <div className="h-1.5 bg-[#1e293b] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      (project.budget_utilization || 0) <= 50 ? 'bg-slate-400' :
                      (project.budget_utilization || 0) <= 80 ? 'bg-slate-500' :
                      (project.budget_utilization || 0) <= 100 ? 'bg-indigo-500' :
                      'bg-red-500'
                    }`}
                    style={{ width: `${Math.min(project.budget_utilization || 0, 100)}%` }}
                  />
                </div>
              </div>

              {/* 预算详情 */}
              <div className="flex justify-between text-xs">
                <div className="flex items-center gap-1">
                  <span className="text-gray-500">已分配:</span>
                  <span className="text-gray-300">
                    {formatBudget(project.allocated_budget || 0)}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-gray-500">未分配:</span>
                  <span className="text-gray-300">
                    {formatBudget(project.unallocated_budget || 0)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 其他信息 */}
          <div className="grid grid-cols-1 gap-2">
            {project.owner ? (
              <UserDisplay
                userId={project.owner}
                showAvatar={true}
                showDepartment={false}
                avatarSize="xs"
                className="text-sm text-gray-400"
              />
            ) : (
              <div className="flex items-center gap-2 text-sm">
                <Users className="h-4 w-4 text-gray-400" />
                <span className="text-gray-400">未分配负责人</span>
              </div>
            )}
            {(project.start_date || project.estimated_end_date) && (
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4 text-gray-400" />
                <span className="text-gray-400">
                  {project.estimated_end_date || project.start_date}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2 text-sm">
              <div className={`w-2 h-2 rounded-full ${getStatusColor(project.status)}`} />
              <span className="text-gray-400">
                {project.status === "planning" ? "规划中" :
                 project.status === "in_progress" ? "进行中" :
                 project.status === "completed" ? "已完成" :
                 project.status === "archived" ? "已归档" : "未知状态"}
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}, (prevProps, nextProps) => {
  // ✅ 自定义比较函数,只比较会影响UI的关键字段
  const prev = prevProps.project;
  const next = nextProps.project;

  return (
    prev.id === next.id &&
    prev.name === next.name &&
    prev.description === next.description &&
    prev.priority === next.priority &&
    prev.status === next.status &&
    prev.progress === next.progress &&
    prev.completed_tasks === next.completed_tasks &&
    prev.task_count === next.task_count &&
    prev.active_task_count === next.active_task_count &&
    prev.budget === next.budget &&
    prev.budget_utilization === next.budget_utilization &&
    prev.allocated_budget === next.allocated_budget &&
    prev.unallocated_budget === next.unallocated_budget &&
    prev.owner === next.owner &&
    prev.start_date === next.start_date &&
    prev.estimated_end_date === next.estimated_end_date &&
    prev.is_featured === next.is_featured &&
    prev.is_archived === next.is_archived &&
    prevProps.getPriorityColor === nextProps.getPriorityColor &&
    prevProps.getStatusColor === nextProps.getStatusColor &&
    prevProps.onEdit === nextProps.onEdit &&
    prevProps.onDelete === nextProps.onDelete &&
    prevProps.onToggleFeatured === nextProps.onToggleFeatured &&
    prevProps.onArchive === nextProps.onArchive
  );
});