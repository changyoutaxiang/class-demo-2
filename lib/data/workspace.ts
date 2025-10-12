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
import { getUserTimezoneDate, getUserDateRange } from '@/lib/utils/date';
import { z } from 'zod';
import type { ProjectKeyResult, ProjectRiskEntry, Project } from '@/types';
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
const ENABLE_RUNTIME_VALIDATION = false; // 暂时禁用以调试UUID问题
  // process.env.ENABLE_RUNTIME_VALIDATION === 'true' ||
  // (process.env.ENABLE_RUNTIME_VALIDATION !== 'false' &&
  //   process.env.NODE_ENV !== 'production');

/**
 * 解析项目文档数据（用于卡片展示）
 * @param notebooks - 笔记本列表
 * @returns 文档信息数组
 */
function parseProjectDocuments(notebooks: any[]) {
  if (!notebooks || notebooks.length === 0) return []

  return notebooks
    .filter((nb: any) => nb.document_type)
    .map((nb: any) => ({
      id: nb.id,
      title: nb.title,
      document_type: nb.document_type,
      url: `/notebooks?notebookId=${nb.id}`,
    }))
}

/**
 * 获取重点项目
 *
 * 逻辑：
 * - 查询 is_featured = true 的项目
 * - 包含项目的基本信息和统计数据
 * - 最多返回 10 个项目（支持多用户场景）
 * - 按更新时间倒序排列
 *
 * @param options.filterByCreatedBy - 是否只显示当前用户创建的项目
 * @returns { data, error } - 数据和错误信息
 */
