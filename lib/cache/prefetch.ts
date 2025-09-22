import { queryClient } from './query-client';
import { cacheKeys } from './cache-keys';
import { createBrowserClient } from '@supabase/ssr';

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// 预取策略
export const prefetchStrategies = {
  // 预取仪表盘数据
  dashboard: async () => {
    await queryClient.prefetchQuery({
      queryKey: cacheKeys.reports.dashboard(),
      queryFn: async () => {
        const [projects, tasks, timeEntries] = await Promise.all([
          supabase.from('projects').select('*').order('created_at', { ascending: false }),
          supabase.from('tasks').select('*').order('created_at', { ascending: false }),
          supabase.from('time_entries').select('*').order('created_at', { ascending: false }),
        ]);

        return {
          projects: projects.data || [],
          tasks: tasks.data || [],
          timeEntries: timeEntries.data || [],
        };
      },
      staleTime: 1000 * 60 * 10, // 10分钟
    });
  },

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
          const { data: tasks } = await supabase
            .from('tasks')
            .select('status')
            .eq('project_id', projectId);

          const stats = {
            total: tasks?.length || 0,
            completed: tasks?.filter(t => t.status === 'completed').length || 0,
            inProgress: tasks?.filter(t => t.status === 'in_progress').length || 0,
            todo: tasks?.filter(t => t.status === 'todo').length || 0,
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
        let query = supabase
          .from('tasks')
          .select(`
            *,
            project:projects!inner (
              id,
              name,
              color
            ),
            subtasks (*)
          `);

        if (projectId) {
          query = query.eq('project_id', projectId);
        }

        const { data } = await query.order('display_order');

        // 按状态分组
        const columns = {
          planning: [] as any[],
          todo: [] as any[],
          in_progress: [] as any[],
          completed: [] as any[],
          blocked: [] as any[],
          on_hold: [] as any[],
        };

        data?.forEach(task => {
          const status = task.status as keyof typeof columns;
          if (columns[status]) {
            columns[status].push(task);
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
    if (path === '/' || path === '/dashboard') {
      this.queue(() => prefetchStrategies.dashboard(), 'dashboard');
    } else if (path === '/projects') {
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