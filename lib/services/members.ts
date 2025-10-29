import { logger } from '@/lib/utils/logger';
/**
 * 项目成员服务层
 * 封装所有项目成员相关的业务逻辑和数据库操作
 */

import { createClient } from '@/lib/supabase/server'
import type {
  ProjectMember,
  ProjectMemberInsert,
  ProjectMemberUpdate,
  ProjectMemberWithUser,
  ProjectMemberRole,
  MemberWorkload
} from '@/types/personnel'
import { getUsersByIds } from './users'

// ============================================================================
// 错误码定义
// ============================================================================

export const MemberErrorCodes = {
  // 通用错误
  UNKNOWN_ERROR: 'MEMBER_UNKNOWN_ERROR',
  UNAUTHORIZED: 'MEMBER_UNAUTHORIZED',
  FORBIDDEN: 'MEMBER_FORBIDDEN',

  // 数据验证错误
  INVALID_ROLE: 'MEMBER_INVALID_ROLE',
  INVALID_HOURS: 'MEMBER_INVALID_HOURS',

  // 业务逻辑错误
  MEMBER_NOT_FOUND: 'MEMBER_NOT_FOUND',
  MEMBER_ALREADY_EXISTS: 'MEMBER_ALREADY_EXISTS',
  PROJECT_NOT_FOUND: 'MEMBER_PROJECT_NOT_FOUND',
  USER_NOT_FOUND: 'MEMBER_USER_NOT_FOUND',
  CANNOT_REMOVE_OWNER: 'MEMBER_CANNOT_REMOVE_OWNER',
  CANNOT_CHANGE_OWNER_ROLE: 'MEMBER_CANNOT_CHANGE_OWNER_ROLE',
  NOT_PROJECT_ADMIN: 'MEMBER_NOT_PROJECT_ADMIN',

  // 数据库错误
  DATABASE_ERROR: 'MEMBER_DATABASE_ERROR',
  RLS_VIOLATION: 'MEMBER_RLS_VIOLATION'
} as const

export type MemberErrorCode = typeof MemberErrorCodes[keyof typeof MemberErrorCodes]

// ============================================================================
// 服务响应类型
// ============================================================================

export interface ServiceResponse<T> {
  data: T | null
  error: {
    code: MemberErrorCode
    message: string
    details?: unknown
  } | null
}

// ============================================================================
// 项目成员查询服务
// ============================================================================

/**
 * 获取项目的所有成员
 */