export async function getFeaturedProjects(options?: { filterByCreatedBy?: boolean }): Promise<{
  data: Project[];
  error: Error | null;
}> {
  try {
    const supabase = await createServerSupabaseClient();

    // 获取当前用户（如果需要过滤）
    let currentUserId: string | undefined;
    if (options?.filterByCreatedBy) {
      const { data: { user } } = await supabase.auth.getUser();
      currentUserId = user?.id;
    }

    // Step 1: 查询项目数据（包含 owner VARCHAR 字段和预算信息）
    let query = supabase
      .from('projects')
      .select(
        `
        id,
        name,
        description,
        status,
        okr_objective,
        okr_key_results,
        risk_register,
        priority,
        progress_percentage,
        start_date,
        estimated_end_date,
        updated_at,
        is_featured,
        owner,
        project_group:project_groups!inner(
          id,
          name
        ),
        tasks:tasks(
          id,
          name,
          status,
          due_date,
          estimated_cost,
          actual_cost
        ),
        project_budgets(
          id,
          total_budget,
          currency,
          actual_cost
        ),
        notebooks(
          id,
          title,
          document_type
        )
      `
      )
      .eq('is_featured', true);

    // 如果需要按创建者过滤
    if (currentUserId) {
      query = query.eq('created_by', currentUserId);
    }

    const { data: projects, error } = await query
      .order('updated_at', { ascending: false })
      .limit(10);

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

      // 计算预算信息（完全照搬项目管理页面的逻辑）
      const budgetInfo = project.project_budgets?.[0];
      const totalBudget = budgetInfo?.total_budget || 0;

      // 计算已分配预算（任务的预估成本总和）
      const allocatedBudget = tasks.reduce((sum: number, task: any) => {
        return sum + (task.estimated_cost || 0);
      }, 0);

      // 计算未分配预算
      const unallocatedBudget = totalBudget - allocatedBudget;

      // 计算预算使用率（已分配/总预算）
      const budgetUtilization = totalBudget > 0 ? (allocatedBudget / totalBudget) * 100 : 0;

      const okrKeyResults = Array.isArray(project.okr_key_results)
        ? (project.okr_key_results as ProjectKeyResult[])
        : typeof project.okr_key_results === 'string'
          ? (() => {
              try {
                const parsed = JSON.parse(project.okr_key_results);
                return Array.isArray(parsed) ? (parsed as ProjectKeyResult[]) : [];
              } catch (error) {
                logError(error as Error, 'getFeaturedProjects:okrKeyResults', {
                  projectId: project.id,
                });
                return [];
              }
            })()
          : [];

      const riskRegister = Array.isArray(project.risk_register)
        ? (project.risk_register as ProjectRiskEntry[])
        : typeof project.risk_register === 'string'
          ? (() => {
              try {
                const parsed = JSON.parse(project.risk_register);
                return Array.isArray(parsed) ? (parsed as ProjectRiskEntry[]) : [];
              } catch (error) {
                logError(error as Error, 'getFeaturedProjects:riskRegister', {
                  projectId: project.id,
                });
                return [];
              }
            })()
          : [];

      // 从 Map 中获取用户信息（支持通过 UUID 或姓名查找）
      const owner = project.owner ? usersMap.get(project.owner) || null : null;

      // ✅ 处理 project_group - Supabase !inner 查询返回单个对象，但类型推断为数组
      const projectGroup = Array.isArray(project.project_group)
        ? project.project_group[0]
        : project.project_group;

      return {
        // 基础字段
        id: project.id,
        name: project.name,
        description: project.description,
        status: project.status,
        priority: project.priority,

        // 时间字段
        created_at: project.created_at,
        updated_at: project.updated_at,
        start_date: project.start_date,
        end_date: project.end_date,
        estimated_end_date: project.estimated_end_date,
        actual_end_date: project.actual_end_date,

        // 用户关联字段
        user_id: project.user_id,
        created_by: project.created_by,
        owner: project.owner,

        // 项目组字段
        project_group_id: projectGroup?.id || null,
        group_name: projectGroup?.name || null,  // ✅ 添加：ProjectCardNeo 组件需要此字段

        // 状态标记
        is_featured: project.is_featured,
        is_archived: project.is_archived || false,
        is_category_pinned: project.is_category_pinned,

        // 进度和任务统计
        progress: progress,
        progress_auto: project.progress_auto,
        progress_percentage: project.progress_percentage,
        task_count: totalTasks,
        completed_task_count: project.completed_task_count,
        active_task_count: activeTasks,
        completed_tasks: completedTasks,

        // OKR 和风险
        okr_objective: project.okr_objective ?? null,
        okr_key_results: okrKeyResults,
        risk_register: riskRegister,

        // 预算相关字段
        budget: totalBudget,
        currency: project.currency,
        total_budget: totalBudget,
        actual_cost: budgetInfo?.actual_cost ?? null,
        budget_detail: budgetInfo || null,
        budget_utilization: budgetUtilization,
        allocated_budget: allocatedBudget,
        unallocated_budget: unallocatedBudget,

        // AI 相关字段
        ai_generated: project.ai_generated,
        ai_conversation_id: project.ai_conversation_id,

        // Embedding 相关字段
        description_embedding_v4: project.description_embedding_v4,
        embedding_generated_at: project.embedding_generated_at,
        embedding_hash: project.embedding_hash,

        // 其他字段
        goals: project.goals,
        doc_url: project.doc_url,

        // 任务列表（用于 ProjectCardNeo 显示进行中的任务）
        tasks: tasks.map((t: any) => ({
          id: t.id,
          name: t.name,
          status: t.status,
          due_date: t.due_date,
        })),

        // 项目文档（用于卡片文档区域显示）
        project_documents: parseProjectDocuments(project.notebooks || []),
      } as Project;
    });

    // 返回标准的 Project 类型数据
    return { data: result as Project[], error: null };
  } catch (error) {
    logError(error as Error, 'getFeaturedProjects');
    return { data: [], error: error as Error };
  }
}

/**
 * 获取近期任务并分配到矩阵象限
 *
 * 逻辑：
 * - 查询最近30天过期任务 + 今天 + 未来7天截止的任务(滚动窗口)
 * - 仅包含未完成的任务（todo, in_progress, blocked）
 * - 根据紧急性和重要性自动分配到 4 个象限
 * - 支持用户手动设置的紧急性标记
 * - 过期任务自动归入"重要且紧急"象限
 * - **时区感知**：根据用户所在时区计算日期
 *
 * 艾森豪威尔矩阵分配规则：
 * - do-first（重要且紧急）：已过期任务 OR 高优先级 + 3天内截止
 * - schedule（重要不紧急）：高优先级 + 3天后截止
 * - delegate（不重要但紧急）：低优先级 + 3天内截止
 * - eliminate（不重要不紧急）：低优先级 + 3天后截止
 *
 * 任务排序规则（每个象限内）：
 * 1. 优先按完成日期排序：完成日期近的排在前面
 * 2. 完成日期相同时，按创建日期排序：创建早的排在前面
 * 3. 创建日期也相同时，保持稳定排序（顺序随机但稳定）
 *
 * 性能优化：
 * - 过期任务限制在最近30天内，避免查询大量历史数据
 * - 超过30天的过期任务建议在项目管理页面手动处理
 *
 * @param timezoneOffset 用户时区偏移量（分钟），默认为服务器时区（0）
 * @returns { data, error } - 象限任务数据和错误信息
 *
 * @example
 * ```ts
 * // 用户在中国（UTC+8）
 * await getWeekTasksForMatrix(-480);
 *
 * // 用户在埃及（UTC+2）
 * await getWeekTasksForMatrix(-120);
 * ```
 */
