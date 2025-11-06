/**
 * 甘特图依赖关系计算工具
 *
 * 处理任务依赖关系、拓扑排序和关键路径计算
 */

import type { GanttTask } from '@/lib/adapters/gantt-adapter'
import { differenceInDays, addDays } from 'date-fns'

// 依赖关系类型
export type DependencyType = 'finish-to-start' | 'start-to-start' | 'finish-to-finish' | 'start-to-finish'

// 依赖关系数据结构
export interface TaskDependency {
  from: string // 源任务ID
  to: string // 目标任务ID
  type: DependencyType
  lag?: number // 滞后时间（天）
}

// 任务依赖信息
export interface TaskDependencyInfo {
  predecessors: TaskDependency[] // 前置任务
  successors: TaskDependency[] // 后继任务
  slack: number // 浮动时间（天）
  isCritical: boolean // 是否在关键路径上
  earliestStart: Date // 最早开始日期
  latestStart: Date // 最晚开始日期
  earliestFinish: Date // 最早完成日期
  latestFinish: Date // 最晚完成日期
}

// 环形依赖错误
export class CircularDependencyError extends Error {
  constructor(cycle: string[]) {
    super(`Circular dependency detected: ${cycle.join(' -> ')}`)
    this.name = 'CircularDependencyError'
    this.cycle = cycle
  }

  cycle: string[]
}

// 拓扑排序结果
interface TopologicalSortResult {
  order: string[] // 任务ID的排序
  hasCycle: boolean
  cycle?: string[]
}

/**
 * 构建依赖关系映射
 */
export function buildDependencyMap(tasks: GanttTask[]): Map<string, TaskDependency[]> {
  const dependencyMap = new Map<string, TaskDependency[]>()

  tasks.forEach((task) => {
    if (task.dependencies && task.dependencies.length > 0) {
      const deps = task.dependencies
        .map((depId) => {
          // 从数据库依赖格式转换
          if (typeof depId === 'string') {
            // 可能是 "taskId:finish-to-start" 格式
            if (depId.includes(':')) {
              const [id, type] = depId.split(':')
              return {
                from: id,
                to: task.id,
                type: (type as DependencyType) || 'finish-to-start',
              }
            }
            return {
              from: depId,
              to: task.id,
              type: 'finish-to-start' as DependencyType,
            }
          }
          return null
        })
        .filter((dep): dep is TaskDependency => dep !== null)

      dependencyMap.set(task.id, deps)
    }
  })

  return dependencyMap
}

/**
 * 拓扑排序（检测环形依赖）
 */
export function topologicalSort(
  tasks: GanttTask[],
  dependencyMap: Map<string, TaskDependency[]>
): TopologicalSortResult {
  // 构建入度映射
  const inDegree = new Map<string, number>()
  const taskIds = tasks.map((t) => t.id)

  taskIds.forEach((id) => {
    inDegree.set(id, 0)
  })

  dependencyMap.forEach((deps) => {
    deps.forEach((dep) => {
      inDegree.set(dep.to, (inDegree.get(dep.to) || 0) + 1)
    })
  })

  // 队列：入度为0的节点
  const queue: string[] = []
  inDegree.forEach((degree, id) => {
    if (degree === 0) {
      queue.push(id)
    }
  })

  const order: string[] = []
  const visitedCount = { count: 0 }

  // Kahn算法
  while (queue.length > 0) {
    const current = queue.shift()!
    order.push(current)
    visitedCount.count++

    // 找到所有以current为前置任务的任务
    dependencyMap.forEach((deps, taskId) => {
      deps.forEach((dep) => {
        if (dep.from === current) {
          const newInDegree = (inDegree.get(taskId) || 0) - 1
          inDegree.set(taskId, newInDegree)

          if (newInDegree === 0) {
            queue.push(taskId)
          }
        }
      })
    })
  }

  // 检查是否有环
  if (visitedCount.count !== taskIds.length) {
    // 找到环
    const cycle: string[] = []
    // 简化版：返回未访问的节点作为环
    taskIds.forEach((id) => {
      if (!order.includes(id)) {
        cycle.push(id)
      }
    })

    return {
      order,
      hasCycle: true,
      cycle,
    }
  }

  return {
    order,
    hasCycle: false,
  }
}