export async function getProjectMembers(
  projectId: string
): Promise<ServiceResponse<ProjectMemberWithUser[]>> {
  try {
    const supabase = await createClient()

    // 验证用户权限
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      logger.info('[getProjectMembers] Unauthorized: No user session')
      return {
        data: null,
        error: {
          code: MemberErrorCodes.UNAUTHORIZED,
          message: '请先登录',
          details: null
        }
      }
    }

    logger.info('[getProjectMembers] User:', user.id, 'Project:', projectId)

    // 先查询所有成员(优化:减少1次数据库查询)
    const { data: members, error } = await supabase
      .from('project_members')
      .select('*')
      .eq('project_id', projectId)
      .order('role', { ascending: true }) // owner > admin > member > viewer
      .order('joined_at', { ascending: true })

    if (error) {
      logger.error('[getProjectMembers] Database error:', error)
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '查询项目成员失败',
          details: error
        }
      }
    }

    logger.info('[getProjectMembers] Found members:', members?.length || 0)

    // ✅ 扩展权限检查：允许项目创建者和负责人查看成员
    // 即使他们不在 project_members 表中
    // 查询项目信息
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('created_by, owner_id')
      .eq('id', projectId)
      .single()

    if (projectError) {
      logger.error('[getProjectMembers] Failed to fetch project:', projectError)
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '查询项目信息失败',
          details: projectError
        }
      }
    }

    // 检查当前用户是否有权限查看成员列表
    const isProjectMember = members?.some(m => m.user_id === user.id) ?? false
    const isProjectCreator = project?.created_by === user.id
    const isProjectOwner = project?.owner_id === user.id

    const hasPermission = isProjectMember || isProjectCreator || isProjectOwner

    logger.info('[getProjectMembers] Permission check:', {
      isProjectMember,
      isProjectCreator,
      isProjectOwner,
      hasPermission,
    })

    if (!hasPermission) {
      logger.info('[getProjectMembers] Forbidden: User has no permission')
      return {
        data: null,
        error: {
          code: MemberErrorCodes.FORBIDDEN,
          message: '您没有权限查看该项目的成员列表',
          details: { projectId }
        }
      }
    }

    // 如果没有成员，返回空数组
    if (!members || members.length === 0) {
      logger.info('[getProjectMembers] No members found, returning empty array')
      return { data: [], error: null }
    }

    // 批量获取用户信息
    const userIds = members.map(m => m.user_id)
    const usersResponse = await getUsersByIds(userIds)

    if (usersResponse.error) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '获取成员用户信息失败',
          details: usersResponse.error
        }
      }
    }

    const users = usersResponse.data || []
    const userMap = new Map(users.map(u => [u.id, u]))

    // 合并成员和用户信息
    const membersWithUser: ProjectMemberWithUser[] = members
      .map(member => {
        const user = userMap.get(member.user_id)
        if (!user) return null
        return { ...member, user }
      })
      .filter((m): m is ProjectMemberWithUser => m !== null)

    return { data: membersWithUser, error: null }
  } catch (err) {
    logger.error('[getProjectMembers] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: MemberErrorCodes.UNKNOWN_ERROR,
        message: '查询项目成员时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 获取用户参与的所有项目成员关系
 */
export async function getUserProjectMemberships(
  userId: string
): Promise<ServiceResponse<ProjectMember[]>> {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('project_members')
      .select('*')
      .eq('user_id', userId)
      .order('joined_at', { ascending: false })

    if (error) {
      logger.error('[getUserProjectMemberships] Database error:', error)
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '查询用户项目成员关系失败',
          details: error
        }
      }
    }

    return { data: data || [], error: null }
  } catch (err) {
    logger.error('[getUserProjectMemberships] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: MemberErrorCodes.UNKNOWN_ERROR,
        message: '查询用户项目成员关系时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 检查用户是否是项目成员
 */
export async function isProjectMember(
  projectId: string,
  userId: string
): Promise<ServiceResponse<boolean>> {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('project_members')
      .select('id')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        return { data: false, error: null }
      }

      logger.error('[isProjectMember] Database error:', error)
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '检查成员关系失败',
          details: error
        }
      }
    }

    return { data: !!data, error: null }
  } catch (err) {
    logger.error('[isProjectMember] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: MemberErrorCodes.UNKNOWN_ERROR,
        message: '检查成员关系时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 获取用户在项目中的角色
 */
export async function getUserRoleInProject(
  projectId: string,
  userId: string
): Promise<ServiceResponse<ProjectMemberRole | null>> {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        return { data: null, error: null }
      }

      logger.error('[getUserRoleInProject] Database error:', error)
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '查询用户角色失败',
          details: error
        }
      }
    }

    return { data: data.role as ProjectMemberRole, error: null }
  } catch (err) {
    logger.error('[getUserRoleInProject] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: MemberErrorCodes.UNKNOWN_ERROR,
        message: '查询用户角色时发生未知错误',
        details: err
      }
    }
  }
}

// ============================================================================
// 项目成员管理服务
// ============================================================================

/**
 * 添加项目成员
 */
