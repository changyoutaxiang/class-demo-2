/**
 * 缓存预热机制
 * 在用户登录或会话开始时预加载常用数据到缓存
 */

import { MemoryCache } from './memory-cache';
import { supabase } from '@/lib/supabase/client';

// =====================================================
// 配置
// =====================================================

interface WarmupConfig {
  projects: boolean;
  tasks: boolean;
  notebooks: boolean;
  budgets: boolean;
  recentProjects: boolean;
  activeProjects: boolean;
}

const DEFAULT_CONFIG: WarmupConfig = {
  projects: true,
  tasks: true,
  notebooks: true,
  budgets: true,
  recentProjects: true,
  activeProjects: true,
};

// =====================================================
// 缓存实例
// =====================================================

const projectsCache = new MemoryCache(
  5 * 60 * 1000, // ttl: 5 minutes
  100,           // maxSize: 100 entries
  60000          // cleanupIntervalMs: 1 minute
);

const tasksCache = new MemoryCache(
  5 * 60 * 1000, // ttl: 5 minutes
  200,           // maxSize: 200 entries
  60000          // cleanupIntervalMs: 1 minute
);

const notebooksCache = new MemoryCache(
  5 * 60 * 1000, // ttl: 5 minutes
  100,           // maxSize: 100 entries
  60000          // cleanupIntervalMs: 1 minute
);

const budgetsCache = new MemoryCache(
  5 * 60 * 1000, // ttl: 5 minutes
  50,            // maxSize: 50 entries
  60000          // cleanupIntervalMs: 1 minute
);

// =====================================================
// 预热函数
// =====================================================

/**
 * 预热项目数据
 */
async function warmupProjects(userId: string): Promise<void> {
  try {
    // 1. 预热所有项目列表
    const { data: allProjects } = await supabase
      .from('projects')
      .select('*')
      .eq('created_by', userId)
      .order('updated_at', { ascending: false });

    if (allProjects) {
      projectsCache.set(`projects:user:${userId}:all`, allProjects);
    }

    // 2. 预热活跃项目
    const { data: activeProjects } = await supabase
      .from('projects')
      .select('*')
      .eq('created_by', userId)
      .in('status', ['in_progress', 'planning'])
      .order('updated_at', { ascending: false })
      .limit(10);

    if (activeProjects) {
      projectsCache.set(`projects:user:${userId}:active`, activeProjects);
    }

    // 3. 预热最近项目
    const { data: recentProjects } = await supabase
      .from('projects')
      .select('*')
      .eq('created_by', userId)
      .order('updated_at', { ascending: false })
      .limit(10);

    if (recentProjects) {
      projectsCache.set(`projects:user:${userId}:recent`, recentProjects);
    }

    console.log(`[Cache Warmup] 项目数据预热完成 (${allProjects?.length || 0} 个项目)`);
  } catch (error) {
    console.error('[Cache Warmup] 项目数据预热失败:', error);
  }
}

/**
 * 预热任务数据
 */
async function warmupTasks(userId: string): Promise<void> {
  try {
    // 1. 预热所有任务列表
    const { data: allTasks } = await supabase
      .from('tasks')
      .select('*')
      .eq('created_by', userId)
      .order('updated_at', { ascending: false });

    if (allTasks) {
      tasksCache.set(`tasks:user:${userId}:all`, allTasks);
    }

    // 2. 预热进行中的任务
    const { data: activeTasks } = await supabase
      .from('tasks')
      .select('*')
      .eq('created_by', userId)
      .eq('status', 'in_progress')
      .order('updated_at', { ascending: false })
      .limit(20);

    if (activeTasks) {
      tasksCache.set(`tasks:user:${userId}:in_progress`, activeTasks);
    }

    // 3. 预热待办任务
    const { data: todoTasks } = await supabase
      .from('tasks')
      .select('*')
      .eq('created_by', userId)
      .eq('status', 'todo')
      .order('priority', { ascending: false })
      .limit(20);

    if (todoTasks) {
      tasksCache.set(`tasks:user:${userId}:todo`, todoTasks);
    }

    console.log(`[Cache Warmup] 任务数据预热完成 (${allTasks?.length || 0} 个任务)`);
  } catch (error) {
    console.error('[Cache Warmup] 任务数据预热失败:', error);
  }
}

