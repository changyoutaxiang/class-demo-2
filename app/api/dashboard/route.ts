import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  startOfWeek,
  endOfWeek,
  subDays,
  startOfDay,
  isToday,
  isTomorrow,
  parseISO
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
 * 5. 可选参数 - 按需查询减少数据传输
 *
 * @param includeWeekTasks - 是否包含本周任务 (默认: true)
 * @param includeOverdue - 是否包含超期任务 (默认: true)
 * @param includeRecent - 是否包含最近新增 (默认: true)
 *
 * @example
 * // 只查询项目和项目组,不包含任务
 * GET /api/dashboard?includeWeekTasks=false&includeOverdue=false&includeRecent=false
 *
 * // 只查询项目和本周任务
 * GET /api/dashboard?includeOverdue=false&includeRecent=false
 *
 * @performance 预计响应时间 < 500ms (首次), < 100ms (缓存命中)
 */
export async function GET(request: NextRequest) {
  try {
    const startTime = Date.now();
    const supabase = await createClient();

    // 解析查询参数
    const searchParams = request.nextUrl.searchParams;
    const includeWeekTasks = searchParams.get('includeWeekTasks') !== 'false';
    const includeOverdue = searchParams.get('includeOverdue') !== 'false';
    const includeRecent = searchParams.get('includeRecent') !== 'false';

    // 计算时间范围
    const now = new Date();
    const today = startOfDay(now);
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
    const threeDaysAgo = subDays(now, 3);

    // ✅ 动态构建查询数组 - 根据参数按需查询
    const queries: Promise<any>[] = [
      // 1. 项目组 (必需)
      supabase
        .from('project_groups')
        .select('id, name, description, display_order')
        .order('display_order'),

      // 2. 所有项目 (必需)
      supabase
        .from('projects')
        .select('id, name, status, progress_percentage, estimated_end_date, project_group_id')
        .eq('is_archived', false)  // 不显示已归档的项目
        .order('name'),

      // 3. 所有任务 (必需，用于计算进度和超期任务)
      supabase
        .from('tasks')
        .select('id, name, project_id, status, priority, due_date, estimated_hours'),
    ];

    // 可选查询 - 本周任务
    if (includeWeekTasks) {
      queries.push(
        supabase
          .from('tasks')
          .select('id, name, status, priority, due_date, estimated_hours, project_id')
          .in('status', ['todo', 'in_progress'])
          .gte('due_date', weekStart.toISOString())  // ✅ 修复: 使用weekStart而非today
          .lte('due_date', weekEnd.toISOString())
          .order('priority', { ascending: false })
          .order('due_date', { ascending: true })
      );
    }

    // 可选查询 - 最近新增项目
    if (includeRecent) {
      queries.push(
        supabase
          .from('projects')
          .select('id, name, status, created_at, created_by, project_group_id')
          .eq('is_archived', false)      // 不显示已归档的项目（用户主动归档的项目）
          .neq('status', 'completed')    // 不显示已完成的项目（项目使用 'completed' 状态）
          .gte('created_at', threeDaysAgo.toISOString())
          .order('created_at', { ascending: false })
          .limit(10)
      );
    }

    // 可选查询 - 最近新增任务
    if (includeRecent) {
      queries.push(
        supabase
          .from('tasks')
          .select('id, name, status, priority, created_at, created_by, project_id, is_archived')
          .eq('is_archived', false)    // 不显示已归档的任务（用户主动归档的任务）
          .neq('status', 'done')       // 不显示已完成的任务（任务使用 'done' 状态）
          .gte('created_at', threeDaysAgo.toISOString())
          .order('created_at', { ascending: false })
          .limit(10)
      );
    }

    // ✅ 新增查询 - 重点项目（最多6个）
    queries.push(
      supabase
        .from('projects')
        .select(`
          id,
          name,
          description,
          status,
          priority,
          progress_percentage,
          project_group_id,
          owner_id,
          owner:profiles!owner_id(id, full_name, avatar_url)
        `)
        .eq('is_featured', true)
        .eq('is_archived', false)  // 不显示已归档的项目
        .order('updated_at', { ascending: false })
        .limit(6)
    );

    // 并行执行所有查询
    const results = await Promise.allSettled(queries);

    // 提取必需查询结果(固定索引)
    const projectGroupsResult = results[0];
    const projectsResult = results[1];
    const allTasksResult = results[2];

    // 提取可选查询结果(动态索引)
    let weekTasksResult: typeof results[0] | null = null;
    let recentProjectsResult: typeof results[0] | null = null;
    let recentTasksResult: typeof results[0] | null = null;
    let featuredProjectsResult: typeof results[0] | null = null;

    let currentIndex = 3;
    if (includeWeekTasks) {
      weekTasksResult = results[currentIndex++];
    }
    if (includeRecent) {
      recentProjectsResult = results[currentIndex++];
      recentTasksResult = results[currentIndex++];
    }
    // 重点项目总是在最后一个
    featuredProjectsResult = results[currentIndex++];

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

    const weekTasks: WeekTask[] = weekTasksResult && weekTasksResult.status === 'fulfilled' ? weekTasksResult.value.data || [] : [];
    if (weekTasksResult && weekTasksResult.status === 'rejected') {
      console.error('Failed to fetch week tasks:', weekTasksResult.reason);
      warnings.push('本周任务数据加载失败');
    }

    const recentProjects: RecentProject[] = recentProjectsResult && recentProjectsResult.status === 'fulfilled' ? recentProjectsResult.value.data || [] : [];
    if (recentProjectsResult && recentProjectsResult.status === 'rejected') {
      console.error('Failed to fetch recent projects:', recentProjectsResult.reason);
      warnings.push('最近项目数据加载失败');
    }

    const recentTasks: RecentTask[] = recentTasksResult && recentTasksResult.status === 'fulfilled' ? recentTasksResult.value.data || [] : [];
    if (recentTasksResult && recentTasksResult.status === 'rejected') {
      console.error('Failed to fetch recent tasks:', recentTasksResult.reason);
      warnings.push('最近任务数据加载失败');
    }

    const featuredProjects: BaseProject[] = featuredProjectsResult && featuredProjectsResult.status === 'fulfilled' ? featuredProjectsResult.value.data || [] : [];
    if (featuredProjectsResult && featuredProjectsResult.status === 'rejected') {
      console.error('Failed to fetch featured projects:', featuredProjectsResult.reason);
      warnings.push('重点项目数据加载失败');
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

    // 辅助函数：为任务添加项目和项目组信息
    const enrichTaskWithProject = <T extends { project_id: string }>(task: T) => {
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
    };

    // 增强本周任务 - 添加项目信息和任务分类
    const enrichedWeekTasks: EnrichedWeekTask[] = weekTasks.map(task => {
      // ✅ 计算任务分类(今日/明日/本周) - 使用本地时区
      let category: 'today' | 'tomorrow' | 'this_week' = 'this_week';
      if (task.due_date) {
        // 解析日期字符串，获取日期部分
        const dueDateStr = task.due_date.split('T')[0]; // 获取 YYYY-MM-DD 部分
        const taskDate = new Date(dueDateStr + 'T00:00:00'); // 创建当天零点的日期对象

        // 获取今天和明天的日期字符串（使用中国时区UTC+8）
        const now = new Date();
        // 转换为中国时区
        const chinaOffset = 8 * 60; // UTC+8 in minutes
        const localOffset = now.getTimezoneOffset(); // Local offset in minutes
        const chinaTime = new Date(now.getTime() + (chinaOffset + localOffset) * 60000);

        const todayStr = chinaTime.toISOString().split('T')[0];
        const tomorrow = new Date(chinaTime);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowStr = tomorrow.toISOString().split('T')[0];

        // 调试日志
        console.log('Task date comparison:', {
          taskName: task.name,
          dueDateStr,
          todayStr,
          tomorrowStr,
          isToday: dueDateStr === todayStr,
          isTomorrow: dueDateStr === tomorrowStr
        });

        // 简单的字符串比较，避免时区问题
        if (dueDateStr === todayStr) {
          category = 'today';
        } else if (dueDateStr === tomorrowStr) {
          category = 'tomorrow';
        }
      }

      // 使用辅助函数添加项目信息
      const enrichedTask = enrichTaskWithProject(task);
      return {
        ...enrichedTask,
        category  // ✅ 添加category字段
      };
    });

    // 计算超期任务(仅在请求时计算)
    const overdueTasks: OverdueTask[] = includeOverdue
      ? allTasks
          .filter(task => {
            if (task.status === 'done' || !task.due_date) return false;
            const dueDate = new Date(task.due_date);
            return dueDate < today;
          })
          .map(enrichTaskWithProject)  // 使用辅助函数
          .slice(0, 20)
      : [];

    // 合并最近新增(仅在请求时计算)
    const recentAdditions: RecentAddition[] = includeRecent
      ? [
          ...recentProjects.map(p => ({
            ...p,
            type: 'project' as const,
            project_group: groupMap.get(p.project_group_id)
          })),
          ...recentTasks.map(t => ({
            ...enrichTaskWithProject(t),
            type: 'task' as const
          }))
        ].sort((a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        ).slice(0, 10)
      : [];

    // 增强重点项目数据
    const enrichedFeaturedProjects = featuredProjects.map(project => {
      const tasks = tasksByProject.get(project.id) || [];
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter(t => t.status === 'done').length;
      // 正确的进度计算：排除规划中(planning)和搁置中(pending)的任务
      const activeTasks = tasks.filter(t => t.status !== 'planning' && t.status !== 'pending').length;
      const progress = activeTasks > 0 ? Math.round((completedTasks / activeTasks) * 100) : 0;

      // 获取项目组名称
      const group = projectGroups.find(g => g.id === project.project_group_id);

      // 安全地处理负责人信息 - 使用类型守卫
      let owner = null;
      try {
        const projectData = project as any;
        const ownerProfile = projectData.owner;  // 使用 owner 字段（对应查询中的别名）

        if (ownerProfile && ownerProfile.id && ownerProfile.full_name) {
          owner = {
            id: ownerProfile.id,
            name: ownerProfile.full_name,
            avatar: ownerProfile.avatar_url || null
          };
        }
      } catch (error) {
        console.warn(`Failed to parse owner for project ${project.id}:`, error);
      }

      return {
        ...project,
        task_count: totalTasks,
        active_task_count: activeTasks,  // 添加活动任务数
        completed_tasks: completedTasks,
        progress,
        group_name: group?.name || '',
        owner,  // 添加负责人信息
      };
    });

    const endTime = Date.now();

    const responseData: DashboardResponse = {
      success: true,
      data: {
        projectGroups: enrichedProjectGroups,
        weekTasks: enrichedWeekTasks,
        overdueTasks,
        recentAdditions,
        featuredProjects: enrichedFeaturedProjects,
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

    // ✅ 设置缓存头 - 减少缓存时间，避免跨日期边界时出现问题
    // 计算到下一分钟的秒数，确保在接近零点时缓存时间更短
    const secondsUntilMidnight = Math.floor((new Date().setHours(24, 0, 0, 0) - Date.now()) / 1000);
    const cacheSeconds = Math.min(60, secondsUntilMidnight); // 最多缓存60秒，接近零点时更短

    return NextResponse.json(responseData, {
      headers: {
        'Cache-Control': `private, max-age=${cacheSeconds}, stale-while-revalidate=120`,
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