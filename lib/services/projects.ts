import { supabase } from '@/lib/supabase/client'
import { calculateBudgetSummary } from '@/lib/utils/budget'
import { prepareOwnerLookup, buildOwnerProfile } from '@/lib/utils/project-owner'
import type { ProjectKeyResult, ProjectRiskEntry } from '@/types'
import type { Json } from '@/lib/supabase/database.types'

function parseJsonArray<T>(value: unknown, fallback: T[] = []): T[] {
  if (Array.isArray(value)) {
    return value as T[]
  }

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? (parsed as T[]) : fallback
    } catch (error) {
      console.warn('Failed to parse JSON array field:', error)
      return fallback
    }
  }

  return fallback
}

/**
 * 解析预算值，统一处理字符串/数字/undefined 类型
 * @param value - 预算值（可能是字符串、数字或 undefined）
 * @returns 解析后的数字或 null
 * @throws 不抛出异常，解析失败返回 null 并记录警告
 */
function parseBudgetValue(value: unknown): number | null {
  // 处理 undefined 或空字符串
  if (value === undefined || value === '') {
    return null
  }

  // 转换为数字
  const parsed = parseFloat(String(value))

  // 验证是否为有效数字
  if (isNaN(parsed)) {
    console.warn(`[parseBudgetValue] 无效的预算值: ${value}`)
    return null
  }

  // 验证是否为非负数
  if (parsed < 0) {
    console.warn(`[parseBudgetValue] 负数预算值: ${parsed}`)
    return null
  }

  return parsed
}

/**
 * 处理项目文档：筛选出有 document_type 的笔记，用于项目卡片展示
 * @param notebooks - 项目关联的笔记列表
 * @returns 格式化的项目文档数组
 */
function parseProjectDocuments(notebooks: any[]) {
  if (!notebooks || notebooks.length === 0) return []

  return notebooks
    .filter((nb: any) => nb.document_type) // 只保留已标记文档类型的笔记
    .map((nb: any) => ({
      id: nb.id,
      title: nb.title,
      document_type: nb.document_type,
      url: `/notebooks?notebookId=${nb.id}`, // 构建跳转URL
    }))
}

// 获取所有项目组
export async function getProjectGroups() {

  const { data, error } = await (supabase
    .from('project_groups') as any)
    .select('*')
    .order('display_order')

  if (error) {
    console.error('获取项目组失败:', error.message)
    return []
  }

  return data || []
}

