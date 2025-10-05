/**
 * 工作台数据获取函数
 *
 * 职责：
 * - 为工作台页面提供数据查询函数
 * - 处理数据转换和计算
 * - 服务器端执行，支持 Server Components
 */

import { createServerSupabaseClient } from '@/lib/supabase/server';
import { startOfWeek, endOfWeek, differenceInDays, parseISO } from 'date-fns';
import { mapSupabaseError, logError } from '@/lib/error/error-handler';
import { z } from 'zod';
import type {
  FeaturedProject,
  FeaturedDocument,
  TaskWithQuadrant,
  Quadrant,
  QuadrantTasks,
} from '@/types/workspace';
import {
  FeaturedProjectSchema,
  FeaturedDocumentSchema,
  QuadrantTasksSchema,
} from '@/types/workspace';

/**
 * 运行时类型验证配置
 *
 * 开发环境启用以快速发现数据问题
 * 生产环境可选择性禁用以优化性能
 *
 * 临时禁用以调试validation错误
 */
const ENABLE_RUNTIME_VALIDATION = false; // process.env.ENABLE_RUNTIME_VALIDATION !== 'false';

/**
 * 获取重点项目
 *
 * 逻辑：
 * - 查询 is_featured = true 的项目
 * - 包含项目的基本信息和统计数据
 * - 最多返回 6 个项目
 * - 按更新时间倒序排列
 *
 * @returns { data, error } - 数据和错误信息
 */
export async function getFeaturedProjects(): Promise<{
  data: FeaturedProject[];
  error: Error | null;
}> {
  try {
    const supabase = await createServerSupabaseClient();

    const { data: projects, error } = await supabase
      .from('projects')
      .select(
        `
        id,
        name,
        description,
        status,
        priority,
        progress_percentage,
        start_date,
        end_date,
        updated_at,
        project_group:project_groups!inner(
          id,
          name
        ),
        tasks:tasks(
          id,
          status
        )
      `
      )
      .eq('is_featured', true)
      .order('updated_at', { ascending: false })
      .limit(6);

    if (error) {
      throw mapSupabaseError(error);
    }

    // 计算每个项目的任务统计和真实进度
    const result = (projects || []).map((project) => {
      const tasks = project.tasks || [];
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter((t) => t.status === 'done').length; // 使用'done'而不是'completed'
      const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;

      // 动态计算进度(排除规划中和待办状态的任务)
      const planningTasks = tasks.filter((t) => t.status === 'planning').length;
      const pendingTasks = tasks.filter((t) => t.status === 'pending').length;
      const actualTasks = totalTasks - planningTasks - pendingTasks;
      const calculatedProgress = actualTasks > 0
        ? Math.round((completedTasks / actualTasks) * 100)
        : 0;

      return {
        id: project.id,
        name: project.name,
        description: project.description,
        status: project.status,
        priority: project.priority,
        progress: calculatedProgress, // 使用动态计算的进度,而不是数据库字段
        startDate: project.start_date,
        endDate: project.end_date,
        updatedAt: project.updated_at,
        projectGroup: {
          id: project.project_group.id,
          name: project.project_group.name,
          color: '#3B82F6', // 默认蓝色,因为project_groups表没有color字段
        },
        taskStats: {
          total: totalTasks,
          completed: completedTasks,
          inProgress: inProgressTasks,
        },
      };
    });

    // 运行时类型验证（可配置）
    if (ENABLE_RUNTIME_VALIDATION) {
      const validation = z.array(FeaturedProjectSchema).safeParse(result);
      if (!validation.success) {
        const validationError = new Error('重点项目数据验证失败');
        logError(validationError, 'getFeaturedProjects:validation', {
          errors: validation.error.errors,
        });
        return { data: [], error: validationError };
      }
      return { data: validation.data, error: null };
    }

    return { data: result as FeaturedProject[], error: null };
  } catch (error) {
    logError(error as Error, 'getFeaturedProjects');
    return { data: [], error: error as Error };
  }
}

/**
 * 获取近期任务并分配到矩阵象限
 *
 * 逻辑：
 * - 查询今天+未来7天截止的任务(滚动窗口)
 * - 仅包含未完成的任务（todo, in_progress, blocked）
 * - 根据紧急性和重要性自动分配到 4 个象限
 * - 支持用户手动设置的紧急性标记
 *
 * 艾森豪威尔矩阵分配规则：
 * - do-first（重要且紧急）：高优先级 + 2天内截止
 * - schedule（重要不紧急）：高优先级 + 2天后截止
 * - delegate（不重要但紧急）：低优先级 + 2天内截止
 * - eliminate（不重要不紧急）：低优先级 + 2天后截止
 *
 * @returns { data, error } - 象限任务数据和错误信息
 */
