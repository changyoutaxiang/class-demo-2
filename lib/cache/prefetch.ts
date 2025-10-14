import { queryClient } from './query-client';
import { cacheKeys } from './cache-keys';
import { supabase } from '@/lib/supabase/client';
import { Tables } from '@/lib/supabase/database.types';

// ✅ 使用统一的浏览器客户端实例

// 带关联数据的任务类型
type TaskWithRelations = Tables<'tasks'> & {
  project?: {
    id: string
    name: string
    // ✅ 移除不存在的 color 字段
  } | null
  subtasks?: Tables<'subtasks'>[]
}

// 预取策略
export const prefetchStrategies = {
  // 预取项目列表
  projectList: async () => {
    await queryClient.prefetchQuery({
      queryKey: cacheKeys.projects.lists(),
      queryFn: async () => {
        const { data } = await supabase
          .from('projects')
          .select(`
            *,
            project_groups (name),
            tasks (count)
          `)
          .order('created_at', { ascending: false });

        return data || [];
      },
      staleTime: 1000 * 60 * 5, // 5分钟
    });
  },

  // 预取项目详情及相关数据
  projectDetail: async (projectId: string) => {
    await Promise.all([
      // 项目基本信息
      queryClient.prefetchQuery({
        queryKey: cacheKeys.projects.detail(projectId),
        queryFn: async () => {
          const { data } = await supabase
            .from('projects')
            .select('*')
            .eq('id', projectId)
            .single();
          return data;
        },
      }),

      // 项目任务
      queryClient.prefetchQuery({
        queryKey: cacheKeys.tasks.list(projectId),
        queryFn: async () => {
          const { data } = await supabase
            .from('tasks')
            .select(`
              *,
              subtasks (*)
            `)
            .eq('project_id', projectId)
            .order('display_order');
          return data || [];
        },
      }),

      // 项目统计
      queryClient.prefetchQuery({
        queryKey: cacheKeys.projects.stats(projectId),
        queryFn: async () => {
          const { data: tasks } = await (supabase
            .from('tasks') as any)
            .select('status')
            .eq('project_id', projectId);

          const stats = {
            total: tasks?.length || 0,
            completed: tasks?.filter((t: any) => t.status === 'completed').length || 0,
            inProgress: tasks?.filter((t: any) => t.status === 'in_progress').length || 0,
            todo: tasks?.filter((t: any) => t.status === 'todo').length || 0,
          };

          return stats;
        },
      }),
    ]);
  },

  // 预取看板数据
  kanbanData: async (projectId?: string) => {
    await queryClient.prefetchQuery({
      queryKey: cacheKeys.kanban.data(projectId),
      queryFn: async () => {
        let query = (supabase
          .from('tasks') as any)
          .select(`
            *,
            project:projects!inner (
              id,
              name
            ),
            subtasks (*)
          `);

        if (projectId) {
          query = query.eq('project_id', projectId);
        }

        const { data } = await query.order('display_order');

        // ✅ 按状态分组 - 使用明确的类型定义
        const columns: Record<string, TaskWithRelations[]> = {
          planning: [],
          todo: [],
          in_progress: [],
          completed: [],
          blocked: [],
          on_hold: [],
        };

        data?.forEach((task: any) => {
          const status = task.status;
          if (status && columns[status]) {
            columns[status].push(task as TaskWithRelations);
          }
        });

        return columns;
      },
      staleTime: 1000 * 60 * 3, // 3分钟
    });
  },

  // 预取甘特图数据
  ganttData: async (projectId?: string) => {
    await queryClient.prefetchQuery({
      queryKey: cacheKeys.gantt.data(projectId),
      queryFn: async () => {
        let query = supabase
          .from('tasks')
          .select(`
            *,
            project:projects (
              id,
              name,
              color
            ),
            subtasks (
              *,
              dependencies:subtask_dependencies (*)
            )
          `);

        if (projectId) {
          query = query.eq('project_id', projectId);
        }

        const { data } = await query
          .not('start_date', 'is', null)
          .not('end_date', 'is', null)
          .order('start_date');

        return data || [];
      },
      staleTime: 1000 * 60 * 5, // 5分钟
    });
  },

  // 预取日历事件
  calendarEvents: async (start: string, end: string) => {
    await queryClient.prefetchQuery({
      queryKey: cacheKeys.calendar.events(start, end),
      queryFn: async () => {
        const { data } = await supabase
          .from('tasks')
          .select(`
            *,
            project:projects (
              id,
              name,
              color
            )
          `)
          .gte('start_date', start)
          .lte('end_date', end)
          .order('start_date');

        return data || [];
      },
      staleTime: 1000 * 60 * 10, // 10分钟
    });
  },
};

// 智能预取 - 根据用户行为预测下一步可能访问的数据
export class SmartPrefetch {
  private static prefetchQueue: Set<string> = new Set();
  private static prefetchTimeout: NodeJS.Timeout | null = null;

  // 添加到预取队列
  static queue(action: () => Promise<void>, key: string) {
    if (this.prefetchQueue.has(key)) return;

    this.prefetchQueue.add(key);

    // 延迟执行，避免频繁预取
    if (this.prefetchTimeout) {
      clearTimeout(this.prefetchTimeout);
    }

    this.prefetchTimeout = setTimeout(() => {
      action().catch(console.error);
      this.prefetchQueue.delete(key);
    }, 500);
  }

  // 鼠标悬停时预取
  static onHover(type: 'project' | 'task' | 'kanban' | 'gantt', id?: string) {
    switch (type) {
      case 'project':
        if (id) {
          this.queue(() => prefetchStrategies.projectDetail(id), `project-${id}`);
        }
        break;
      case 'kanban':
        this.queue(() => prefetchStrategies.kanbanData(id), `kanban-${id || 'all'}`);
        break;
      case 'gantt':
        this.queue(() => prefetchStrategies.ganttData(id), `gantt-${id || 'all'}`);
        break;
    }
  }

  // 路由即将变化时预取
  static onRouteChange(path: string) {
    if (path === '/projects') {
      this.queue(() => prefetchStrategies.projectList(), 'project-list');
    } else if (path.startsWith('/projects/')) {
      const projectId = path.split('/')[2];
      if (projectId && projectId !== 'new') {
        this.queue(() => prefetchStrategies.projectDetail(projectId), `project-${projectId}`);
      }
    } else if (path === '/kanban') {
      this.queue(() => prefetchStrategies.kanbanData(), 'kanban-all');
    } else if (path === '/gantt') {
      this.queue(() => prefetchStrategies.ganttData(), 'gantt-all');
    }
  }

  // 清理预取队列
  static clear() {
    this.prefetchQueue.clear();
    if (this.prefetchTimeout) {
      clearTimeout(this.prefetchTimeout);
      this.prefetchTimeout = null;
    }
  }
}