// 获取所有项目
export async function getProjects(options?: { filterByCreatedBy?: boolean }): Promise<any[]> {
  // 获取当前用户（如果需要过滤）
  let currentUserId: string | undefined;
  if (options?.filterByCreatedBy) {
    const { data: { user } } = await supabase.auth.getUser();
    currentUserId = user?.id;
  }

  let query = supabase
    .from('projects')
    .select(`
      *,
      project_groups!inner(
        id,
        name,
        description
      ),
      tasks(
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
    `)
    .eq('is_archived', false);  // 默认不显示已归档的项目

  // 如果需要按创建者过滤
  if (currentUserId) {
    query = query.eq('created_by', currentUserId);
  }

  const { data, error } = await query.order('created_at', { ascending: false });

  if (error) {
    console.error('获取项目失败:', error)
    return []
  }

  const projectsData = data || [];

  // 解析 owner 字段，准备查询 users 表
  const { metaMap, uuidOwners, nameOwners } = prepareOwnerLookup(projectsData);
  const usersMap = new Map<string, { id: string; name?: string | null; email?: string | null; avatar?: string | null }>();

  const registerUser = (user: any) => {
    const summary = {
      id: user.id,
      name: user.name ?? null,
      email: user.email ?? null,
      avatar: user.avatar ?? null,
    };

    usersMap.set(user.id, summary);
    if (summary.name) usersMap.set(summary.name, summary);
    if (summary.email) usersMap.set(summary.email, summary);
  };

  if (uuidOwners.length > 0) {
    const { data: uuidUsers, error: uuidError } = await supabase
      .from("users")
      .select("id, name, email, avatar")
      .in("id", uuidOwners);

    if (uuidError) {
      console.error("[getProjects] 获取负责人信息失败（按 UUID）:", uuidError);
    } else if (uuidUsers) {
      uuidUsers.forEach(registerUser);
    }
  }

  if (nameOwners.length > 0) {
    const { data: nameUsers, error: nameError } = await supabase
      .from("users")
      .select("id, name, email, avatar")
      .in("name", nameOwners);

    if (nameError) {
      console.error("[getProjects] 获取负责人信息失败（按姓名）:", nameError);
    } else if (nameUsers) {
      nameUsers.forEach(registerUser);
    }
  }

  // 计算项目进度和预算信息
  const projectsWithProgress = projectsData.map((project: any) => {
    const tasks = project.tasks || []
    const totalTasks = tasks.length
    const completedTasks = tasks.filter((t: any) => t.status === 'done').length
    // 正确的进度计算：排除规划中(planning)的任务
    const activeTasks = tasks.filter((t: any) => t.status !== 'planning').length
    const progress = activeTasks > 0 ? Math.round((completedTasks / activeTasks) * 100) : 0

    // 获取预算信息
    const budget = project.project_budgets?.[0]
    // ✅ 修复：保留 null 值，不要默认为 0，这样可以区分"未设置"和"设置为0"
    const totalBudget = budget?.total_budget ?? null
    const projectActualCost = budget?.actual_cost ?? null

    // 计算预算汇总信息（calculateBudgetSummary 需要 number，所以传入时转换 null 为 0）
    const budgetSummary = calculateBudgetSummary(totalBudget ?? 0, tasks);
    const okrKeyResults = parseJsonArray<ProjectKeyResult>(project.okr_key_results);
    const riskRegister = parseJsonArray<ProjectRiskEntry>(project.risk_register);
    const ownerMeta = metaMap.get(project.id);
    const ownerLookupKey = ownerMeta?.id ?? ownerMeta?.name ?? (typeof project.owner === "string" ? project.owner : undefined);
    const ownerUser = ownerLookupKey ? usersMap.get(ownerLookupKey) : null;
    const ownerProfile = buildOwnerProfile(ownerMeta, ownerUser, project.owner);

    return {
      ...project,
      owner: project.owner,
      owner_profile: ownerProfile,
      task_count: totalTasks,
      active_task_count: activeTasks,  // 添加活动任务数
      completed_tasks: completedTasks,
      progress,
      group_name: project.project_groups?.name || '',
      budget: totalBudget,
      total_budget: totalBudget,
      actual_cost: projectActualCost,
      // ✅ 关键：保留完整的 budget_detail 对象（用于编辑对话框回显）
      budget_detail: budget || null,
      // 预算汇总信息
      allocated_budget: budgetSummary.allocatedBudget,
      unallocated_budget: budgetSummary.unallocatedBudget,
      tasks_estimated_cost: budgetSummary.tasksEstimatedCost,
      tasks_actual_cost: budgetSummary.tasksActualCost,
      budget_utilization: budgetSummary.budgetUtilization,
      cost_performance: budgetSummary.costPerformance,
      okr_objective: project.okr_objective || null,
      okr_key_results: okrKeyResults,
      risk_register: riskRegister,
      // 项目文档（用于卡片展示）
      project_documents: parseProjectDocuments(project.notebooks || []),
    }
  })

  console.log("✅ [getProjects] Final data sample:", projectsWithProgress.slice(0, 1).map(p => ({
    name: p.name,
    owner: p.owner,
    ownerProfile: p.owner_profile,
  })));

  return projectsWithProgress
}