/**
 * 预热笔记本数据
 */
async function warmupNotebooks(userId: string): Promise<void> {
  try {
    // 1. 预热所有笔记本列表
    const { data: allNotebooks } = await supabase
      .from('notebooks')
      .select('*')
      .eq('created_by', userId)
      .eq('is_archived', false)
      .order('updated_at', { ascending: false });

    if (allNotebooks) {
      notebooksCache.set(`notebooks:user:${userId}:all`, allNotebooks);
    }

    // 2. 预热收藏笔记本
    const { data: favoriteNotebooks } = await supabase
      .from('notebooks')
      .select('*')
      .eq('created_by', userId)
      .eq('is_favorite', true)
      .order('updated_at', { ascending: false })
      .limit(10);

    if (favoriteNotebooks) {
      notebooksCache.set(`notebooks:user:${userId}:favorites`, favoriteNotebooks);
    }

    // 3. 预热最近笔记本
    const { data: recentNotebooks } = await supabase
      .from('notebooks')
      .select('*')
      .eq('created_by', userId)
      .order('updated_at', { ascending: false })
      .limit(10);

    if (recentNotebooks) {
      notebooksCache.set(`notebooks:user:${userId}:recent`, recentNotebooks);
    }

    console.log(`[Cache Warmup] 笔记本数据预热完成 (${allNotebooks?.length || 0} 个笔记本)`);
  } catch (error) {
    console.error('[Cache Warmup] 笔记本数据预热失败:', error);
  }
}

/**
 * 预热预算数据
 */
async function warmupBudgets(userId: string): Promise<void> {
  try {
    // 1. 预热所有预算列表
    const { data: allBudgets } = await supabase
      .from('project_budgets')
      .select('*')
      .eq('created_by', userId)
      .order('created_at', { ascending: false });

    if (allBudgets) {
      budgetsCache.set(`budgets:user:${userId}:all`, allBudgets);
    }

    // 2. 预热活跃预算
    const { data: activeBudgets } = await supabase
      .from('project_budgets')
      .select('*')
      .eq('created_by', userId)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(10);

    if (activeBudgets) {
      budgetsCache.set(`budgets:user:${userId}:active`, activeBudgets);
    }

    console.log(`[Cache Warmup] 预算数据预热完成 (${allBudgets?.length || 0} 个预算)`);
  } catch (error) {
    console.error('[Cache Warmup] 预算数据预热失败:', error);
  }
}

// =====================================================
// 主预热函数
// =====================================================

/**
 * 执行完整的缓存预热
 */