export async function addProjectMember(
  memberData: ProjectMemberInsert
): Promise<ServiceResponse<ProjectMember>> {
  try {
    const supabase = await createClient()

    // 获取当前用户
    const { data: { user: currentUser } } = await supabase.auth.getUser()
    if (!currentUser) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.UNAUTHORIZED,
          message: '未授权操作',
          details: null
        }
      }
    }

    // ✅ 扩展权限检查：允许项目创建者和负责人添加成员
    // 查询项目信息
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('created_by, owner_id')
      .eq('id', memberData.project_id)
      .single()

    if (projectError) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '查询项目信息失败',
          details: projectError
        }
      }
    }

    // 检查当前用户权限：成员角色 或 创建者 或 负责人
    const currentUserRole = await getUserRoleInProject(
      memberData.project_id,
      currentUser.id
    )

    const isProjectAdmin = currentUserRole.data && ['owner', 'admin'].includes(currentUserRole.data)
    const isProjectCreator = project?.created_by === currentUser.id
    const isProjectOwner = project?.owner_id === currentUser.id

    const hasPermission = isProjectAdmin || isProjectCreator || isProjectOwner

    if (!hasPermission) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.NOT_PROJECT_ADMIN,
          message: '只有项目管理员可以添加成员',
          details: null
        }
      }
    }

    // 检查是否已是成员
    const isMember = await isProjectMember(memberData.project_id, memberData.user_id)
    if (isMember.data) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.MEMBER_ALREADY_EXISTS,
          message: '该用户已是项目成员',
          details: { userId: memberData.user_id }
        }
      }
    }

    // 如果要添加的是 owner，确保项目没有其他 owner
    if (memberData.role === 'owner') {
      const { data: existingOwners, error: ownersError } = await supabase
        .from('project_members')
        .select('id')
        .eq('project_id', memberData.project_id)
        .eq('role', 'owner')

      if (ownersError) {
        return {
          data: null,
          error: {
            code: MemberErrorCodes.DATABASE_ERROR,
            message: '检查项目负责人失败',
            details: ownersError
          }
        }
      }

      if (existingOwners && existingOwners.length > 0) {
        return {
          data: null,
          error: {
            code: MemberErrorCodes.CANNOT_CHANGE_OWNER_ROLE,
            message: '项目已有负责人，请先将现有负责人降级',
            details: null
          }
        }
      }
    }

    // 验证数据
    const validationError = validateMemberData(memberData)
    if (validationError) {
      return { data: null, error: validationError }
    }

    const { data, error } = await supabase
      .from('project_members')
      .insert(memberData)
      .select()
      .single()

    if (error) {
      logger.error('[addProjectMember] Database error:', error)
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '添加项目成员失败',
          details: error
        }
      }
    }

    return { data, error: null }
  } catch (err) {
    logger.error('[addProjectMember] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: MemberErrorCodes.UNKNOWN_ERROR,
        message: '添加项目成员时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 更新项目成员信息
 */
export async function updateProjectMember(
  memberId: string,
  updates: ProjectMemberUpdate
): Promise<ServiceResponse<ProjectMember>> {
  try {
    const supabase = await createClient()

    // 获取当前用户
    const { data: { user: currentUser } } = await supabase.auth.getUser()
    if (!currentUser) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.UNAUTHORIZED,
          message: '未授权操作',
          details: null
        }
      }
    }

    // 获取要更新的成员信息
    const { data: existingMember, error: fetchError } = await supabase
      .from('project_members')
      .select('*')
      .eq('id', memberId)
      .single()

    if (fetchError || !existingMember) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.MEMBER_NOT_FOUND,
          message: '成员不存在',
          details: { memberId }
        }
      }
    }

    // ✅ 扩展权限检查：允许项目创建者和负责人更新成员
    // 查询项目信息
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('created_by, owner_id')
      .eq('id', existingMember.project_id)
      .single()

    if (projectError) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '查询项目信息失败',
          details: projectError
        }
      }
    }

    // 检查当前用户权限：成员角色 或 创建者 或 负责人
    const currentUserRole = await getUserRoleInProject(
      existingMember.project_id,
      currentUser.id
    )

    const isProjectAdmin = currentUserRole.data && ['owner', 'admin'].includes(currentUserRole.data)
    const isProjectCreator = project?.created_by === currentUser.id
    const isProjectOwner = project?.owner_id === currentUser.id

    const hasPermission = isProjectAdmin || isProjectCreator || isProjectOwner

    if (!hasPermission) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.NOT_PROJECT_ADMIN,
          message: '只有项目管理员可以更新成员信息',
          details: null
        }
      }
    }

    // ✅ 移除业务逻辑层的 owner 降级检查
    // 原因：
    // 1. 数据库触发器 check_single_project_owner 已经保证了每个项目有且仅有一个 owner
    // 2. 业务逻辑层的重复检查会阻止顺序批量更新（先降级旧owner → 再提升新owner）
    // 3. 让数据库触发器统一管理约束，简化业务逻辑
    //
    // 注意：如果负责人变更操作不符合约束（如降级唯一owner后没有提升新owner），
    // 数据库触发器会在后续操作或事务提交时抛出错误

    // 注释掉原有的检查逻辑：
    // if (existingMember.role === 'owner' && updates.role && updates.role !== 'owner') {
    //   const { data: owners, error: ownersError } = await supabase
    //     .from('project_members')
    //     .select('id')
    //     .eq('project_id', existingMember.project_id)
    //     .eq('role', 'owner')
    //     .neq('id', memberId)
    //
    //   if (ownersError) {
    //     return {
    //       data: null,
    //       error: {
    //         code: MemberErrorCodes.DATABASE_ERROR,
    //         message: '检查项目负责人失败',
    //         details: ownersError
    //       }
    //     }
    //   }
    //
    //   if (!owners || owners.length === 0) {
    //     return {
    //       data: null,
    //       error: {
    //         code: MemberErrorCodes.CANNOT_CHANGE_OWNER_ROLE,
    //         message: '不能修改唯一的项目负责人角色，请先指定新的负责人',
    //         details: null
    //       }
    //     }
    //   }
    // }

    // ✅ 允许提升成员为 owner（即使项目已有 owner）
    // 原因：
    // 1. 前端使用顺序批量更新：先降级旧owner → 再提升新owner
    // 2. 数据库触发器会在事务层面保证最终一致性
    // 3. 移除业务逻辑层的多 owner 检查，避免阻止正常的负责人变更流程

    // 验证数据
    const validationError = validateMemberData(updates)
    if (validationError) {
      return { data: null, error: validationError }
    }

    // ✅ 先执行更新，再单独查询（避免 RLS 策略导致的 select 失败）
    const { error: updateError } = await supabase
      .from('project_members')
      .update(updates)
      .eq('id', memberId)

    if (updateError) {
      logger.error('[updateProjectMember] Database error:', updateError)
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '更新项目成员失败',
          details: updateError
        }
      }
    }

    // 更新成功后，单独查询更新后的数据
    const { data, error: selectError } = await supabase
      .from('project_members')
      .select('*')
      .eq('id', memberId)
      .single()

    if (selectError) {
      // 更新成功但查询失败（可能是 RLS 问题），返回一个占位对象
      logger.warn('[updateProjectMember] Select after update failed:', selectError)
      return {
        data: {
          id: memberId,
          ...updates
        } as ProjectMember,
        error: null
      }
    }

    return { data, error: null }
  } catch (err) {
    logger.error('[updateProjectMember] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: MemberErrorCodes.UNKNOWN_ERROR,
        message: '更新项目成员时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 移除项目成员
 */
export async function removeProjectMember(
  memberId: string
): Promise<ServiceResponse<void>> {
  try {
    const supabase = await createClient()

    // 获取当前用户
    const { data: { user: currentUser } } = await supabase.auth.getUser()
    if (!currentUser) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.UNAUTHORIZED,
          message: '未授权操作',
          details: null
        }
      }
    }

    // 获取要删除的成员信息
    const { data: existingMember, error: fetchError } = await supabase
      .from('project_members')
      .select('*')
      .eq('id', memberId)
      .single()

    if (fetchError || !existingMember) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.MEMBER_NOT_FOUND,
          message: '成员不存在',
          details: { memberId }
        }
      }
    }

    // 不能移除 owner
    if (existingMember.role === 'owner') {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.CANNOT_REMOVE_OWNER,
          message: '不能移除项目所有者',
          details: null
        }
      }
    }

    // ✅ 扩展权限检查：允许项目创建者和负责人删除成员
    // 查询项目信息
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('created_by, owner_id')
      .eq('id', existingMember.project_id)
      .single()

    if (projectError) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '查询项目信息失败',
          details: projectError
        }
      }
    }

    // 检查当前用户权限：成员角色 或 创建者 或 负责人
    const currentUserRole = await getUserRoleInProject(
      existingMember.project_id,
      currentUser.id
    )

    const isProjectAdmin = currentUserRole.data && ['owner', 'admin'].includes(currentUserRole.data)
    const isProjectCreator = project?.created_by === currentUser.id
    const isProjectOwner = project?.owner_id === currentUser.id

    const hasPermission = isProjectAdmin || isProjectCreator || isProjectOwner

    if (!hasPermission) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.NOT_PROJECT_ADMIN,
          message: '只有项目管理员可以移除成员',
          details: null
        }
      }
    }

    // ✅ 执行删除并验证是否真的删除了
    const { data: deletedRows, error } = await supabase
      .from('project_members')
      .delete()
      .eq('id', memberId)
      .select()

    if (error) {
      logger.error('[removeProjectMember] Database error:', error)
      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '移除项目成员失败',
          details: error
        }
      }
    }

    // ✅ 验证：检查是否真的删除了数据
    if (!deletedRows || deletedRows.length === 0) {
      logger.error('[removeProjectMember] Delete returned 0 rows - RLS may have blocked it')
      logger.error('[removeProjectMember] Member ID:', memberId)
      logger.error('[removeProjectMember] Current user:', currentUser.id)

      return {
        data: null,
        error: {
          code: MemberErrorCodes.DATABASE_ERROR,
          message: '删除失败：可能是权限不足或成员不存在',
          details: { memberId, deletedCount: 0 }
        }
      }
    }

    logger.info('[removeProjectMember] Successfully deleted member:', memberId)
    return { data: null, error: null }
  } catch (err) {
    logger.error('[removeProjectMember] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: MemberErrorCodes.UNKNOWN_ERROR,
        message: '移除项目成员时发生未知错误',
        details: err
      }
    }
  }
}