// 创建项目
export async function createProject(project: {
  name: string
  description?: string
  group_id: string
  status: string
  priority: string
  start_date?: string
  end_date?: string
  owner?: string
  budget?: string
  actual_cost?: string
  okr_objective?: string | null
  okr_key_results?: ProjectKeyResult[]
  risk_register?: ProjectRiskEntry[]
}): Promise<any> {

  try {
    // 获取当前用户
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      throw new Error('用户未登录')
    }

    // 创建项目
    const { data: projectData, error: projectError } = await (supabase
      .from('projects') as any)
      .insert({
        name: project.name,
        description: project.description,
        project_group_id: project.group_id,  // 修正字段名
        status: project.status,
        priority: project.priority,
        start_date: project.start_date || null,
        estimated_end_date: project.end_date || null,  // 修正字段名为estimated_end_date
        owner: project.owner || null,
        okr_objective: project.okr_objective || null,
        okr_key_results:
          project.okr_key_results && project.okr_key_results.length > 0
            ? (project.okr_key_results as unknown as Json)
            : ([] as unknown as Json),
        risk_register:
          project.risk_register && project.risk_register.length > 0
            ? (project.risk_register as unknown as Json)
            : ([] as unknown as Json),
        user_id: user.id,
        created_by: user.id,
      })
      .select()
      .single()

    if (projectError) {
      console.error('创建项目失败:', projectError.message)
      throw projectError
    }

    // 如果有预算信息，创建项目预算记录
    const budgetValue = parseBudgetValue(project.budget)
    const actualCostValue = parseBudgetValue(project.actual_cost)

    // 验证：如果用户输入了值但解析失败，抛出错误
    if (project.budget && project.budget !== '' && budgetValue === null) {
      throw new Error('项目预算格式无效，请输入有效的非负数')
    }
    if (project.actual_cost && project.actual_cost !== '' && actualCostValue === null) {
      throw new Error('实际成本格式无效，请输入有效的非负数')
    }

    if (budgetValue !== null || actualCostValue !== null) {
      const budgetData: any = {
        project_id: projectData.id,
        currency: 'CNY'
      }

      if (budgetValue !== null) {
        budgetData.total_budget = budgetValue
      }

      if (actualCostValue !== null) {
        budgetData.actual_cost = actualCostValue
      }

      const { error: budgetError } = await (supabase
        .from('project_budgets') as any)
        .insert(budgetData)

      if (budgetError) {
        console.error('创建项目预算失败:', {
          message: budgetError.message,
          code: budgetError.code,
          details: budgetError.details,
          hint: budgetError.hint,
          budgetData
        })
        // 预算创建失败不影响项目创建，只记录错误
      }
    }

    return projectData
  } catch (err) {
    console.error('创建项目失败:', err)
    throw err
  }
}

