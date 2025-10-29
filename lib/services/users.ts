import { logger } from '@/lib/utils/logger';
/**
 * 用户服务层
 * 封装所有用户相关的业务逻辑和数据库操作
 */

import { createClient } from '@/lib/supabase/server'
import type {
  User,
  UserInsert,
  UserUpdate,
  UserRole,
  UserStatus,
  UserSkill
} from '@/types/personnel'

// ============================================================================
// 错误码定义
// ============================================================================

export const UserErrorCodes = {
  // 通用错误
  UNKNOWN_ERROR: 'USER_UNKNOWN_ERROR',
  UNAUTHORIZED: 'USER_UNAUTHORIZED',
  FORBIDDEN: 'USER_FORBIDDEN',

  // 数据验证错误
  INVALID_EMAIL: 'USER_INVALID_EMAIL',
  INVALID_ROLE: 'USER_INVALID_ROLE',
  INVALID_STATUS: 'USER_INVALID_STATUS',
  INVALID_HOURLY_RATE: 'USER_INVALID_HOURLY_RATE',
  INVALID_WEEKLY_HOURS: 'USER_INVALID_WEEKLY_HOURS',

  // 业务逻辑错误
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  EMAIL_ALREADY_EXISTS: 'USER_EMAIL_EXISTS',
  CANNOT_DELETE_SELF: 'USER_CANNOT_DELETE_SELF',
  CANNOT_DEMOTE_LAST_ADMIN: 'USER_CANNOT_DEMOTE_LAST_ADMIN',

  // 数据库错误
  DATABASE_ERROR: 'USER_DATABASE_ERROR',
  RLS_VIOLATION: 'USER_RLS_VIOLATION'
} as const

export type UserErrorCode = typeof UserErrorCodes[keyof typeof UserErrorCodes]

// ============================================================================
// 服务响应类型
// ============================================================================

export interface ServiceResponse<T> {
  data: T | null
  error: {
    code: UserErrorCode
    message: string
    details?: unknown
  } | null
}

// ============================================================================
// 用户查询服务
// ============================================================================

/**
 * 获取所有活跃用户
 */