// ============================================================================
// 工作负载计算服务
// ============================================================================

/**
 * 计算成员的工作负载
 */
export async function calculateMemberWorkload(
  userId: string
): Promise<ServiceResponse<MemberWorkload>> {
  try {
    const supabase = await createClient()

    // 获取用户信息
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single()

    if (userError || !user) {
      return {
        data: null,
        error: {
          code: MemberErrorCodes.USER_NOT_FOUND,
          message: '用户不存在',
          details: { userId }
        }
      }
    }

    // 获取用户的所有项目成员关系
    const membershipResponse = await getUserProjectMemberships(userId)
    if (membershipResponse.error) {
      return {
        data: null,
        error: membershipResponse.error
      }
    }

    const memberships = membershipResponse.data || []

    // 计算总工时
    let totalAllocatedHours = 0
    let totalActualHours = 0

    const projects = await Promise.all(
      memberships.map(async (membership) => {
        const allocatedHours = membership.allocated_hours || 0
        const actualHours = membership.actual_hours || 0

        totalAllocatedHours += allocatedHours
        totalActualHours += actualHours

        // 获取项目名称
        const { data: project } = await supabase
          .from('projects')
          .select('name')
          .eq('id', membership.project_id)
          .single()

        return {
          projectId: membership.project_id,
          projectName: project?.name || '未知项目',
          allocatedHours,
          actualHours,
          role: membership.role as ProjectMemberRole
        }
      })
    )

    const maxWeeklyHours = user.max_weekly_hours || 40
    const utilizationRate = maxWeeklyHours > 0
      ? (totalAllocatedHours / maxWeeklyHours) * 100
      : 0

    const workload: MemberWorkload = {
      userId: user.id,
      userName: user.name,
      totalAllocatedHours,
      totalActualHours,
      maxWeeklyHours,
      utilizationRate,
      projects
    }

    return { data: workload, error: null }
  } catch (err) {
    logger.error('[calculateMemberWorkload] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: MemberErrorCodes.UNKNOWN_ERROR,
        message: '计算工作负载时发生未知错误',
        details: err
      }
    }
  }
}

// ============================================================================
// 数据验证辅助函数
// ============================================================================

function validateMemberData(
  data: Partial<ProjectMemberInsert | ProjectMemberUpdate>
): ServiceResponse<never>['error'] | null {
  // 角色验证
  if (data.role) {
    const validRoles: ProjectMemberRole[] = ['owner', 'admin', 'member', 'viewer']
    if (!validRoles.includes(data.role as ProjectMemberRole)) {
      return {
        code: MemberErrorCodes.INVALID_ROLE,
        message: '角色无效',
        details: { role: data.role }
      }
    }
  }

  // 工时验证
  if (data.allocated_hours !== undefined && data.allocated_hours !== null && data.allocated_hours < 0) {
    return {
      code: MemberErrorCodes.INVALID_HOURS,
      message: '分配工时不能为负数',
      details: { allocated_hours: data.allocated_hours }
    }
  }

  if (data.actual_hours !== undefined && data.actual_hours !== null && data.actual_hours < 0) {
    return {
      code: MemberErrorCodes.INVALID_HOURS,
      message: '实际工时不能为负数',
      details: { actual_hours: data.actual_hours }
    }
  }

  return null
}