/**
 * 计算任务的最早开始和完成时间（正向传递）
 */
function calculateEarliestTimes(
  tasks: GanttTask[],
  taskMap: Map<string, GanttTask>,
  dependencyMap: Map<string, TaskDependency[]>,
  order: string[]
): Map<string, { earliestStart: Date; earliestFinish: Date }> {
  const earliestTimes = new Map<string, { earliestStart: Date; earliestFinish: Date }>()

  order.forEach((taskId) => {
    const task = taskMap.get(taskId)!
    const deps = dependencyMap.get(taskId) || []

    let earliestStart = task.start

    // 考虑所有前置任务
    deps.forEach((dep) => {
      const predecessor = taskMap.get(dep.from)!
      const predecessorFinish = dep.type === 'finish-to-start' || dep.type === 'finish-to-finish'
        ? predecessor.end
        : predecessor.start

      const lagDays = dep.lag || 0
      const requiredStart = addDays(predecessorFinish, lagDays)

      if (requiredStart > earliestStart) {
        earliestStart = requiredStart
      }
    })

    const duration = differenceInDays(task.end, task.start) + 1
    const earliestFinish = addDays(earliestStart, duration - 1)

    earliestTimes.set(taskId, { earliestStart, earliestFinish })
  })

  return earliestTimes
}

/**
 * 计算任务的最晚开始和完成时间（逆向传递）
 */
function calculateLatestTimes(
  tasks: GanttTask[],
  taskMap: Map<string, GanttTask>,
  dependencyMap: Map<string, TaskDependency[]>,
  order: string[],
  earliestTimes: Map<string, { earliestStart: Date; earliestFinish: Date }>,
  projectFinish: Date
): Map<string, { latestStart: Date; latestFinish: Date }> {
  const latestTimes = new Map<string, { latestStart: Date; latestFinish: Date }>()
  const reverseOrder = [...order].reverse()

  reverseOrder.forEach((taskId) => {
    const task = taskMap.get(taskId)!
    const duration = differenceInDays(task.end, task.start) + 1

    let latestFinish = task.end

    // 如果任务没有后继，使用项目结束日期
    let hasSuccessor = false
    dependencyMap.forEach((deps) => {
      deps.forEach((dep) => {
        if (dep.from === taskId) {
          hasSuccessor = true
        }
      })
    })

    if (!hasSuccessor) {
      latestFinish = projectFinish
    } else {
      // 考虑所有后继任务
      dependencyMap.forEach((deps, succTaskId) => {
        deps.forEach((dep) => {
          if (dep.from === taskId) {
            const successorLatestStart = latestTimes.get(succTaskId)?.latestStart
            if (successorLatestStart) {
              const lagDays = dep.lag || 0
              const allowedFinish = addDays(successorLatestStart, -lagDays)

              if (allowedFinish < latestFinish) {
                latestFinish = allowedFinish
              }
            }
          }
        })
      })
    }

    const latestStart = addDays(latestFinish, -duration + 1)

    latestTimes.set(taskId, { latestStart, latestFinish })
  })

  return latestTimes
}

/**
 * 计算所有任务的依赖信息
 */