export async function getActiveUsers(): Promise<ServiceResponse<User[]>> {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('status', 'active')
      .order('name')

    if (error) {
      logger.error('[getActiveUsers] Database error:', error)
      return {
        data: null,
        error: {
          code: UserErrorCodes.DATABASE_ERROR,
          message: '查询活跃用户失败',
          details: error
        }
      }
    }

    return { data: data || [], error: null }
  } catch (err) {
    logger.error('[getActiveUsers] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: UserErrorCodes.UNKNOWN_ERROR,
        message: '查询用户时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 根据 ID 获取用户
 */
export async function getUserById(userId: string): Promise<ServiceResponse<User>> {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        return {
          data: null,
          error: {
            code: UserErrorCodes.USER_NOT_FOUND,
            message: '用户不存在',
            details: { userId }
          }
        }
      }

      logger.error('[getUserById] Database error:', error)
      return {
        data: null,
        error: {
          code: UserErrorCodes.DATABASE_ERROR,
          message: '查询用户失败',
          details: error
        }
      }
    }

    return { data, error: null }
  } catch (err) {
    logger.error('[getUserById] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: UserErrorCodes.UNKNOWN_ERROR,
        message: '查询用户时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 根据邮箱获取用户
 */
export async function getUserByEmail(email: string): Promise<ServiceResponse<User>> {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        return {
          data: null,
          error: {
            code: UserErrorCodes.USER_NOT_FOUND,
            message: '用户不存在',
            details: { email }
          }
        }
      }

      logger.error('[getUserByEmail] Database error:', error)
      return {
        data: null,
        error: {
          code: UserErrorCodes.DATABASE_ERROR,
          message: '查询用户失败',
          details: error
        }
      }
    }

    return { data, error: null }
  } catch (err) {
    logger.error('[getUserByEmail] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: UserErrorCodes.UNKNOWN_ERROR,
        message: '查询用户时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 批量获取用户
 */
export async function getUsersByIds(userIds: string[]): Promise<ServiceResponse<User[]>> {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .in('id', userIds)

    if (error) {
      logger.error('[getUsersByIds] Database error:', error)
      return {
        data: null,
        error: {
          code: UserErrorCodes.DATABASE_ERROR,
          message: '批量查询用户失败',
          details: error
        }
      }
    }

    return { data: data || [], error: null }
  } catch (err) {
    logger.error('[getUsersByIds] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: UserErrorCodes.UNKNOWN_ERROR,
        message: '批量查询用户时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 按条件搜索用户
 */
export interface SearchUsersParams {
  query?: string // 搜索关键词(匹配姓名或邮箱)
  roles?: UserRole[] // 角色筛选
  statuses?: UserStatus[] // 状态筛选
  departments?: string[] // 部门筛选
  skills?: string[] // 技能筛选
  limit?: number
  offset?: number
}

export async function searchUsers(
  params: SearchUsersParams
): Promise<ServiceResponse<{ users: User[]; total: number }>> {
  try {
    const supabase = await createClient()

    let query = supabase.from('users').select('*', { count: 'exact' })

    // 关键词搜索
    if (params.query) {
      query = query.or(`name.ilike.%${params.query}%,email.ilike.%${params.query}%`)
    }

    // 角色筛选
    if (params.roles && params.roles.length > 0) {
      query = query.in('role', params.roles)
    }

    // 状态筛选
    if (params.statuses && params.statuses.length > 0) {
      query = query.in('status', params.statuses)
    }

    // 部门筛选
    if (params.departments && params.departments.length > 0) {
      query = query.in('department', params.departments)
    }

    // 技能筛选 (使用 JSONB 查询)
    if (params.skills && params.skills.length > 0) {
      // 注意: 这需要 skills 字段是 JSONB 数组
      for (const skill of params.skills) {
        query = query.contains('skills', [{ name: skill }])
      }
    }

    // 分页
    if (params.limit) {
      query = query.limit(params.limit)
    }
    if (params.offset) {
      query = query.range(params.offset, params.offset + (params.limit || 10) - 1)
    }

    // 排序
    query = query.order('name')

    const { data, error, count } = await query

    if (error) {
      logger.error('[searchUsers] Database error:', error)
      return {
        data: null,
        error: {
          code: UserErrorCodes.DATABASE_ERROR,
          message: '搜索用户失败',
          details: error
        }
      }
    }

    return {
      data: {
        users: data || [],
        total: count || 0
      },
      error: null
    }
  } catch (err) {
    logger.error('[searchUsers] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: UserErrorCodes.UNKNOWN_ERROR,
        message: '搜索用户时发生未知错误',
        details: err
      }
    }
  }
}

// ============================================================================
// 用户创建与更新服务
// ============================================================================

/**
 * 创建新用户
 */
export async function createUser(userData: UserInsert): Promise<ServiceResponse<User>> {
  try {
    const supabase = await createClient()

    // 验证数据
    const validationError = validateUserData(userData)
    if (validationError) {
      return { data: null, error: validationError }
    }

    // 检查邮箱是否已存在
    const existingUser = await getUserByEmail(userData.email)
    if (existingUser.data) {
      return {
        data: null,
        error: {
          code: UserErrorCodes.EMAIL_ALREADY_EXISTS,
          message: '该邮箱已被注册',
          details: { email: userData.email }
        }
      }
    }

    const { data, error } = await supabase
      .from('users')
      .insert(userData)
      .select()
      .single()

    if (error) {
      logger.error('[createUser] Database error:', error)
      return {
        data: null,
        error: {
          code: UserErrorCodes.DATABASE_ERROR,
          message: '创建用户失败',
          details: error
        }
      }
    }

    return { data, error: null }
  } catch (err) {
    logger.error('[createUser] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: UserErrorCodes.UNKNOWN_ERROR,
        message: '创建用户时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 更新用户信息
 */
export async function updateUser(
  userId: string,
  updates: UserUpdate
): Promise<ServiceResponse<User>> {
  try {
    const supabase = await createClient()

    // 验证数据
    const validationError = validateUserData(updates)
    if (validationError) {
      return { data: null, error: validationError }
    }

    // 如果更新邮箱,检查是否已存在
    if (updates.email) {
      const existingUser = await getUserByEmail(updates.email)
      if (existingUser.data && existingUser.data.id !== userId) {
        return {
          data: null,
          error: {
            code: UserErrorCodes.EMAIL_ALREADY_EXISTS,
            message: '该邮箱已被使用',
            details: { email: updates.email }
          }
        }
      }
    }

    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select()
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        return {
          data: null,
          error: {
            code: UserErrorCodes.USER_NOT_FOUND,
            message: '用户不存在',
            details: { userId }
          }
        }
      }

      logger.error('[updateUser] Database error:', error)
      return {
        data: null,
        error: {
          code: UserErrorCodes.DATABASE_ERROR,
          message: '更新用户失败',
          details: error
        }
      }
    }

    return { data, error: null }
  } catch (err) {
    logger.error('[updateUser] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: UserErrorCodes.UNKNOWN_ERROR,
        message: '更新用户时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 更新用户技能
 */
export async function updateUserSkills(
  userId: string,
  skills: UserSkill[]
): Promise<ServiceResponse<User>> {
  return updateUser(userId, { skills: skills as unknown as never })
}

/**
 * 更新用户状态
 */
export async function updateUserStatus(
  userId: string,
  status: UserStatus
): Promise<ServiceResponse<User>> {
  return updateUser(userId, { status })
}

/**
 * 删除用户
 */
export async function deleteUser(userId: string): Promise<ServiceResponse<void>> {
  try {
    const supabase = await createClient()

    // 获取当前用户
    const { data: { user: currentUser } } = await supabase.auth.getUser()
    if (!currentUser) {
      return {
        data: null,
        error: {
          code: UserErrorCodes.UNAUTHORIZED,
          message: '未授权操作',
          details: null
        }
      }
    }

    // 不能删除自己
    if (currentUser.id === userId) {
      return {
        data: null,
        error: {
          code: UserErrorCodes.CANNOT_DELETE_SELF,
          message: '不能删除自己',
          details: null
        }
      }
    }

    // 检查是否是最后一个管理员
    const targetUser = await getUserById(userId)
    if (targetUser.data?.role === 'admin') {
      const { data: admins } = await searchUsers({ roles: ['admin'] })
      if (admins && admins.users.length <= 1) {
        return {
          data: null,
          error: {
            code: UserErrorCodes.CANNOT_DEMOTE_LAST_ADMIN,
            message: '不能删除最后一个管理员',
            details: null
          }
        }
      }
    }

    const { error } = await supabase
      .from('users')
      .delete()
      .eq('id', userId)

    if (error) {
      logger.error('[deleteUser] Database error:', error)
      return {
        data: null,
        error: {
          code: UserErrorCodes.DATABASE_ERROR,
          message: '删除用户失败',
          details: error
        }
      }
    }

    return { data: null, error: null }
  } catch (err) {
    logger.error('[deleteUser] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: UserErrorCodes.UNKNOWN_ERROR,
        message: '删除用户时发生未知错误',
        details: err
      }
    }
  }
}

// ============================================================================
// 数据验证辅助函数
// ============================================================================

function validateUserData(
  data: Partial<UserInsert | UserUpdate>
): ServiceResponse<never>['error'] | null {
  // 邮箱格式验证
  if (data.email) {
    const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
    if (!emailRegex.test(data.email)) {
      return {
        code: UserErrorCodes.INVALID_EMAIL,
        message: '邮箱格式无效',
        details: { email: data.email }
      }
    }
  }

  // 角色验证
  if (data.role) {
    const validRoles: UserRole[] = ['admin', 'manager', 'member', 'viewer']
    if (!validRoles.includes(data.role as UserRole)) {
      return {
        code: UserErrorCodes.INVALID_ROLE,
        message: '角色无效',
        details: { role: data.role }
      }
    }
  }

  // 状态验证
  if (data.status) {
    const validStatuses: UserStatus[] = ['active', 'inactive', 'on_leave']
    if (!validStatuses.includes(data.status as UserStatus)) {
      return {
        code: UserErrorCodes.INVALID_STATUS,
        message: '状态无效',
        details: { status: data.status }
      }
    }
  }

  // 时薪验证
  if (data.hourly_rate !== undefined && data.hourly_rate !== null && data.hourly_rate < 0) {
    return {
      code: UserErrorCodes.INVALID_HOURLY_RATE,
      message: '时薪不能为负数',
      details: { hourly_rate: data.hourly_rate }
    }
  }

  // 每周最大工时验证
  if (data.max_weekly_hours !== undefined && data.max_weekly_hours !== null) {
    if (data.max_weekly_hours <= 0 || data.max_weekly_hours > 168) {
      return {
        code: UserErrorCodes.INVALID_WEEKLY_HOURS,
        message: '每周最大工时必须在 1-168 之间',
        details: { max_weekly_hours: data.max_weekly_hours }
      }
    }
  }

  return null
}