// 更新项目
export async function updateProject(id: string, updates: unknown) {
  // 类型守卫
  if (!updates || typeof updates !== 'object') {
    throw new Error('Invalid updates object');
  }

  const updatesObj = updates as Record<string, any>;

  // 转换字段名以匹配数据库
  const dbUpdates: any = {}
  if (updatesObj.name !== undefined) dbUpdates.name = updatesObj.name
  if (updatesObj.description !== undefined) dbUpdates.description = updatesObj.description
  if (updatesObj.group_id !== undefined) dbUpdates.project_group_id = updatesObj.group_id
  if (updatesObj.status !== undefined) dbUpdates.status = updatesObj.status
  if (updatesObj.priority !== undefined) dbUpdates.priority = updatesObj.priority
  if (updatesObj.start_date !== undefined) dbUpdates.start_date = updatesObj.start_date
  if (updatesObj.end_date !== undefined) dbUpdates.estimated_end_date = updatesObj.end_date
  if (updatesObj.owner !== undefined) dbUpdates.owner = updatesObj.owner
  if (updatesObj.okr_objective !== undefined) dbUpdates.okr_objective = updatesObj.okr_objective
  if (updatesObj.okr_key_results !== undefined) {
    const okrs = Array.isArray(updatesObj.okr_key_results)
      ? updatesObj.okr_key_results
      : parseJsonArray<ProjectKeyResult>(updatesObj.okr_key_results);
    dbUpdates.okr_key_results = okrs ? (okrs as unknown as Json) : ([] as unknown as Json);
  }
  if (updatesObj.risk_register !== undefined) {
    const risks = Array.isArray(updatesObj.risk_register)
      ? updatesObj.risk_register
      : parseJsonArray<ProjectRiskEntry>(updatesObj.risk_register);
    dbUpdates.risk_register = risks ? (risks as unknown as Json) : ([] as unknown as Json);
  }

  const { data, error } = await (supabase
    .from('projects') as any)
    .update(dbUpdates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('更新项目失败:', error)
    throw error
  }

  // 如果有预算或实际成本更新，处理项目预算
  if (updatesObj.budget !== undefined || updatesObj.actual_cost !== undefined) {
    const budgetValue = parseBudgetValue(updatesObj.budget)
    const actualCostValue = parseBudgetValue(updatesObj.actual_cost)

    // 验证：如果用户输入了值但解析失败，抛出错误
    if (updatesObj.budget && updatesObj.budget !== '' && budgetValue === null) {
      throw new Error('项目预算格式无效，请输入有效的非负数')
    }
    if (updatesObj.actual_cost && updatesObj.actual_cost !== '' && actualCostValue === null) {
      throw new Error('实际成本格式无效，请输入有效的非负数')
    }

    if (budgetValue !== null || actualCostValue !== null) {
      // 检查是否已存在预算记录
      const { data: existingBudget, error: checkError } = await (supabase
        .from('project_budgets') as any)
        .select('id')
        .eq('project_id', id)
        .single()

      if (checkError && checkError.code !== 'PGRST116') {
        console.error('检查预算记录失败:', checkError)
      }

      if (existingBudget) {
        // 更新现有预算记录
        const updateData: any = {}
        if (updatesObj.budget !== undefined) {
          updateData.total_budget = budgetValue
        }
        if (updatesObj.actual_cost !== undefined) {
          updateData.actual_cost = actualCostValue
        }

        const { error: updateBudgetError } = await (supabase
          .from('project_budgets') as any)
          .update(updateData)
          .eq('project_id', id)

        if (updateBudgetError) {
          console.error('更新项目预算失败:', updateBudgetError)
        }
      } else {
        // 创建新的预算记录
        const insertData: any = {
          project_id: id,
          currency: 'CNY'
        }
        // ✅ 修复：允许插入 0 值，只要不是 null
        if (budgetValue !== null) {
          insertData.total_budget = budgetValue
        }
        if (actualCostValue !== null) {
          insertData.actual_cost = actualCostValue
        }

        const { error: createBudgetError } = await (supabase
          .from('project_budgets') as any)
          .insert(insertData)

        if (createBudgetError) {
          console.error('创建项目预算失败:', {
            message: createBudgetError.message,
            code: createBudgetError.code,
            details: createBudgetError.details,
            hint: createBudgetError.hint,
            insertData
          })
        }
      }
    } else if (updatesObj.budget === "" && updatesObj.actual_cost === "") {
      // 删除预算记录（如果预算和实际成本都为空）
      const { error: deleteBudgetError } = await (supabase
        .from('project_budgets') as any)
        .delete()
        .eq('project_id', id)

      if (deleteBudgetError) {
        console.error('删除项目预算失败:', deleteBudgetError)
      }
    }
  }

  return {
    ...data,
    okr_objective: data?.okr_objective ?? null,
    okr_key_results: parseJsonArray<ProjectKeyResult>(data?.okr_key_results),
    risk_register: parseJsonArray<ProjectRiskEntry>(data?.risk_register),
  }
}

// 删除项目
export async function deleteProject(id: string) {

  const { error } = await (supabase
    .from('projects') as any)
    .delete()
    .eq('id', id)

  if (error) {
    console.error('删除项目失败:', error)
    throw error
  }

  return true
}

/**
 * 获取单个项目详情
 *
 * @param id - 项目ID
 * @returns {Promise<Project | null>} 项目详情数据，包含任务、子任务和预算信息
 *
 * @description
 * - 包含完整的项目信息、关联任务、子任务和预算数据
 * - **归档项目处理策略**: 允许访问已归档的项目（is_archived=true）
 *   - 设计理由: 保持URL的永久有效性，避免旧链接失效
 *   - 前端应根据is_archived字段显示归档提示横幅
 *   - 看板页面应禁用已归档项目的编辑功能
 *
 * @example
 * ```typescript
 * const project = await getProject('project-id');
 * if (project?.is_archived) {
 *   // 显示归档提示，限制编辑操作
 *   showArchivedWarning();
 * }
 * ```
 */
