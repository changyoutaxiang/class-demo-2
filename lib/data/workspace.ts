/**
 * 工作台数据获取函数
 *
 * 职责：
 * - 为工作台页面提供数据查询函数
 * - 处理数据转换和计算
 * - 服务器端执行，支持 Server Components
 */

import { createServerSupabaseClient } from '@/lib/supabase/server';
import { differenceInDays, parseISO } from 'date-fns';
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
 * 默认行为:
 * - 开发环境(NODE_ENV=development): 启用
 * - 生产环境(NODE_ENV=production): 禁用
 *
 * 环境变量控制(优先级最高):
 * - ENABLE_RUNTIME_VALIDATION=true: 强制启用(包括生产环境)
 * - ENABLE_RUNTIME_VALIDATION=false: 强制禁用(包括开发环境)
 *
 * 使用场景:
 * - 开发环境快速发现数据问题
 * - 生产环境排查异常时临时启用
 * - 性能测试时强制禁用
 */
const ENABLE_RUNTIME_VALIDATION =
  process.env.ENABLE_RUNTIME_VALIDATION === 'true' ||
  (process.env.ENABLE_RUNTIME_VALIDATION !== 'false' &&
    process.env.NODE_ENV !== 'production');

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

    // Step 1: 查询项目数据（包含 owner VARCHAR 字段）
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
        owner,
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

    // Step 2: 批量获取用户信息
    const usersMap = new Map<string, { id: string; name: string; avatar: string | null }>();

    if (projects && projects.length > 0) {
      // 收集所有非空的 owner ID
      const ownerIds = projects
        .map((p: any) => p.owner)
        .filter((id): id is string => Boolean(id));

      if (ownerIds.length > 0) {
        // 支持两种 owner 格式：UUID 或姓名
        // 需要分别查询，因为 UUID 字段无法直接与姓名字符串比较

        // 判断哪些是 UUID 格式 (8-4-4-4-12 格式)
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        const uuidOwners = ownerIds.filter((id: any) => uuidRegex.test(id));
        const nameOwners = ownerIds.filter((id: any) => !uuidRegex.test(id));

        let allUsers: any[] = [];

        // 查询通过 UUID
        if (uuidOwners.length > 0) {
          const { data: uuidUsers, error: uuidError } = await supabase
            .from('users')
            .select('id, name, avatar')
            .in('id', uuidOwners);

          if (uuidError) {
            logError(uuidError, 'getFeaturedProjects:users:uuid', {
              context: 'Failed to fetch users by UUID',
              uuidOwners,
            });
          } else if (uuidUsers) {
            allUsers = [...allUsers, ...uuidUsers];
          }
        }

        // 查询通过姓名
        if (nameOwners.length > 0) {
          const { data: nameUsers, error: nameError } = await supabase
            .from('users')
            .select('id, name, avatar')
            .in('name', nameOwners);

          if (nameError) {
            logError(nameError, 'getFeaturedProjects:users:name', {
              context: 'Failed to fetch users by name',
              nameOwners,
            });
          } else if (nameUsers) {
            allUsers = [...allUsers, ...nameUsers];
          }
        }

        // 创建用户 Map 以便快速查找 (O(1))
        // 同时支持通过 id 和 name 查找，因为 owner 字段可能存储任一格式
        if (allUsers.length > 0) {
          allUsers.forEach((u: any) => {
            const userData = {
              id: u.id,
              name: u.name,
              avatar: u.avatar || null,
            };
            usersMap.set(u.id, userData); // 通过 UUID 查找
            usersMap.set(u.name, userData); // 通过姓名查找
          });
        }
      }
    }

    // Step 3: 计算每个项目的任务统计和真实进度，合并用户信息
    const result = (projects || []).map((project: any) => {
      const tasks = project.tasks || [];
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter((t: any) => t.status === 'done').length;
      const inProgressTasks = tasks.filter((t: any) => t.status === 'in_progress').length;

      // 正确的进度计算：排除规划中(planning)和搁置中(pending)的任务
      // 完全照搬项目管理页面的计算逻辑（/lib/services/projects.ts:58-59）
      const activeTasks = tasks.filter((t: any) => t.status !== 'planning' && t.status !== 'pending').length;
      const progress = activeTasks > 0 ? Math.round((completedTasks / activeTasks) * 100) : 0;

      // 从 Map 中获取用户信息（支持通过 UUID 或姓名查找）
      const owner = project.owner ? usersMap.get(project.owner) || null : null;

      // ✅ 处理 project_group - Supabase !inner 查询返回单个对象，但类型推断为数组
      const projectGroup = Array.isArray(project.project_group)
        ? project.project_group[0]
        : project.project_group;

      return {
        id: project.id,
        name: project.name,
        description: project.description,
        status: project.status,
        priority: project.priority,
        progress,
        startDate: project.start_date,
        endDate: project.end_date,
        updatedAt: project.updated_at,
        projectGroup: {
          id: projectGroup?.id || '',
          name: projectGroup?.name || '',
          color: '#3B82F6', // 默认蓝色,因为project_groups表没有color字段
        },
        taskStats: {
          total: totalTasks,
          completed: completedTasks,
          inProgress: inProgressTasks,
          active: activeTasks,  // 添加活动任务数（排除planning和pending）
        },
        owner,
      };
    });

    // 运行时类型验证（可配置）
    if (ENABLE_RUNTIME_VALIDATION) {
      const validation = z.array(FeaturedProjectSchema).safeParse(result);
      if (!validation.success) {
        const validationError = new Error('重点项目数据验证失败');
        logError(validationError, 'getFeaturedProjects:validation', {
          errors: validation.error.issues,  // ✅ Zod 错误使用 issues 而不是 errors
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
          errors: validation.error.issues,  // ✅ Zod 错误使用 issues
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

    const result = (documents || []).map((doc: any) => {
      // ✅ 处理 project - Supabase 查询可能返回数组
      const projectRaw = doc.project;
      const project = Array.isArray(projectRaw) ? projectRaw[0] : projectRaw;

      return {
        id: doc.id,
        title: doc.title,
        description: '', // notebooks表没有description字段
        category: doc.type || 'meeting', // notebooks表使用type字段而不是category
        updatedAt: doc.updated_at,
        project: project
          ? {
              id: project.id,
              name: project.name,
              color: '#3B82F6', // 默认蓝色,因为projects表没有color字段
            }
          : null,
      };
    });

    // 运行时类型验证（可配置）
    if (ENABLE_RUNTIME_VALIDATION) {
      const validation = z.array(FeaturedDocumentSchema).safeParse(result);
      if (!validation.success) {
        const validationError = new Error('重点文档数据验证失败');
        logError(validationError, 'getFeaturedDocuments:validation', {
          errors: validation.error.issues,  // ✅ Zod 错误使用 issues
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
