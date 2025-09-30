import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  startOfWeek,
  endOfWeek,
  subDays,
  startOfDay
} from 'date-fns';
import type {
  FullProjectGroup,
  BaseProject,
  BaseTask,
  WeekTask,
  RecentProject,
  RecentTask,
  EnrichedProject,
  EnrichedProjectGroup,
  EnrichedWeekTask,
  OverdueTask,
  RecentAddition,
  DashboardResponse,
  HealthStatus,
} from '@/types/dashboard';

/**
 * Dashboard 数据API - 统一入口
 *
 * 性能优化策略:
 * 1. 并行查询 - 避免串行等待
 * 2. 浅层查询 - 客户端组装(比深度join更快)
 * 3. Promise.allSettled - 避免单点失败
 * 4. HTTP缓存 - 5分钟缓存减少数据库压力
 *
 * @performance 预计响应时间 < 500ms (首次), < 100ms (缓存命中)
 */
export async function GET(request: NextRequest) {
  try {
    const startTime = Date.now();
    const supabase = await createClient();

    // 计算时间范围
    const now = new Date();
    const today = startOfDay(now);
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
    const threeDaysAgo = subDays(now, 3);

    // ✅ 并行批量查询 - 浅层查询,避免深度嵌套
    const [
      projectGroupsResult,
      projectsResult,
      allTasksResult,
      weekTasksResult,
      recentProjectsResult,
      recentTasksResult,
    ] = await Promise.allSettled([
      // 1. 项目组
      supabase
        .from('project_groups')
        .select('id, name, description, display_order')
        .order('display_order'),

      // 2. 所有项目
      supabase
        .from('projects')
        .select('id, name, status, progress_percentage, estimated_end_date, project_group_id')
        .order('name'),

      // 3. 所有任务(用于计算进度)
      supabase
        .from('tasks')
        .select('id, project_id, status, due_date'),

      // 4. 本周任务(详细信息)
      supabase
        .from('tasks')
        .select('id, name, status, priority, due_date, estimated_hours, project_id')
        .in('status', ['todo', 'in_progress'])
        .gte('due_date', today.toISOString())
        .lte('due_date', weekEnd.toISOString())
        .order('priority', { ascending: false })
        .order('due_date', { ascending: true }),

      // 5. 最近新增项目
      supabase
        .from('projects')
        .select('id, name, status, created_at, created_by, project_group_id')
        .gte('created_at', threeDaysAgo.toISOString())
        .order('created_at', { ascending: false })
        .limit(10),

      // 6. 最近新增任务
      supabase
        .from('tasks')
        .select('id, name, status, priority, created_at, created_by, project_id')
        .gte('created_at', threeDaysAgo.toISOString())
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    // 提取数据并收集失败信息
    const warnings: string[] = [];

    const projectGroups: FullProjectGroup[] = projectGroupsResult.status === 'fulfilled' ? projectGroupsResult.value.data || [] : [];
    if (projectGroupsResult.status === 'rejected') {
      console.error('Failed to fetch project groups:', projectGroupsResult.reason);
      warnings.push('项目组数据加载失败');
    }

    const projects: BaseProject[] = projectsResult.status === 'fulfilled' ? projectsResult.value.data || [] : [];
    if (projectsResult.status === 'rejected') {
      console.error('Failed to fetch projects:', projectsResult.reason);
      warnings.push('项目数据加载失败');
    }

    const allTasks: BaseTask[] = allTasksResult.status === 'fulfilled' ? allTasksResult.value.data || [] : [];
    if (allTasksResult.status === 'rejected') {
      console.error('Failed to fetch all tasks:', allTasksResult.reason);
      warnings.push('任务数据加载失败');
    }

    const weekTasks: WeekTask[] = weekTasksResult.status === 'fulfilled' ? weekTasksResult.value.data || [] : [];
    if (weekTasksResult.status === 'rejected') {
      console.error('Failed to fetch week tasks:', weekTasksResult.reason);
      warnings.push('本周任务数据加载失败');
    }

    const recentProjects: RecentProject[] = recentProjectsResult.status === 'fulfilled' ? recentProjectsResult.value.data || [] : [];
    if (recentProjectsResult.status === 'rejected') {
      console.error('Failed to fetch recent projects:', recentProjectsResult.reason);
      warnings.push('最近项目数据加载失败');
    }

    const recentTasks: RecentTask[] = recentTasksResult.status === 'fulfilled' ? recentTasksResult.value.data || [] : [];
    if (recentTasksResult.status === 'rejected') {
      console.error('Failed to fetch recent tasks:', recentTasksResult.reason);
      warnings.push('最近任务数据加载失败');
    }

    // ✅ 在服务端内存组装数据(比数据库join更快)
    const tasksByProject = new Map<string, BaseTask[]>();
    allTasks.forEach(task => {
      if (!tasksByProject.has(task.project_id)) {
        tasksByProject.set(task.project_id, []);
      }
      tasksByProject.get(task.project_id)!.push(task);
    });

    // 增强项目数据
    const enrichedProjects: EnrichedProject[] = projects.map(project => {
      const tasks = tasksByProject.get(project.id) || [];
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter(t => t.status === 'done').length;
      const blockedTasks = tasks.filter(t => t.status === 'blocked').length;
      const planningTasks = tasks.filter(t => t.status === 'planning').length;
      const pendingTasks = tasks.filter(t => t.status === 'pending').length;

      const actualTasks = totalTasks - planningTasks - pendingTasks;
      const calculatedProgress = actualTasks > 0
        ? Math.round((completedTasks / actualTasks) * 100)
        : 0;

      let healthStatus: HealthStatus = 'good';
      if (blockedTasks > totalTasks * 0.3) {
        healthStatus = 'danger';
      } else if (blockedTasks > 0 || calculatedProgress < 50) {
        healthStatus = 'warning';
      }

      return {
        ...project,
        totalTasks,
        actualTasks,
        completedTasks,
        blockedTasks,
        healthStatus,
        progress_percentage: calculatedProgress,
      };
    });

    // 按项目组分组
    const projectsByGroup = new Map<string, EnrichedProject[]>();
    enrichedProjects.forEach(project => {
      if (!projectsByGroup.has(project.project_group_id)) {
        projectsByGroup.set(project.project_group_id, []);
      }
      projectsByGroup.get(project.project_group_id)!.push(project);
    });

    const enrichedProjectGroups: EnrichedProjectGroup[] = projectGroups.map(group => ({
      ...group,
      projects: projectsByGroup.get(group.id) || [],
    }));

    // 构建映射表用于增强任务数据
    const projectMap = new Map(projects.map(p => [p.id, p]));
    const groupMap = new Map(projectGroups.map(g => [g.id, g]));

    // 增强本周任务
    const enrichedWeekTasks: EnrichedWeekTask[] = weekTasks.map(task => {
      const project = projectMap.get(task.project_id);
      const group = project ? groupMap.get(project.project_group_id) : null;
      return {
        ...task,
        project: project ? {
          id: project.id,
          name: project.name,
          project_group: group ? { name: group.name } : null
        } : null
      };
    });

    // 计算超期任务
    const overdueTasks: OverdueTask[] = allTasks
      .filter(task => {
        if (task.status === 'done' || !task.due_date) return false;
        const dueDate = new Date(task.due_date);
        return dueDate < today;
      })
      .slice(0, 20);

    // 合并最近新增
    const recentAdditions: RecentAddition[] = [
      ...recentProjects.map(p => ({
        ...p,
        type: 'project' as const,
        project_group: groupMap.get(p.project_group_id)
      })),
      ...recentTasks.map(t => {
        const project = projectMap.get(t.project_id);
        const group = project ? groupMap.get(project.project_group_id) : null;
        return {
          ...t,
          type: 'task' as const,
          project: project ? {
            id: project.id,
            name: project.name,
            project_group: group ? { name: group.name } : null
          } : null
        };
      })
    ].sort((a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    ).slice(0, 10);

    const endTime = Date.now();

    const responseData: DashboardResponse = {
      success: true,
      data: {
        projectGroups: enrichedProjectGroups,
        weekTasks: enrichedWeekTasks,
        overdueTasks,
        recentAdditions,
      },
      meta: {
        timestamp: now.toISOString(),
        queryTime: endTime - startTime,
        projectsCount: projects.length,
        tasksCount: allTasks.length,
      },
      // 仅在有警告时包含warnings字段
      ...(warnings.length > 0 && { warnings }),
    };

    // ✅ 设置缓存头 - 5分钟私有缓存（防止CDN缓存用户数据）
    return NextResponse.json(responseData, {
      headers: {
        'Cache-Control': 'private, max-age=300, stale-while-revalidate=600',
        'Content-Type': 'application/json',
      }
    });

  } catch (error) {
    console.error('Dashboard API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development'
          ? (error as Error).message
          : 'Failed to load dashboard data'
      },
      { status: 500 }
    );
  }
}