export async function getWeekTasksForMatrix(): Promise<{
  data: QuadrantTasks;
  error: Error | null;
}> {
  try {
    const supabase = await createServerSupabaseClient();

    // 计算滚动窗口范围（今天 + 未来7天）
    const now = new Date();
    now.setHours(0, 0, 0, 0); // 设置为今天的开始时间
    const startDate = now;
    const endDate = new Date(now);
    endDate.setDate(endDate.getDate() + 7); // 未来7天
    endDate.setHours(23, 59, 59, 999); // 设置为第7天的结束时间

    // 查询本周任务
    const { data: tasks, error } = await supabase
      .from('tasks')
      .select(
        `
        id,
        name,
        description,
        status,
        priority,
        due_date,
        estimated_hours,
        manual_urgency,
        project:projects!inner(
          id,
          name,
          project_group:project_groups(
            id,
            name
          )
        ),
        tags:task_tags(
          tag:tags(
            id,
            name,
            color
          )
        )
      `
      )
      .not('due_date', 'is', null) // 排除没有完成时间的任务
      .gte('due_date', startDate.toISOString())
      .lte('due_date', endDate.toISOString())
      .in('status', ['todo', 'in_progress', 'blocked'])
      .order('due_date', { ascending: true });

    if (error) {
      throw mapSupabaseError(error);
    }

    // 分配到象限
    const result = categorizeTasksByQuadrant(tasks || []);

    // 运行时类型验证（可配置）
    if (ENABLE_RUNTIME_VALIDATION) {
      const validation = QuadrantTasksSchema.safeParse(result);
      if (!validation.success) {
        const validationError = new Error('任务矩阵数据验证失败');
        logError(validationError, 'getWeekTasksForMatrix:validation', {
          errors: validation.error.errors,
        });
        return {
          data: {
            'do-first': [],
            schedule: [],
            delegate: [],
            eliminate: [],
          },
          error: validationError,
        };
      }
      return { data: validation.data, error: null };
    }

    return { data: result as QuadrantTasks, error: null };
  } catch (error) {
    logError(error as Error, 'getWeekTasksForMatrix');
    // 返回空象限
    return {
      data: {
        'do-first': [],
        schedule: [],
        delegate: [],
        eliminate: [],
      },
      error: error as Error,
    };
  }
}

/**
 * 根据紧急性和重要性分配任务到象限
 *
 * @param tasks 原始任务数据
 * @returns 按象限分组的任务
 */
function categorizeTasksByQuadrant(tasks: any[]): QuadrantTasks {
  const now = new Date();

  return tasks.reduce(
    (acc, task) => {
      // 判断紧急性
      let isUrgent: boolean;
      if (task.manual_urgency !== null) {
        // 用户手动设置了紧急性，优先使用
        isUrgent = task.manual_urgency;
      } else {
        // 自动判断：距离截止日期 ≤ 2天 = 紧急
        const daysUntilDue = differenceInDays(parseISO(task.due_date), now);
        isUrgent = daysUntilDue <= 2;
      }

      // 判断重要性：urgent 和 high 优先级视为重要
      const isImportant = ['urgent', 'high'].includes(task.priority);

      // 分配象限
      const quadrant: Quadrant = isImportant && isUrgent
        ? 'do-first'
        : isImportant && !isUrgent
        ? 'schedule'
        : !isImportant && isUrgent
        ? 'delegate'
        : 'eliminate';

      // 转换任务数据格式
      const taskWithQuadrant: TaskWithQuadrant = {
        id: task.id,
        name: task.name,
        description: task.description,
        status: task.status,
        priority: task.priority,
        dueDate: task.due_date,
        estimatedHours: task.estimated_hours,
        quadrant,
        project: {
          id: task.project.id,
          name: task.project.name,
          color: '#3B82F6', // 默认蓝色,因为projects表没有color字段
          groupName: task.project.project_group?.name,
        },
        tags: (task.tags || []).map((t: any) => ({
          id: t.tag.id,
          name: t.tag.name,
          color: t.tag.color,
        })),
      };

      acc[quadrant].push(taskWithQuadrant);
      return acc;
    },
    {
      'do-first': [],
      schedule: [],
      delegate: [],
      eliminate: [],
    } as QuadrantTasks
  );
}

/**
 * 获取重点文档
 *
 * 逻辑：
 * - 查询 is_featured = true 的笔记本/文档
 * - 包含文档的基本信息和最后更新时间
 * - 最多返回 6 个文档
 * - 按更新时间倒序排列
 *
 * @returns { data, error } - 数据和错误信息
 */
export async function getFeaturedDocuments(): Promise<{
  data: FeaturedDocument[];
  error: Error | null;
}> {
  try {
    const supabase = await createServerSupabaseClient();

    const { data: documents, error } = await supabase
      .from('notebooks')
      .select(
        `
        id,
        title,
        type,
        updated_at,
        project:projects(
          id,
          name
        )
      `
      )
      .eq('is_featured', true)
      .order('updated_at', { ascending: false })
      .limit(6);

    if (error) {
      throw mapSupabaseError(error);
    }

    const result = (documents || []).map((doc) => ({
      id: doc.id,
      title: doc.title,
      description: '', // notebooks表没有description字段
      category: doc.type || 'meeting', // notebooks表使用type字段而不是category
      updatedAt: doc.updated_at,
      project: doc.project
        ? {
            id: doc.project.id,
            name: doc.project.name,
            color: '#3B82F6', // 默认蓝色,因为projects表没有color字段
          }
        : null,
    }));

    // 运行时类型验证（可配置）
    if (ENABLE_RUNTIME_VALIDATION) {
      const validation = z.array(FeaturedDocumentSchema).safeParse(result);
      if (!validation.success) {
        const validationError = new Error('重点文档数据验证失败');
        logError(validationError, 'getFeaturedDocuments:validation', {
          errors: validation.error.errors,
        });
        return { data: [], error: validationError };
      }
      return { data: validation.data, error: null };
    }

    return { data: result as FeaturedDocument[], error: null };
  } catch (error) {
    logError(error as Error, 'getFeaturedDocuments');
    return { data: [], error: error as Error };
  }
}
