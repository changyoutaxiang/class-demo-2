/**
 * 类型守卫函数库
 *
 * 用于安全的类型检查和类型收窄，替代不安全的 `as any` 断言
 */

import { Tables } from '@/lib/supabase/database.types'

// ============================================
// 基础类型守卫
// ============================================

/**
 * 检查值是否已定义（非 null 且非 undefined）
 */
export function isDefined<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined
}

/**
 * 检查值是否为 null 或 undefined
 */
export function isNullish(value: unknown): value is null | undefined {
  return value === null || value === undefined
}

/**
 * 检查值是否为字符串
 */
export function isString(value: unknown): value is string {
  return typeof value === 'string'
}

/**
 * 检查值是否为非空字符串
 */
export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

/**
 * 检查值是否为数字
 */
export function isNumber(value: unknown): value is number {
  return typeof value === 'number' && !isNaN(value)
}

/**
 * 检查值是否为布尔值
 */
export function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

/**
 * 检查值是否为数组
 */
export function isArray<T = unknown>(value: unknown): value is T[] {
  return Array.isArray(value)
}

/**
 * 检查值是否为对象（排除 null 和数组）
 */
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// ============================================
// 数据库类型守卫
// ============================================

/**
 * 检查对象是否有必需的 ID 字段
 */
export function hasId<T extends { id: string }>(
  value: unknown
): value is T {
  return isObject(value) && isNonEmptyString(value.id)
}

/**
 * 检查是否为有效的 Task 对象
 */
export function isTask(value: unknown): value is Tables<'tasks'> {
  if (!isObject(value)) return false

  const task = value as Record<string, unknown>
  return (
    isNonEmptyString(task.id) &&
    isNonEmptyString(task.name) &&
    isNonEmptyString(task.user_id) &&
    // project_id 可以是 null
    (task.project_id === null || isString(task.project_id))
  )
}

/**
 * 检查是否为有效的 Project 对象
 */
export function isProject(value: unknown): value is Tables<'projects'> {
  if (!isObject(value)) return false

  const project = value as Record<string, unknown>
  return (
    isNonEmptyString(project.id) &&
    isNonEmptyString(project.name) &&
    isNonEmptyString(project.user_id)
  )
}

/**
 * 检查 Task 是否有 project_id（非 null）
 */
export function taskHasProject(
  task: Tables<'tasks'>
): task is Tables<'tasks'> & { project_id: string } {
  return task.project_id !== null
}

/**
 * 检查 Task 是否没有 project_id（为 null）
 */
export function taskHasNoProject(
  task: Tables<'tasks'>
): task is Tables<'tasks'> & { project_id: null } {
  return task.project_id === null
}

// ============================================
// 数组类型守卫
// ============================================

/**
 * 过滤掉数组中的 null 和 undefined
 */
export function filterDefined<T>(arr: (T | null | undefined)[]): T[] {
  return arr.filter(isDefined)
}

/**
 * 检查数组是否非空
 */
export function isNonEmptyArray<T>(value: unknown): value is [T, ...T[]] {
  return Array.isArray(value) && value.length > 0
}

// ============================================
// null/undefined 处理
// ============================================

/**
 * 提供默认值（null 和 undefined 都使用默认值）
 */
export function withDefault<T>(value: T | null | undefined, defaultValue: T): T {
  return isDefined(value) ? value : defaultValue
}

/**
 * 将 null 转换为 undefined
 */
export function nullToUndefined<T>(value: T | null): T | undefined {
  return value === null ? undefined : value
}

/**
 * 将 undefined 转换为 null
 */
export function undefinedToNull<T>(value: T | undefined): T | null {
  return value === undefined ? null : value
}

// ============================================
// 验证结果类型守卫
// ============================================

/**
 * 检查验证结果是否成功
 */
export function isValidationSuccess<T>(
  result: { success: boolean; data?: T; errors?: unknown[] }
): result is { success: true; data: T } {
  return result.success === true && isDefined(result.data)
}

/**
 * 检查验证结果是否失败
 */
export function isValidationError<E = unknown>(
  result: { success: boolean; data?: unknown; errors?: E[] }
): result is { success: false; errors: E[] } {
  return result.success === false && isArray(result.errors)
}

// ============================================
// 断言函数（替代 as any）
// ============================================

/**
 * 断言值已定义，否则抛出错误
 *
 * @example
 * ```ts
 * const task = tasks.find(t => t.id === id)
 * assertDefined(task, 'Task not found')
 * // 此后 task 的类型为 Task，不是 Task | undefined
 * ```
 */
export function assertDefined<T>(
  value: T | null | undefined,
  message: string = 'Value must be defined'
): asserts value is T {
  if (!isDefined(value)) {
    throw new Error(message)
  }
}

/**
 * 断言值是字符串，否则抛出错误
 */
export function assertString(
  value: unknown,
  message: string = 'Value must be a string'
): asserts value is string {
  if (!isString(value)) {
    throw new Error(message)
  }
}

/**
 * 断言值是非空字符串，否则抛出错误
 */
export function assertNonEmptyString(
  value: unknown,
  message: string = 'Value must be a non-empty string'
): asserts value is string {
  if (!isNonEmptyString(value)) {
    throw new Error(message)
  }
}

/**
 * 断言数组非空，否则抛出错误
 */
export function assertNonEmptyArray<T>(
  value: T[],
  message: string = 'Array must not be empty'
): asserts value is [T, ...T[]] {
  if (!isNonEmptyArray(value)) {
    throw new Error(message)
  }
}