export async function getProject(id: string) {

  const { data, error } = await (supabase
    .from('projects') as any)
    .select(`
      *,
      project_groups!inner(
        id,
        name,
        description
      ),
      tasks(
        *,
        subtasks(
          *
        )
      ),
      project_budgets(
        *
      )
    `)
    .eq('id', id)
    .single()

  if (error) {
    console.error('获取项目详情失败:', error)
    return null
  }

  // 添加预算信息到项目对象
  // 注意: 返回的数据包含is_archived字段，前端应据此显示归档状态
  const budget = data.project_budgets?.[0]
  const okrKeyResults = parseJsonArray<ProjectKeyResult>(data.okr_key_results)
  const riskRegister = parseJsonArray<ProjectRiskEntry>(data.risk_register)

  return {
    ...data,
    budget: budget?.total_budget || null,
    total_budget: budget?.total_budget || null,
    actual_cost: budget?.actual_cost || null,
    okr_objective: data.okr_objective || null,
    okr_key_results: okrKeyResults,
    risk_register: riskRegister,
  }
}
/**
 * 切换项目的重点状态
 *
 * @param projectId - 项目 ID
 * @param isFeatured - 是否设置为重点项目
 * @throws {Error} 当超出10个重点项目限制时抛出错误
 * @returns {Promise<Project>} 更新后的项目数据
 *
 * @example
 * ```typescript
 * try {
 *   await toggleFeaturedProject('project-id', true);
 *   toast.success('已标记为重点项目');
 * } catch (error) {
 *   if (error.message.includes('最多只能标记10个')) {
 *     toast.error('最多只能标记10个重点项目，请先取消其他重点项目');
 *   }
 * }
 * ```
 */
export async function toggleFeaturedProject(projectId: string, isFeatured: boolean) {
  // 如果要设置为重点项目，先检查数量限制
  if (isFeatured) {
    const { data: featuredProjects, error: countError } = await (supabase
      .from('projects') as any)
      .select('id')
      .eq('is_featured', true)

    if (countError) {
      console.error('查询重点项目数量失败:', countError)
      throw countError
    }

    // 检查是否已达到10个上限（排除当前项目）
    const currentFeaturedCount = featuredProjects?.filter((p: any) => p.id !== projectId).length || 0
    if (currentFeaturedCount >= 10) {
      throw new Error('最多只能标记10个重点项目，请先取消其他重点项目')
    }
  }

  // 更新项目的 is_featured 状态
  const { data, error } = await (supabase
    .from('projects') as any)
    .update({ is_featured: isFeatured })
    .eq('id', projectId)
    .select()
    .single()

  if (error) {
    console.error('更新重点项目状态失败:', error)
    throw error
  }

  return {
    ...data,
    okr_objective: data?.okr_objective ?? null,
    okr_key_results: parseJsonArray<ProjectKeyResult>(data?.okr_key_results),
    risk_register: parseJsonArray<ProjectRiskEntry>(data?.risk_register),
  }
}

/**
 * 切换项目在Category迷你卡片中的固定状态
 *
 * @param projectId - 项目 ID
 * @param isPinned - 是否固定在迷你卡片中
 * @param groupId - 项目所属的组ID（用于检查限制）
 * @throws {Error} 当超出4个固定项目限制时抛出错误
 * @returns {Promise<Project>} 更新后的项目数据
 *
 * @description
 * - 每个项目组最多可以固定4个项目到迷你卡片
 * - 这与 is_featured（工作台重点项目）是独立的功能
 * - 数据库层有触发器确保限制，这里提前检查提供更好的用户体验
 *
 * @example
 * ```typescript
 * try {
 *   await toggleCategoryPinned('project-id', true, 'group-id');
 *   toast.success('已固定到迷你卡片');
 * } catch (error) {
 *   if (error.message.includes('最多只能固定4个')) {
 *     toast.error('此项目组最多只能固定4个项目，请先取消其他固定项目');
 *   }
 * }
 * ```
 */
export async function toggleCategoryPinned(
  projectId: string,
  isPinned: boolean,
  groupId: string
) {
  // 如果要固定项目，先检查该项目组的固定项目数量限制
  if (isPinned) {
    const { data: pinnedProjects, error: countError } = await (supabase
      .from('projects') as any)
      .select('id')
      .eq('project_group_id', groupId)
      .eq('is_category_pinned', true)
      .eq('is_archived', false)

    if (countError) {
      console.error('查询固定项目数量失败:', countError)
      throw countError
    }

    // 检查是否已达到4个上限（排除当前项目）
    const currentPinnedCount = pinnedProjects?.filter((p: any) => p.id !== projectId).length || 0
    if (currentPinnedCount >= 4) {
      throw new Error('每个项目组最多只能固定4个项目到迷你卡片，请先取消其他固定项目')
    }
  }

  // 更新项目的 is_category_pinned 状态
  const { data, error } = await (supabase
    .from('projects') as any)
    .update({ is_category_pinned: isPinned })
    .eq('id', projectId)
    .select()
    .single()

  if (error) {
    console.error('更新Category固定状态失败:', error)
    throw error
  }

  return {
    ...data,
    okr_objective: data?.okr_objective ?? null,
    okr_key_results: parseJsonArray<ProjectKeyResult>(data?.okr_key_results),
    risk_register: parseJsonArray<ProjectRiskEntry>(data?.risk_register),
  }
}

