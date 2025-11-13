/**
 * 项目仪表板数据Hook
 *
 * 统一加载项目综合数据，包括：
 * - 项目基础信息
 * - OKR数据
 * - 预算数据
 * - 文档数据（通过notebooks）
 * - 任务数据
 * - 团队成员数据
 * - 按状态分组的看板数据
 *
 * 数据源：/api/projects/[id] - 一次请求获取所有关联数据
 */

'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { Project, ProjectWithRelations, ProjectKeyResult, ProjectRiskEntry, TaskStatus } from '@/types';
import { toast } from 'sonner';
import { taskService } from '@/lib/services/tasks';

export interface ProjectDashboardData {
  // 项目基础信息（包含关联数据）
  project: (ProjectWithRelations & { tasks?: any[] }) | null;

  // OKR数据
  okr: {
    objective: string | null;
    keyResults: ProjectKeyResult[];
  };

  // 预算数据
  budget: {
    total: number | null;
    actual: number | null;
    allocated: number;
    utilization: number;
  };

  // 文档数据（从notebooks解析）
  documents: Array<{
    id: string;
    title: string;
    document_type: 'background' | 'process' | 'decision' | 'value';
    url: string;
  }>;

  // 任务统计
  taskStats: {
    total: number;
    completed: number;
    inProgress: number;
    todo: number;
  };

  // 团队成员（含任务列表）
  members: Array<{
    userId: string;
    role: string;
    name: string;
    avatar?: string | null;
    taskCount: number;
    tasks: Array<{
      id: string;
      name: string;
      status: 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';
      priority: 'urgent' | 'high' | 'medium' | 'low';
    }>;
  }>;

  // 风险列表
  risks: ProjectRiskEntry[];

  // 负责人信息
  owner: {
    id: string;        // 用户 ID（来自 auth.users，用于权限检查和数据更新）
    name: string;
    avatar?: string | null;
  } | null;

  // 关键任务（可选，最多2个）
  keyTasks: string[];

  // 风险提示（可选）
  riskWarning: string | null;
}

interface UseProjectDashboardReturn {
  data: ProjectDashboardData | null;
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
  // 看板相关数据和方法（只包含3列）
  kanbanData: {
    todo: any[];
    in_progress: any[];
    done: any[];
  };
  moveTask: (taskId: string, sourceStatus: TaskStatus, targetStatus: TaskStatus, targetPosition: number) => Promise<void>;
  reload: () => Promise<void>;
}

/**
 * 项目仪表板数据Hook
 * @param projectId - 项目ID
 * @returns 项目仪表板数据和控制函数
 */
