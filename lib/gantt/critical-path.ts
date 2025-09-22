/**
 * 关键路径方法(CPM)算法实现
 * 用于计算项目的关键路径和浮动时间
 */

import { Task, Subtask, SubtaskDependency } from '@/types';

export interface CPMNode {
  id: string;
  name: string;
  duration: number;
  earlyStart: number;
  earlyFinish: number;
  lateStart: number;
  lateFinish: number;
  totalFloat: number;
  isCritical: boolean;
  predecessors: string[];
  successors: string[];
}

export interface CPMResult {
  nodes: Map<string, CPMNode>;
  criticalPath: string[];
  projectDuration: number;
  criticalTasks: Set<string>;
}

/**
 * 计算关键路径
 */
export function calculateCriticalPath(
  tasks: Task[],
  subtasks: Subtask[],
  dependencies: SubtaskDependency[]
): CPMResult {
  // 创建节点映射
  const nodes = new Map<string, CPMNode>();

  // 初始化任务节点
  tasks.forEach(task => {
    const duration = task.estimated_hours || 8; // 默认8小时
    nodes.set(task.id, {
      id: task.id,
      name: task.name,
      duration,
      earlyStart: 0,
      earlyFinish: duration,
      lateStart: 0,
      lateFinish: duration,
      totalFloat: 0,
      isCritical: false,
      predecessors: [],
      successors: []
    });
  });

  // 初始化子任务节点
  subtasks.forEach(subtask => {
    const duration = subtask.estimated_hours || 4; // 默认4小时
    nodes.set(subtask.id, {
      id: subtask.id,
      name: subtask.name,
      duration,
      earlyStart: 0,
      earlyFinish: duration,
      lateStart: 0,
      lateFinish: duration,
      totalFloat: 0,
      isCritical: false,
      predecessors: [],
      successors: []
    });
  });

  // 构建依赖关系
  dependencies.forEach(dep => {
    const predecessor = nodes.get(dep.predecessor_id);
    const successor = nodes.get(dep.successor_id);

    if (predecessor && successor) {
      predecessor.successors.push(dep.successor_id);
      successor.predecessors.push(dep.predecessor_id);
    }
  });

  // 前向传递 - 计算最早开始和完成时间
  const visited = new Set<string>();
  const queue: string[] = [];

  // 找出所有没有前驱的节点作为起始节点
  nodes.forEach((node, id) => {
    if (node.predecessors.length === 0) {
      queue.push(id);
      node.earlyStart = 0;
      node.earlyFinish = node.duration;
    }
  });

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (visited.has(currentId)) continue;

    const current = nodes.get(currentId)!;
    visited.add(currentId);

    // 更新后继节点
    current.successors.forEach(successorId => {
      const successor = nodes.get(successorId);
      if (!successor) return;

      // 计算后继节点的最早开始时间
      const earlyStart = Math.max(
        successor.earlyStart,
        current.earlyFinish
      );

      successor.earlyStart = earlyStart;
      successor.earlyFinish = earlyStart + successor.duration;

      // 检查是否所有前驱都已访问
      const allPredecessorsVisited = successor.predecessors.every(
        predId => visited.has(predId)
      );

      if (allPredecessorsVisited && !visited.has(successorId)) {
        queue.push(successorId);
      }
    });
  }

  // 找出项目总工期
  let projectDuration = 0;
  nodes.forEach(node => {
    projectDuration = Math.max(projectDuration, node.earlyFinish);
  });

  // 后向传递 - 计算最晚开始和完成时间
  visited.clear();
  queue.length = 0;

  // 找出所有没有后继的节点作为终止节点
  nodes.forEach((node, id) => {
    if (node.successors.length === 0) {
      queue.push(id);
      node.lateFinish = node.earlyFinish;
      node.lateStart = node.lateFinish - node.duration;
    }
  });

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (visited.has(currentId)) continue;

    const current = nodes.get(currentId)!;
    visited.add(currentId);

    // 更新前驱节点
    current.predecessors.forEach(predecessorId => {
      const predecessor = nodes.get(predecessorId);
      if (!predecessor) return;

      // 计算前驱节点的最晚完成时间
      const lateFinish = predecessor.lateFinish === 0
        ? current.lateStart
        : Math.min(predecessor.lateFinish, current.lateStart);

      predecessor.lateFinish = lateFinish;
      predecessor.lateStart = lateFinish - predecessor.duration;

      // 检查是否所有后继都已访问
      const allSuccessorsVisited = predecessor.successors.every(
        succId => visited.has(succId)
      );

      if (allSuccessorsVisited && !visited.has(predecessorId)) {
        queue.push(predecessorId);
      }
    });
  }

  // 计算浮动时间并识别关键路径
  const criticalTasks = new Set<string>();
  nodes.forEach(node => {
    node.totalFloat = node.lateStart - node.earlyStart;
    node.isCritical = node.totalFloat === 0;
    if (node.isCritical) {
      criticalTasks.add(node.id);
    }
  });

  // 构建关键路径
  const criticalPath = buildCriticalPath(nodes, criticalTasks);

  return {
    nodes,
    criticalPath,
    projectDuration,
    criticalTasks
  };
}