export async function warmupCache(
  userId: string,
  config: Partial<WarmupConfig> = {}
): Promise<{
  success: boolean;
  duration: number;
  errors: string[];
}> {
  const startTime = Date.now();
  const errors: string[] = [];
  const finalConfig = { ...DEFAULT_CONFIG, ...config };

  console.log(`[Cache Warmup] 开始为用户 ${userId} 预热缓存...`);

  try {
    // 并行执行所有预热任务
    const warmupPromises: Promise<void>[] = [];

    if (finalConfig.projects) {
      warmupPromises.push(
        warmupProjects(userId).catch(err => {
          errors.push(`项目预热失败: ${err.message}`);
        })
      );
    }

    if (finalConfig.tasks) {
      warmupPromises.push(
        warmupTasks(userId).catch(err => {
          errors.push(`任务预热失败: ${err.message}`);
        })
      );
    }

    if (finalConfig.notebooks) {
      warmupPromises.push(
        warmupNotebooks(userId).catch(err => {
          errors.push(`笔记本预热失败: ${err.message}`);
        })
      );
    }

    if (finalConfig.budgets) {
      warmupPromises.push(
        warmupBudgets(userId).catch(err => {
          errors.push(`预算预热失败: ${err.message}`);
        })
      );
    }

    // 等待所有预热任务完成
    await Promise.all(warmupPromises);

    const duration = Date.now() - startTime;
    console.log(`[Cache Warmup] 缓存预热完成，耗时 ${duration}ms`);

    return {
      success: errors.length === 0,
      duration,
      errors,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error('[Cache Warmup] 缓存预热失败:', error);

    return {
      success: false,
      duration,
      errors: [...errors, `预热失败: ${error instanceof Error ? error.message : String(error)}`],
    };
  }
}

/**
 * 清除用户缓存
 */
export function clearUserCache(userId: string): void {
  console.log(`[Cache Warmup] 清除用户 ${userId} 的缓存...`);

  // 清除所有用户相关的缓存键
  const cacheInstances = [projectsCache, tasksCache, notebooksCache, budgetsCache];

  cacheInstances.forEach(cache => {
    const allKeys = cache.keys();
    const userKeys = allKeys.filter(key => key.includes(`user:${userId}`));
    userKeys.forEach(key => cache.delete(key));
  });

  console.log(`[Cache Warmup] 用户缓存清除完成`);
}

/**
 * 获取缓存统计信息
 */
export function getCacheStats(): {
  projects: { size: number; hitRate: number };
  tasks: { size: number; hitRate: number };
  notebooks: { size: number; hitRate: number };
  budgets: { size: number; hitRate: number };
  total: { size: number; avgHitRate: number };
} {
  const projectsStats = projectsCache.getStats();
  const tasksStats = tasksCache.getStats();
  const notebooksStats = notebooksCache.getStats();
  const budgetsStats = budgetsCache.getStats();

  const totalSize = projectsStats.size + tasksStats.size + notebooksStats.size + budgetsStats.size;
  const avgHitRate = (projectsStats.hitRate + tasksStats.hitRate + notebooksStats.hitRate + budgetsStats.hitRate) / 4;

  return {
    projects: { size: projectsStats.size, hitRate: projectsStats.hitRate },
    tasks: { size: tasksStats.size, hitRate: tasksStats.hitRate },
    notebooks: { size: notebooksStats.size, hitRate: notebooksStats.hitRate },
    budgets: { size: budgetsStats.size, hitRate: budgetsStats.hitRate },
    total: { size: totalSize, avgHitRate },
  };
}

// =====================================================
// 自动预热触发器
// =====================================================

/**
 * 在用户登录后自动触发预热
 * 应该在 auth callback 或登录成功后调用
 */
export async function autoWarmupOnLogin(userId: string): Promise<void> {
  // 延迟 500ms 执行，避免影响登录流程
  setTimeout(async () => {
    try {
      await warmupCache(userId);
    } catch (error) {
      console.error('[Cache Warmup] 自动预热失败:', error);
    }
  }, 500);
}

/**
 * 定期刷新缓存（用于长时间运行的会话）
 * 每 4 分钟刷新一次，保持缓存新鲜
 */
export function startPeriodicWarmup(userId: string): NodeJS.Timeout {
  console.log(`[Cache Warmup] 启动定期预热 (每 4 分钟)`);

  return setInterval(async () => {
    try {
      await warmupCache(userId);
    } catch (error) {
      console.error('[Cache Warmup] 定期预热失败:', error);
    }
  }, 4 * 60 * 1000); // 4 分钟
}

/**
 * 停止定期预热
 */
export function stopPeriodicWarmup(intervalId: NodeJS.Timeout): void {
  clearInterval(intervalId);
  console.log(`[Cache Warmup] 停止定期预热`);
}