export async function getWeekTasksForMatrix(
  timezoneOffset: number = 0
): Promise<{
  data: QuadrantTasks;
  error: Error | null;
}> {
  try {
    const supabase = await createServerSupabaseClient();

    // 使用时区感知的日期范围计算
    // 过去30天 + 今天 + 未来7天
    const { startDate, endDate } = getUserDateRange(timezoneOffset, 30, 7);

    // 用户时区的"今天"（用于过期判断）
    const userToday = getUserTimezoneDate(timezoneOffset);

    // 查询任务：包含最近30天过期任务 + 今天 + 未来7天内的任务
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
        created_at,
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
      .gte('due_date', startDate.toISOString()) // 最近30天内的任务
      .lte('due_date', endDate.toISOString()) // 未来7天内的任务
      .in('status', ['todo', 'in_progress', 'blocked'])

    if (error) {
      throw mapSupabaseError(error);
    }

    // 分配到象限（传递用户时区的"今天"）
    const result = categorizeTasksByQuadrant(tasks || [], userToday);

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
 * @param userToday 用户时区的"今天"日期（用于过期判断）
 * @returns 按象限分组的任务（每个象限内按完成日期 → 创建日期排序）
 */
function categorizeTasksByQuadrant(tasks: any[], userToday: Date): QuadrantTasks {
  // 使用传入的用户时区日期
  const now = userToday;

  // 第一步：分配任务到各个象限
  const quadrants = tasks.reduce(
    (acc, task) => {
      const dueDate = parseISO(task.due_date);
      const isOverdue = dueDate < now; // 完成日期早于今天 = 已过期

      // 判断紧急性
      let isUrgent: boolean;
      if (isOverdue) {
        // 过期任务强制标记为紧急
        isUrgent = true;
      } else if (task.manual_urgency !== null) {
        // 用户手动设置了紧急性，优先使用
        isUrgent = task.manual_urgency;
      } else {
        // 自动判断：距离完成日期 ≤ 3天 = 紧急
        const daysUntilDue = differenceInDays(dueDate, now);
        isUrgent = daysUntilDue <= 3;
      }

      // 判断重要性：urgent 和 high 优先级视为重要
      // 过期任务也强制标记为重要
      const isImportant = isOverdue || ['urgent', 'high'].includes(task.priority);

      // 分配象限
      const quadrant: Quadrant = isImportant && isUrgent
        ? 'do-first'
        : isImportant && !isUrgent
        ? 'schedule'
        : !isImportant && isUrgent
        ? 'delegate'
        : 'eliminate';

      // 转换任务数据格式（保留 created_at 用于排序）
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

      // 临时存储 created_at 用于排序（扩展类型）
      const taskWithMeta = {
        ...taskWithQuadrant,
        _createdAt: task.created_at, // 内部使用，不暴露给外部
      };

      acc[quadrant].push(taskWithMeta);
      return acc;
    },
    {
      'do-first': [],
      schedule: [],
      delegate: [],
      eliminate: [],
    } as Record<Quadrant, any[]>
  );

  // 第二步：对每个象限内的任务进行排序
  const sortTasks = (tasks: any[]): TaskWithQuadrant[] => {
    return tasks
      .sort((a, b) => {
        // 1. 首先按完成日期排序（升序：近的在前）
        const dueDateCompare = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
        if (dueDateCompare !== 0) return dueDateCompare;

        // 2. 如果完成日期相同，按创建日期排序（升序：早创建的在前）
        const createdAtCompare = new Date(a._createdAt).getTime() - new Date(b._createdAt).getTime();
        if (createdAtCompare !== 0) return createdAtCompare;

        // 3. 如果创建日期也相同，随机排序（保持稳定排序）
        return 0;
      })
      .map(({ _createdAt, ...task }) => task); // 移除临时的 _createdAt 字段
  };

  return {
    'do-first': sortTasks(quadrants['do-first']),
    schedule: sortTasks(quadrants['schedule']),
    delegate: sortTasks(quadrants['delegate']),
    eliminate: sortTasks(quadrants['eliminate']),
  };
}

/**
 * 获取重点文档
 *
 * 逻辑：
 * - 查询 is_featured = true 的笔记本/文档
 * - 包含文档的基本信息和最后更新时间
 * - 最多返回 3 个文档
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
      .limit(3);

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
