import { logger } from '@/lib/utils/logger';
/**
 * 任务分配服务层 (简化版)
 * 封装任务分配相关的业务逻辑
 *
 * 注意: 这是阶段 B 的简化实现,主要提供基础的任务-成员关联
 * 完整的工作负载调度、冲突检测等功能将在阶段 D/E 实现
 */

import { createClient } from '@/lib/supabase/server'

// ============================================================================
// 错误码定义
// ============================================================================

export const AssignmentErrorCodes = {
  UNKNOWN_ERROR: 'ASSIGNMENT_UNKNOWN_ERROR',
  UNAUTHORIZED: 'ASSIGNMENT_UNAUTHORIZED',
  TASK_NOT_FOUND: 'ASSIGNMENT_TASK_NOT_FOUND',
  USER_NOT_MEMBER: 'ASSIGNMENT_USER_NOT_MEMBER',
  DATABASE_ERROR: 'ASSIGNMENT_DATABASE_ERROR'
} as const

export type AssignmentErrorCode = typeof AssignmentErrorCodes[keyof typeof AssignmentErrorCodes]

// ============================================================================
// 服务响应类型
// ============================================================================

export interface ServiceResponse<T> {
  data: T | null
  error: {
    code: AssignmentErrorCode
    message: string
    details?: unknown
  } | null
}

// ============================================================================
// 任务分配服务 (简化版)
// ============================================================================

/**
 * 将任务分配给用户
 * 注意: 当前简化实现,直接更新 tasks 表的 assignee 字段
 * 后续阶段会迁移到 task_assignments 关联表
 */
export async function assignTaskToUser(
  taskId: string,
  userId: string
): Promise<ServiceResponse<void>> {
  try {
    const supabase = await createClient()

    // 验证任务存在
    const { data: task, error: taskError } = await supabase
      .from('tasks')
      .select('id, project_id')
      .eq('id', taskId)
      .single()

    if (taskError || !task) {
      return {
        data: null,
        error: {
          code: AssignmentErrorCodes.TASK_NOT_FOUND,
          message: '任务不存在',
          details: { taskId }
        }
      }
    }

    // 验证用户是项目成员
    const { data: membership } = await supabase
      .from('project_members')
      .select('id')
      .eq('project_id', task.project_id)
      .eq('user_id', userId)
      .single()

    if (!membership) {
      return {
        data: null,
        error: {
          code: AssignmentErrorCodes.USER_NOT_MEMBER,
          message: '用户不是项目成员',
          details: { userId, projectId: task.project_id }
        }
      }
    }

    // 更新任务分配
    const { error: updateError } = await supabase
      .from('tasks')
      .update({ assignee: userId })
      .eq('id', taskId)

    if (updateError) {
      logger.error('[assignTaskToUser] Database error:', updateError)
      return {
        data: null,
        error: {
          code: AssignmentErrorCodes.DATABASE_ERROR,
          message: '分配任务失败',
          details: updateError
        }
      }
    }

    return { data: null, error: null }
  } catch (err) {
    logger.error('[assignTaskToUser] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: AssignmentErrorCodes.UNKNOWN_ERROR,
        message: '分配任务时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 取消任务分配
 */
export async function unassignTask(taskId: string): Promise<ServiceResponse<void>> {
  try {
    const supabase = await createClient()

    const { error } = await supabase
      .from('tasks')
      .update({ assignee: null })
      .eq('id', taskId)

    if (error) {
      logger.error('[unassignTask] Database error:', error)
      return {
        data: null,
        error: {
          code: AssignmentErrorCodes.DATABASE_ERROR,
          message: '取消任务分配失败',
          details: error
        }
      }
    }

    return { data: null, error: null }
  } catch (err) {
    logger.error('[unassignTask] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: AssignmentErrorCodes.UNKNOWN_ERROR,
        message: '取消任务分配时发生未知错误',
        details: err
      }
    }
  }
}

/**
 * 获取用户分配的所有任务
 */
export async function getUserAssignedTasks(userId: string): Promise<ServiceResponse<string[]>> {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('tasks')
      .select('id')
      .eq('assignee', userId)

    if (error) {
      logger.error('[getUserAssignedTasks] Database error:', error)
      return {
        data: null,
        error: {
          code: AssignmentErrorCodes.DATABASE_ERROR,
          message: '查询用户任务失败',
          details: error
        }
      }
    }

    const taskIds = data?.map(t => t.id) || []
    return { data: taskIds, error: null }
  } catch (err) {
    logger.error('[getUserAssignedTasks] Unexpected error:', err)
    return {
      data: null,
      error: {
        code: AssignmentErrorCodes.UNKNOWN_ERROR,
        message: '查询用户任务时发生未知错误',
        details: err
      }
    }
  }
}

// ============================================================================
// 占位符: 未来功能
// ============================================================================

/**
 * TODO 阶段 D: 批量任务分配
 * TODO 阶段 D: 冲突检测 (工作负载、技能匹配)
 * TODO 阶段 E: AI 智能分配建议
 * TODO 阶段 E: 工作负载优化算法
 */