/**
 * 获取所有重点项目（最多3个）
 *
 * @returns {Promise<Project[]>} 重点项目列表，按更新时间倒序排列
 *
 * @description
 * - 自动计算任务进度和预算信息
 * - 最多返回3个项目
 * - 包含关联的项目组、任务和预算信息
 * - 返回的项目包含以下增强字段：
 *   - task_count: 总任务数
 *   - completed_tasks: 已完成任务数
 *   - progress: 项目进度百分比
 *   - group_name: 所属项目组名称
 *   - budget: 项目预算
 *   - allocated_budget: 已分配预算
 *
 * @example
 * ```typescript
 * const featuredProjects = await getFeaturedProjects();
 * console.log(`当前有 ${featuredProjects.length} 个重点项目`);
 * featuredProjects.forEach(project => {
 *   console.log(`${project.name}: ${project.progress}%`);
 * });
 * ```
 */
export async function getFeaturedProjects() {
  const { data, error } = await (supabase
    .from('projects') as any)
    .select(`
      *,
      project_groups!inner(
        id,
        name,
        description
      ),
      tasks(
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
    `)
    .eq('is_featured', true)
    .eq('is_archived', false)  // 不显示已归档的项目
    .order('updated_at', { ascending: false })
    .limit(3)

  if (error) {
    console.error('获取重点项目失败:', error)
    return []
  }

  const projectsData = data || [];
  const { metaMap, uuidOwners, nameOwners } = prepareOwnerLookup(projectsData);
  const usersMap = new Map<string, { id: string; name?: string | null; email?: string | null; avatar?: string | null }>();

  const registerUser = (user: any) => {
    const summary = {
      id: user.id,
      name: user.name ?? null,
      email: user.email ?? null,
      avatar: user.avatar ?? null,
    };
    usersMap.set(user.id, summary);
    if (summary.name) usersMap.set(summary.name, summary);
    if (summary.email) usersMap.set(summary.email, summary);
  };

  if (uuidOwners.length > 0) {
    const { data: uuidUsers, error: uuidError } = await supabase
      .from("users")
      .select("id, name, email, avatar")
      .in("id", uuidOwners);

    if (uuidError) {
      console.error("[getFeaturedProjects] 获取负责人信息失败（按 UUID）:", uuidError);
    } else if (uuidUsers) {
      uuidUsers.forEach(registerUser);
    }
  }

  if (nameOwners.length > 0) {
    const { data: nameUsers, error: nameError } = await supabase
      .from("users")
      .select("id, name, email, avatar")
      .in("name", nameOwners);

    if (nameError) {
      console.error("[getFeaturedProjects] 获取负责人信息失败（按姓名）:", nameError);
    } else if (nameUsers) {
      nameUsers.forEach(registerUser);
    }
  }

  // 计算项目进度和预算信息
  const projectsWithProgress = projectsData.map((project: any) => {
    const tasks = project.tasks || []
    const totalTasks = tasks.length
    const completedTasks = tasks.filter((t: any) => t.status === 'done').length
    // 正确的进度计算：排除规划中(planning)的任务
    const activeTasks = tasks.filter((t: any) => t.status !== 'planning').length
    const progress = activeTasks > 0 ? Math.round((completedTasks / activeTasks) * 100) : 0

    // 获取预算信息
    const budget = project.project_budgets?.[0]
    // ✅ 修复：保留 null 值，不要默认为 0，这样可以区分"未设置"和"设置为0"
    const totalBudget = budget?.total_budget ?? null
    const projectActualCost = budget?.actual_cost ?? null

    // 计算预算汇总信息（calculateBudgetSummary 需要 number，所以传入时转换 null 为 0）
    const budgetSummary = calculateBudgetSummary(totalBudget ?? 0, tasks);
    const okrKeyResults = parseJsonArray<ProjectKeyResult>(project.okr_key_results);
    const riskRegister = parseJsonArray<ProjectRiskEntry>(project.risk_register);
    const ownerMeta = metaMap.get(project.id);
    const ownerLookupKey = ownerMeta?.id ?? ownerMeta?.name ?? (typeof project.owner === "string" ? project.owner : undefined);
    const ownerUser = ownerLookupKey ? usersMap.get(ownerLookupKey) : null;
    const ownerProfile = buildOwnerProfile(ownerMeta, ownerUser, project.owner);

    return {
      ...project,
      owner: project.owner,
      owner_profile: ownerProfile,
      task_count: totalTasks,
      active_task_count: activeTasks,  // 添加活动任务数
      completed_tasks: completedTasks,
      progress,
      group_name: project.project_groups?.name || '',
      budget: totalBudget,
      total_budget: totalBudget,
      actual_cost: projectActualCost,
      // ✅ 关键：保留完整的 budget_detail 对象（用于编辑对话框回显）
      budget_detail: budget || null,
      // 预算汇总信息
      allocated_budget: budgetSummary.allocatedBudget,
      unallocated_budget: budgetSummary.unallocatedBudget,
      tasks_estimated_cost: budgetSummary.tasksEstimatedCost,
      tasks_actual_cost: budgetSummary.tasksActualCost,
      budget_utilization: budgetSummary.budgetUtilization,
      cost_performance: budgetSummary.costPerformance,
      okr_objective: project.okr_objective || null,
      okr_key_results: okrKeyResults,
      risk_register: riskRegister,
      // 项目文档（用于卡片展示）
      project_documents: parseProjectDocuments(project.notebooks || []),
    }
  })

  return projectsWithProgress
}