export function useProjectDashboard(projectId: string | null): UseProjectDashboardReturn {
  const [data, setData] = useState<ProjectDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const isRefreshing = useRef(false);  // 防止并发刷新
  const errorCount = useRef(0); // 错误重试计数器

  const fetchProjectData = useCallback(async () => {
    // 防抖：如果正在刷新，等待当前刷新完成
    if (isRefreshing.current) {
      console.log('【DEBUG】正在刷新中，跳过本次请求');
      return;
    }

    isRefreshing.current = true;
    if (!projectId) {
      setData(null);
      isRefreshing.current = false;
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // 调用现有API获取项目完整数据
      console.log('【USE-PROJECT-DASHBOARD】开始获取项目数据', { projectId, timestamp: new Date().toISOString() });
      const response = await fetch(`/api/projects/${projectId}`);
      console.log('【USE-PROJECT-DASHBOARD】API响应', { status: response.status, ok: response.ok, url: response.url });

      if (!response.ok) {
        if (response.status === 401) {
          console.warn('【USE-PROJECT-DASHBOARD】401 未授权，阻止跳转，展示错误提示');
          throw new Error('未授权或无访问权限，请联系项目管理员');
        }
        // 尝试解析错误响应体
        try {
          const errorResult = await response.json();
          console.error('【USE-PROJECT-DASHBOARD】API错误响应', {
            status: response.status,
            statusText: response.statusText,
            error: errorResult.error,
            details: errorResult.details,
            debug: errorResult.debug
          });
          const errorMsg = errorResult.error || `HTTP ${response.status}`;
          const details = errorResult.details ? `\n详情: ${errorResult.details}` : '';
          throw new Error(`获取项目数据失败: ${errorMsg}${details}`);
        } catch (parseError) {
          // 如果解析失败，使用基本错误信息
          console.error('【USE-PROJECT-DASHBOARD】解析错误响应失败', { parseError });
          throw new Error(`获取项目数据失败: HTTP ${response.status} ${response.statusText || 'Internal Server Error'}`);
        }
      }

      const result = await response.json();
      console.log('【USE-PROJECT-DASHBOARD】API数据获取成功', { hasData: !!result.data });

      const project: ProjectWithRelations = result.data;

      // 解析OKR数据
      const okrKeyResults = Array.isArray(project.okr_key_results)
        ? project.okr_key_results
        : [];

      // 解析预算数据（优先使用 API 计算的值，向后兼容）
      const budgetDetail = project.project_budgets?.[0];
      const totalBudget = budgetDetail?.total_budget ?? project.budget ?? null;
      const actualCost = budgetDetail?.actual_cost ?? project.actual_cost ?? null;

      // 使用 API 返回的计算值（服务端已计算）
      const allocatedBudget = project.allocated_budget ?? 0;
      const budgetUtilization = project.budget_utilization ?? 0;

      // 获取任务列表（用于任务统计）
      const tasks = project.tasks || [];

      // 解析文档数据（从notebooks）
      const notebooks = project.notebooks || [];
      const documents = notebooks
        .filter(nb => nb.document_type)
        .map(nb => ({
          id: nb.id,
          title: nb.title,
          document_type: nb.document_type as 'background' | 'process' | 'decision' | 'value',
          url: `/notebooks?notebookId=${nb.id}`,
        }));

      // 计算任务统计
      const taskStats = {
        total: tasks.length,
        completed: tasks.filter(t => t.status === 'done').length,
        inProgress: tasks.filter(t => t.status === 'in_progress').length,
        todo: tasks.filter(t => t.status === 'todo').length,
      };

      // 解析团队成员（含任务列表）
      const projectMembers = project.project_members || [];
      const members = projectMembers.map(pm => {
        // 筛选该成员负责的任务（使用 assigned_to 字段）
        const memberTasks = tasks
          .filter(task => task.assigned_to === pm.user_id)
          .map(task => ({
            id: task.id,
            name: task.name,
            status: task.status,  // 移除强制类型转换，保留原始状态
            priority: (task.priority || 'medium') as 'urgent' | 'high' | 'medium' | 'low',
          }));

        return {
          userId: pm.user_id,
          role: pm.role,
          name: pm.users?.name || pm.users?.email || '未知用户',
          avatar: pm.users?.avatar,
          taskCount: memberTasks.length,
          tasks: memberTasks,
        };
      });

      // 获取负责人
      const ownerMember = projectMembers.find(pm => pm.role === 'owner');
      const owner = ownerMember?.users ? {
        id: ownerMember.users.id,
        name: ownerMember.users.name || ownerMember.users.email,
        avatar: ownerMember.users.avatar,
      } : null;

      // 解析风险数据
      const risks = Array.isArray(project.risk_register)
        ? project.risk_register
        : [];

      // 提取关键任务（支持最多2个）- 将ID转换为任务名称
      let keyTasks: string[] = [];
      console.log('【关键任务调试】数据库原始值:', project.key_tasks, '任务总数:', tasks.length);
      console.log('【关键任务调试】所有任务ID:', tasks.map(t => t.id));
      if (Array.isArray(project.key_tasks) && project.key_tasks.length > 0) {
        console.log('【关键任务调试】key_tasks数组:', project.key_tasks);
        // 将任务ID转换为任务名称
        keyTasks = project.key_tasks.slice(0, 2).map(taskId => {
          const task = tasks.find(t => t.id === taskId);
          const taskName = task ? task.name : `任务ID: ${taskId.substring(0, 8)}`;
          console.log('【关键任务调试】查找任务ID:', taskId, '找到:', !!task, '名称:', taskName);
          return taskName;
        });
        console.log('【关键任务调试】转换前过滤:', keyTasks);
      } else if (project.key_task) {
        // 兼容旧数据：key_task 是单个任务名称
        console.log('【关键任务调试】使用旧数据格式:', project.key_task);
        keyTasks = [project.key_task];
      }
      // 如果没有关键任务，返回空数组
      keyTasks = keyTasks.filter(Boolean);  // 过滤掉空值
      console.log('【关键任务调试】转换后名称:', keyTasks, '长度:', keyTasks.length);

      // 提取风险提示（从最高影响程度风险）
      const highRisks = risks.filter(r => r.impact === 'high' || r.impact === 'critical');
      const riskWarning = highRisks.length > 0 ? (highRisks[0].description || null) : null;

      // 计算项目进度（参考 project-card-neo 逻辑）
      const taskProgress = taskStats.total > 0
        ? Math.round((taskStats.completed / taskStats.total) * 100)
        : 0;

      // 计算时间进度（如果有开始和结束时间）
      let timeProgress = 0;
      if (project.start_date && project.estimated_end_date) {
        const start = new Date(project.start_date).getTime();
        const end = new Date(project.estimated_end_date).getTime();
        const now = Date.now();

        if (now >= start && now <= end) {
          timeProgress = Math.round(((now - start) / (end - start)) * 100);
        } else if (now > end) {
          timeProgress = 100;
        }
      }

      // 从 ProjectWithRelations 中提取 Project 基础字段
      // 移除嵌套的关联数据（已经在上面提取到独立字段中）
      const { project_budgets, project_members, notebooks: _notebooks, ...projectBase } = project;

      // 组装仪表板数据（添加进度信息）
      const dashboardData: ProjectDashboardData = {
        project: {
          ...projectBase as ProjectWithRelations,
          progress: taskProgress,  // 添加任务完成进度
          timeProgress,            // 添加时间进度（可选）
        },
        okr: {
          objective: project.okr_objective || null,
          keyResults: okrKeyResults,
        },
        budget: {
          total: totalBudget,
          actual: actualCost,
          allocated: allocatedBudget,
          utilization: budgetUtilization,
        },
        documents,
        taskStats,
        members,
        risks,
        owner,
        keyTasks,
        riskWarning,
      };

      setData(dashboardData);
      setError(null); // 清除错误状态
      errorCount.current = 0; // 重置错误计数器
    } catch (err) {
      console.error('【USE-PROJECT-DASHBOARD】加载项目仪表板数据失败:', err);
      console.error('【USE-PROJECT-DASHBOARD】错误详情', {
        error: err,
        message: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
        name: err instanceof Error ? err.name : undefined
      });
      setError(err instanceof Error ? err : new Error('未知错误'));
      errorCount.current += 1; // 增加错误计数
    } finally {
      setIsLoading(false);
      isRefreshing.current = false;  // 释放锁
    }
  }, [projectId]);

  // 初始加载 - 添加错误重试限制
  useEffect(() => {
    // 只有有效的projectId才尝试加载数据
    if (!projectId) {
      console.log('【USE-PROJECT-DASHBOARD】无效的项目ID，跳过数据加载');
      setData(null);
      setIsLoading(false);
      return;
    }

    // 如果上次请求失败且重试次数过多，停止重试
    if (error && errorCount.current >= 3) {
      console.log('【USE-PROJECT-DASHBOARD】重试次数过多（3次），停止加载');
      setIsLoading(false); // 确保加载状态被重置
      return;
    }

    // 只有在没有错误或者错误次数未达上限时才加载数据
    fetchProjectData();
  }, [projectId, error]); // 添加error依赖以响应错误状态变化

  // 按状态分组的看板数据（只显示3列）
  const kanbanData = useMemo(() => {
    if (!data?.project?.tasks) {
      return {
        todo: [],
        in_progress: [],
        done: []
      };
    }

    const tasks = data.project.tasks;
    return {
      todo: tasks.filter((t: any) => t.status === 'todo') as any[],
      in_progress: tasks.filter((t: any) => t.status === 'in_progress') as any[],
      done: tasks.filter((t: any) => t.status === 'done') as any[]
    };
  }, [data?.project?.tasks]);

  // 移动任务功能
  const moveTask = useCallback(async (
    taskId: string,
    sourceStatus: TaskStatus,
    targetStatus: TaskStatus,
    targetPosition: number
  ) => {
    try {
      await taskService.updateTaskStatus(taskId, targetStatus);
      toast.success('任务状态更新成功');
    } catch (error) {
      console.error('移动任务失败:', error);
      toast.error('移动任务失败');
      throw error;
    }
  }, []);

  // 重新加载数据
  const reload = useCallback(async () => {
    // 防抖：使用 isRefreshing 防止并发调用
    if (!isRefreshing.current) {
      await fetchProjectData();
    }
  }, [fetchProjectData]);

  return {
    data,
    isLoading,
    error,
    refetch: fetchProjectData,
    kanbanData,
    moveTask,
    reload,
  };
}