export function calculateTaskDependencies(
  tasks: GanttTask[]
): {
  taskDependencyInfo: Map<string, TaskDependencyInfo>
  hasCircularDependency: boolean
  circularDependency?: string[]
} {
  if (tasks.length === 0) {
    return {
      taskDependencyInfo: new Map(),
      hasCircularDependency: false,
    }
  }

  // 构建任务映射
  const taskMap = new Map<string, GanttTask>()
  tasks.forEach((task) => {
    taskMap.set(task.id, task)
  })

  // 构建依赖关系映射
  const dependencyMap = buildDependencyMap(tasks)

  // 拓扑排序
  const topoResult = topologicalSort(tasks, dependencyMap)

  if (topoResult.hasCycle) {
    return {
      taskDependencyInfo: new Map(),
      hasCircularDependency: true,
      circularDependency: topoResult.cycle,
    }
  }

  // 计算项目结束日期（最晚的任务结束日期）
  const projectFinish = tasks.reduce((latest, task) => {
    return task.end > latest ? task.end : latest
  }, tasks[0].end)

  // 正向传递：计算最早时间
  const earliestTimes = calculateEarliestTimes(tasks, taskMap, dependencyMap, topoResult.order)

  // 逆向传递：计算最晚时间
  const latestTimes = calculateLatestTimes(
    tasks,
    taskMap,
    dependencyMap,
    topoResult.order,
    earliestTimes,
    projectFinish
  )

  // 构建任务依赖信息
  const taskDependencyInfo = new Map<string, TaskDependencyInfo>()

  // 预构建反向映射（successor -> predecessor）
  const successorMap = new Map<string, TaskDependency[]>()
  dependencyMap.forEach((deps, toId) => {
    deps.forEach((dep) => {
      const successors = successorMap.get(dep.from) || []
      successors.push(dep)
      successorMap.set(dep.from, successors)
    })
  })

  tasks.forEach((task) => {
    const predecessors = dependencyMap.get(task.id) || []
    const successors = successorMap.get(task.id) || []

    const earliest = earliestTimes.get(task.id)!
    const latest = latestTimes.get(task.id)!

    // 计算浮动时间
    const slack = differenceInDays(latest.latestStart, earliest.earliestStart)

    // 关键任务：浮动时间为0
    const isCritical = slack === 0

    taskDependencyInfo.set(task.id, {
      predecessors,
      successors,
      slack,
      isCritical,
      earliestStart: earliest.earliestStart,
      latestStart: latest.latestStart,
      earliestFinish: earliest.earliestFinish,
      latestFinish: latest.latestFinish,
    })
  })

  return {
    taskDependencyInfo,
    hasCircularDependency: false,
  }
}

/**
 * 获取任务的依赖路径（用于可视化）
 */
export function getDependencyPaths(
  tasks: GanttTask[],
  taskDependencyInfo: Map<string, TaskDependencyInfo>
): Array<{
  from: { id: string; x: number; y: number }
  to: { id: string; x: number; y: number }
  type: DependencyType
  lag?: number
}> {
  const paths: Array<{
    from: { id: string; x: number; y: number }
    to: { id: string; x: number; y: number }
    type: DependencyType
    lag?: number
  }> = []

  taskDependencyInfo.forEach((info, taskId) => {
    const task = tasks.find((t) => t.id === taskId)!
    const taskY = tasks.indexOf(task) // 使用任务在数组中的位置作为Y坐标

    info.predecessors.forEach((dep) => {
      const predecessor = tasks.find((t) => t.id === dep.from)!
      const predecessorY = tasks.indexOf(predecessor)

      paths.push({
        from: {
          id: dep.from,
          x: 0, // 将在渲染时计算
          y: predecessorY,
        },
        to: {
          id: dep.to,
          x: 0, // 将在渲染时计算
          y: taskY,
        },
        type: dep.type,
        lag: dep.lag,
      })
    })
  })

  return paths
}

/**
 * 验证依赖关系
 */
export function validateDependencies(tasks: GanttTask[]): {
  isValid: boolean
  errors: string[]
} {
  const errors: string[] = []

  // 检查环形依赖
  const dependencyMap = buildDependencyMap(tasks)
  const topoResult = topologicalSort(tasks, dependencyMap)

  if (topoResult.hasCycle) {
    errors.push(`Circular dependency detected: ${topoResult.cycle?.join(' -> ')}`)
  }

  // 检查自引用
  tasks.forEach((task) => {
    if (task.dependencies?.includes(task.id)) {
      errors.push(`Task ${task.name} (${task.id}) cannot depend on itself`)
    }
  })

  return {
    isValid: errors.length === 0,
    errors,
  }
}