/**
 * 归档/取消归档项目
 *
 * @param projectId - 项目ID
 * @param isArchived - 是否归档
 * @returns {Promise<Project>} 更新后的项目数据
 *
 * @description
 * - 归档的项目不会在常规视图（仪表盘、看板、项目列表）中显示
 * - 归档是软删除的替代方案，数据仍然保留
 * - 可以随时取消归档恢复项目
 *
 * @example
 * ```typescript
 * // 归档项目
 * await toggleArchiveProject('project-id', true);
 * toast.success('项目已归档');
 *
 * // 取消归档
 * await toggleArchiveProject('project-id', false);
 * toast.success('项目已恢复');
 * ```
 */
export async function toggleArchiveProject(projectId: string, isArchived: boolean) {
  const { data, error } = await (supabase
    .from('projects') as any)
    .update({ is_archived: isArchived })
    .eq('id', projectId)
    .select()
    .single()

  if (error) {
    console.error('归档项目失败:', error)
    throw error
  }

  return {
    ...data,
    okr_objective: data?.okr_objective ?? null,
    okr_key_results: parseJsonArray<ProjectKeyResult>(data?.okr_key_results),
    risk_register: parseJsonArray<ProjectRiskEntry>(data?.risk_register),
  }
}

/**
 * 获取所有已归档的项目
 *
 * @returns {Promise<Project[]>} 已归档的项目列表，按更新时间倒序排列
 *
 * @description
 * - 只返回已归档的项目 (is_archived = true)
 * - 包含完整的项目信息、任务和预算数据
 * - 自动计算任务进度和预算信息
 *
 * @example
 * ```typescript
 * const archivedProjects = await getArchivedProjects();
 * console.log(`共有 ${archivedProjects.length} 个已归档项目`);
 * ```
 */