/**
 * 构建关键路径序列
 */
function buildCriticalPath(
  nodes: Map<string, CPMNode>,
  criticalTasks: Set<string>
): string[] {
  const path: string[] = [];

  // 找到关键路径的起点（没有前驱的关键任务）
  let startNode: CPMNode | undefined;
  nodes.forEach(node => {
    if (node.isCritical && node.predecessors.length === 0) {
      startNode = node;
    }
  });

  if (!startNode) return path;

  // 跟踪关键路径
  const visited = new Set<string>();
  const queue = [startNode.id];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (visited.has(currentId)) continue;

    visited.add(currentId);
    path.push(currentId);

    const current = nodes.get(currentId)!;

    // 找出关键后继
    const criticalSuccessor = current.successors.find(
      succId => criticalTasks.has(succId) && !visited.has(succId)
    );

    if (criticalSuccessor) {
      queue.push(criticalSuccessor);
    }
  }

  return path;
}

/**
 * 计算项目健康度
 */
export function calculateProjectHealth(
  tasks: Task[],
  criticalTasks: Set<string>
): {
  health: number;
  risks: string[];
  recommendations: string[];
} {
  const totalTasks = tasks.length;
  const criticalCount = Array.from(criticalTasks).filter(
    id => tasks.some(t => t.id === id)
  ).length;

  const criticalRatio = totalTasks > 0 ? criticalCount / totalTasks : 0;

  // 计算延期任务
  const now = new Date();
  const delayedTasks = tasks.filter(task => {
    if (!task.due_date || task.status === 'done') return false;
    return new Date(task.due_date) < now;
  });

  const delayRatio = totalTasks > 0 ? delayedTasks.length / totalTasks : 0;

  // 计算健康度（0-100）
  const health = Math.max(0, Math.min(100,
    100 - (criticalRatio * 30 + delayRatio * 70)
  ));

  // 生成风险和建议
  const risks: string[] = [];
  const recommendations: string[] = [];

  if (criticalRatio > 0.5) {
    risks.push(`超过${Math.round(criticalRatio * 100)}%的任务在关键路径上`);
    recommendations.push('考虑并行化一些任务以减少关键路径长度');
  }

  if (delayedTasks.length > 0) {
    risks.push(`${delayedTasks.length}个任务已延期`);
    recommendations.push('优先处理延期的关键任务');
  }

  if (health < 50) {
    risks.push('项目健康度较低，存在较高延期风险');
    recommendations.push('考虑调整项目范围或增加资源');
  }

  return { health, risks, recommendations };
}

/**
 * 获取任务的浮动时间
 */
export function getTaskFloat(
  taskId: string,
  cpmResult: CPMResult
): number {
  const node = cpmResult.nodes.get(taskId);
  return node ? node.totalFloat : 0;
}

/**
 * 检查任务是否在关键路径上
 */
export function isTaskCritical(
  taskId: string,
  cpmResult: CPMResult
): boolean {
  return cpmResult.criticalTasks.has(taskId);
}