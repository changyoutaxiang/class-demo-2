/**
 * 缓存优化的数据服务
 * 整合多个API调用，减少网络请求次数
 */

import { supabase } from '@/lib/supabase/client';
import { apiCache, CacheStrategies } from '@/lib/cache/api-cache';

export interface DashboardData {
  projects: any[];
  projectGroups: any[];
  aiConfig?: any;
  timestamp: number;
}

export interface ProjectTasksData {
  tasks: any[];
  project: any;
  kanbanData: Record<string, any[]>;
  timestamp: number;
}

/**
 * 缓存优化的数据服务类
 */
export class CachedDataService {
  /**
   * 获取仪表板所需的全部数据（合并多个API调用）
   * @param groupFilter 项目组筛选
   * @returns 仪表板数据
   */
  async getDashboardData(groupFilter?: string): Promise<DashboardData> {
    const cacheKey = `dashboard_data_${groupFilter || 'all'}`;

    // 尝试从缓存获取
    const cached = apiCache.get(cacheKey);
    if (cached) {
      console.log('Cache hit: Dashboard data');
      return cached;
    }

    console.log('Cache miss: Loading dashboard data from server');

    // 并发获取所有数据
    const [projectGroupsResult, projectsResult] = await Promise.allSettled([
      // 获取项目组
      supabase
        .from('project_groups')
        .select('*')
        .order('display_order'),

      // 获取项目
      this.getProjectsWithFilter(groupFilter),
    ]);

    // 处理结果
    const projectGroups = projectGroupsResult.status === 'fulfilled'
      ? projectGroupsResult.value.data || []
      : [];

    const projects = projectsResult.status === 'fulfilled'
      ? projectsResult.value
      : [];

    const data: DashboardData = {
      projects,
      projectGroups,
      timestamp: Date.now()
    };

    // 缓存数据
    apiCache.set(cacheKey, data, CacheStrategies.PROJECT_DATA);

    return data;
  }

  /**
   * 获取项目任务数据（看板专用）
   * @param projectId 项目ID
   * @returns 项目任务数据
   */
  async getProjectTasksData(projectId: string): Promise<ProjectTasksData> {
    const cacheKey = `project_tasks_${projectId}`;

    // 尝试从缓存获取
    const cached = apiCache.get(cacheKey);
    if (cached) {
      console.log('Cache hit: Project tasks data');
      return cached;
    }

    console.log('Cache miss: Loading project tasks from server');

    // 并发获取项目信息和任务
    const [projectResult, tasksResult] = await Promise.allSettled([
      // 获取项目信息
      supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .single(),

      // 获取项目任务
      supabase
        .from('tasks')
        .select('*')
        .eq('project_id', projectId)
        .order('position', { ascending: true }),
    ]);

    const project = projectResult.status === 'fulfilled'
      ? projectResult.value.data
      : null;

    const tasks = tasksResult.status === 'fulfilled'
      ? tasksResult.value.data || []
      : [];

    // 转换为看板数据格式
    const kanbanData = this.convertToKanbanData(tasks);

    const data: ProjectTasksData = {
      tasks,
      project,
      kanbanData,
      timestamp: Date.now()
    };

    // 缓存数据
    apiCache.set(cacheKey, data, CacheStrategies.TASK_DATA);

    return data;
  }

  /**
   * 获取AI配置数据
   * @returns AI配置
   */
  async getAIConfigData(): Promise<any> {
    const cacheKey = 'ai_config_data';

    // 尝试从缓存获取
    const cached = apiCache.get(cacheKey);
    if (cached) {
      console.log('Cache hit: AI config data');
      return cached;
    }

    console.log('Cache miss: Loading AI config from server');

    try {
      // 这里应该调用实际的AI配置API
      // 暂时返回模拟数据
      const aiConfig = {
        features: [],
        models: [],
        settings: {},
        timestamp: Date.now()
      };

      // 缓存数据
      apiCache.set(cacheKey, aiConfig, CacheStrategies.AI_CONFIG);

      return aiConfig;
    } catch (error) {
      console.error('Failed to load AI config:', error);
      return null;
    }
  }

  /**
   * 根据条件获取项目
   * @param groupFilter 项目组筛选
   * @returns 项目列表
   */
  private async getProjectsWithFilter(groupFilter?: string): Promise<any[]> {
    let query = supabase
      .from('projects')
      .select(`
        *,
        project_groups(name, color)
      `)
      .eq('is_archived', false)  // ✅ 过滤已归档的项目
      .order('name');

    if (groupFilter && groupFilter !== 'all') {
      // 如果有分组筛选，先获取项目组ID
      const { data: groups } = await supabase
        .from('project_groups')
        .select('id')
        .eq('name', groupFilter);

      if (groups && groups.length > 0) {
        query = query.eq('project_group_id', groups[0].id);
      }
    }

    const { data } = await query;
    return data || [];
  }

  /**
   * 将任务列表转换为看板数据格式
   * @param tasks 任务列表
   * @returns 看板数据
   */
  private convertToKanbanData(tasks: any[]): Record<string, any[]> {
    const kanbanData: Record<string, any[]> = {
      planning: [],
      todo: [],
      in_progress: [],
      done: [],
      blocked: [],
      pending: []
    };

    tasks.forEach(task => {
      const status = task.status || 'todo';
      if (kanbanData[status]) {
        kanbanData[status].push(task);
      }
    });

    return kanbanData;
  }

  /**
   * 使任务相关缓存失效
   * @param projectId 项目ID
   */
  invalidateTasksCache(projectId: string): void {
    apiCache.delete(`project_tasks_${projectId}`);
    apiCache.deleteByPattern('dashboard_data');
    console.log(`Invalidated cache for project: ${projectId}`);
  }

  /**
   * 使项目相关缓存失效
   */
  invalidateProjectsCache(): void {
    apiCache.deleteByPattern('dashboard_data');
    apiCache.deleteByPattern('project_tasks');
    console.log('Invalidated all projects cache');
  }

  /**
   * 获取缓存统计信息
   */
  getCacheStats() {
    return apiCache.getStats();
  }

  /**
   * 手动清理过期缓存
   */
  cleanupCache(): number {
    return apiCache.cleanup();
  }
}

// 创建全局实例
export const cachedDataService = new CachedDataService();

// 自动清理过期缓存（每5分钟执行一次）
if (typeof window !== 'undefined') {
  setInterval(() => {
    const cleaned = cachedDataService.cleanupCache();
    if (cleaned > 0) {
      console.log(`Cleaned up ${cleaned} expired cache entries`);
    }
  }, 5 * 60 * 1000);
}