export async function getArchivedProjects(options?: { filterByCreatedBy?: boolean }) {
  // 获取当前用户（如果需要过滤）
  let currentUserId: string | undefined;
  if (options?.filterByCreatedBy) {
    const { data: { user } } = await supabase.auth.getUser();
    currentUserId = user?.id;
  }

  let query = supabase
    .from('projects')
    .select(`
      *,
      project_groups!inner(
        id,
        name,
        description
      ),
      tasks(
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
      )
    `)
    .eq('is_archived', true);  // 只查询已归档的项目

  // 如果需要按创建者过滤
  if (currentUserId) {
    query = query.eq('created_by', currentUserId);
  }

  const { data, error } = await query.order('updated_at', { ascending: false });  // 按最近归档时间排序

  if (error) {
    console.error('获取已归档项目失败:', error)
    return []
  }

  const projectsData = data || [];
  const { metaMap, uuidOwners, nameOwners } = prepareOwnerLookup(projectsData);
  const usersMap = new Map<string, { id: string; name?: string | null; email?: string | null; avatar?: string | null }>();

  const registerUser = (user: any) => {
    const summary = {
      id: user.id,
      name: user.name ?? null,
      email: user.email ?? null,
      avatar: user.avatar ?? null,
    };
    usersMap.set(user.id, summary);
    if (summary.name) usersMap.set(summary.name, summary);
    if (summary.email) usersMap.set(summary.email, summary);
  };

  if (uuidOwners.length > 0) {
    const { data: uuidUsers, error: uuidError } = await supabase
      .from("users")
      .select("id, name, email, avatar")
      .in("id", uuidOwners);

    if (uuidError) {
      console.error("[getArchivedProjects] 获取负责人信息失败（按 UUID）:", uuidError);
    } else if (uuidUsers) {
      uuidUsers.forEach(registerUser);
    }
  }

  if (nameOwners.length > 0) {
    const { data: nameUsers, error: nameError } = await supabase
      .from("users")
      .select("id, name, email, avatar")
      .in("name", nameOwners);

    if (nameError) {
      console.error("[getArchivedProjects] 获取负责人信息失败（按姓名）:", nameError);
    } else if (nameUsers) {
      nameUsers.forEach(registerUser);
    }
  }

  // 计算项目进度和预算信息
  const projectsWithProgress = projectsData.map((project: any) => {
    const tasks = project.tasks || []
    const totalTasks = tasks.length
    const completedTasks = tasks.filter((t: any) => t.status === 'done').length
    // 正确的进度计算：排除规划中(planning)的任务
    const activeTasks = tasks.filter((t: any) => t.status !== 'planning').length
    const progress = activeTasks > 0 ? Math.round((completedTasks / activeTasks) * 100) : 0

    // 获取预算信息
    const budget = project.project_budgets?.[0]
    // ✅ 修复：保留 null 值，不要默认为 0，这样可以区分"未设置"和"设置为0"
    const totalBudget = budget?.total_budget ?? null
    const projectActualCost = budget?.actual_cost ?? null

    // 计算预算汇总信息（calculateBudgetSummary 需要 number，所以传入时转换 null 为 0）
    const budgetSummary = calculateBudgetSummary(totalBudget ?? 0, tasks);
    const okrKeyResults = parseJsonArray<ProjectKeyResult>(project.okr_key_results);
    const riskRegister = parseJsonArray<ProjectRiskEntry>(project.risk_register);
    const ownerMeta = metaMap.get(project.id);
    const ownerLookupKey = ownerMeta?.id ?? ownerMeta?.name ?? (typeof project.owner === "string" ? project.owner : undefined);
    const ownerUser = ownerLookupKey ? usersMap.get(ownerLookupKey) : null;
    const ownerProfile = buildOwnerProfile(ownerMeta, ownerUser, project.owner);

    return {
      ...project,
      owner: project.owner,
      owner_profile: ownerProfile,
      task_count: totalTasks,
      active_task_count: activeTasks,  // 添加活动任务数
      completed_tasks: completedTasks,
      progress,
      group_name: project.project_groups?.name || '',
      budget: totalBudget,
      total_budget: totalBudget,
      actual_cost: projectActualCost,
      // ✅ 关键：保留完整的 budget_detail 对象（用于编辑对话框回显）
      budget_detail: budget || null,
      // 预算汇总信息
      allocated_budget: budgetSummary.allocatedBudget,
      unallocated_budget: budgetSummary.unallocatedBudget,
      tasks_estimated_cost: budgetSummary.tasksEstimatedCost,
      tasks_actual_cost: budgetSummary.tasksActualCost,
      budget_utilization: budgetSummary.budgetUtilization,
      cost_performance: budgetSummary.costPerformance,
      okr_objective: project.okr_objective || null,
      okr_key_results: okrKeyResults,
      risk_register: riskRegister,
    }
  })

  return projectsWithProgress
}
