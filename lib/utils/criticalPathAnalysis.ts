import { CriticalPathNode, CriticalPathAnalysis } from '@/types/professional';

interface TaskData {
  id: string;
  name: string;
  duration: number;
  predecessors: string[];
  successors?: string[];
}

/**
 * 关键路径方法(CPM)算法实现
 * @param tasks 任务数据
 * @returns 关键路径分析结果
 */
export function calculateCriticalPath(tasks: TaskData[], projectId: string): CriticalPathAnalysis {
  // 1. 构建任务图和计算后续任务
  const taskMap = new Map<string, TaskData>();
  tasks.forEach(task => {
    taskMap.set(task.id, { ...task, successors: [] });
  });

  // 计算后续任务
  tasks.forEach(task => {
    task.predecessors.forEach(predId => {
      const predecessor = taskMap.get(predId);
      if (predecessor) {
        predecessor.successors = predecessor.successors || [];
        predecessor.successors.push(task.id);
      }
    });
  });

  // 2. 前向计算 - 计算最早开始时间(ES)和最早完成时间(EF)
  const nodes = new Map<string, CriticalPathNode>();
  const visited = new Set<string>();

  function forwardPass(taskId: string): void {
    if (visited.has(taskId)) return;
    visited.add(taskId);

    const task = taskMap.get(taskId);
    if (!task) return;

    let maxEF = 0;

    // 处理前置任务
    task.predecessors.forEach(predId => {
      forwardPass(predId);
      const predNode = nodes.get(predId);
      if (predNode) {
        maxEF = Math.max(maxEF, predNode.early_finish);
      }
    });

    const early_start = maxEF;
    const early_finish = early_start + task.duration;

    nodes.set(taskId, {
      task_id: taskId,
      task_name: task.name,
      duration: task.duration,
      early_start,
      early_finish,
      late_start: 0, // 将在后向计算中设置
      late_finish: 0, // 将在后向计算中设置
      total_float: 0, // 将在后续计算
      free_float: 0, // 将在后续计算
      is_critical: false, // 将在后续判断
      predecessors: task.predecessors,
      successors: task.successors || []
    });
  }

  // 执行前向计算
  tasks.forEach(task => forwardPass(task.id));

  // 3. 找到项目完成时间（最大EF）
  let projectDuration = 0;
  nodes.forEach(node => {
    projectDuration = Math.max(projectDuration, node.early_finish);
  });

  // 4. 后向计算 - 计算最晚开始时间(LS)和最晚完成时间(LF)
  const backwardVisited = new Set<string>();

  function backwardPass(taskId: string): void {
    if (backwardVisited.has(taskId)) return;
    backwardVisited.add(taskId);

    const node = nodes.get(taskId);
    const task = taskMap.get(taskId);
    if (!node || !task) return;

    // 如果是末端任务，LF = 项目完成时间
    if (task.successors?.length === 0) {
      node.late_finish = projectDuration;
    } else {
      // 处理后续任务
      let minLS = Infinity;
      task.successors?.forEach(succId => {
        backwardPass(succId);
        const succNode = nodes.get(succId);
        if (succNode) {
          minLS = Math.min(minLS, succNode.late_start);
        }
      });
      node.late_finish = minLS === Infinity ? projectDuration : minLS;
    }

    node.late_start = node.late_finish - node.duration;
    node.total_float = node.late_start - node.early_start;

    // 计算自由浮动时间
    let minSuccES = Infinity;
    task.successors?.forEach(succId => {
      const succNode = nodes.get(succId);
      if (succNode) {
        minSuccES = Math.min(minSuccES, succNode.early_start);
      }
    });
    node.free_float = minSuccES === Infinity ? 0 : minSuccES - node.early_finish;

    // 判断是否为关键路径（总浮动时间为0）
    node.is_critical = Math.abs(node.total_float) < 0.001; // 使用小数容差
  }

  // 执行后向计算
  tasks.forEach(task => backwardPass(task.id));

  // 5. 识别关键路径
  const criticalTasks = Array.from(nodes.values()).filter(node => node.is_critical);
  const criticalPath = findCriticalPathSequence(criticalTasks, taskMap);

  // 6. 生成优化建议
  const recommendations = generateOptimizationRecommendations(Array.from(nodes.values()), criticalPath);

  return {
    project_id: projectId,
    nodes: Array.from(nodes.values()),
    critical_path: criticalPath,
    project_duration: projectDuration,
    critical_path_duration: calculateCriticalPathDuration(criticalPath, nodes),
    analysis_date: new Date().toISOString(),
    recommendations
  };
}

/**
 * 找到关键路径的任务序列
 */
function findCriticalPathSequence(criticalTasks: CriticalPathNode[], taskMap: Map<string, TaskData>): string[] {
  if (criticalTasks.length === 0) return [];

  // 按早开始时间排序
  const sortedCritical = criticalTasks.sort((a, b) => a.early_start - b.early_start);

  // 构建关键路径序列
  const path: string[] = [];
  const visited = new Set<string>();

  function buildPath(taskId: string): void {
    if (visited.has(taskId)) return;
    visited.add(taskId);

    const task = taskMap.get(taskId);
    const node = sortedCritical.find(n => n.task_id === taskId);

    if (!task || !node) return;

    // 添加前置的关键任务
    task.predecessors.forEach(predId => {
      const predNode = sortedCritical.find(n => n.task_id === predId);
      if (predNode && predNode.is_critical) {
        buildPath(predId);
      }
    });

    if (!path.includes(taskId)) {
      path.push(taskId);
    }
  }

  // 从没有前置任务的关键任务开始
  const startTasks = sortedCritical.filter(node => {
    const task = taskMap.get(node.task_id);
    return task && task.predecessors.length === 0;
  });

  startTasks.forEach(node => buildPath(node.task_id));

  return path;
}

/**
 * 计算关键路径持续时间
 */
function calculateCriticalPathDuration(criticalPath: string[], nodes: Map<string, CriticalPathNode>): number {
  return criticalPath.reduce((sum, taskId) => {
    const node = nodes.get(taskId);
    return sum + (node ? node.duration : 0);
  }, 0);
}

/**
 * 生成优化建议
 */
function generateOptimizationRecommendations(nodes: CriticalPathNode[], criticalPath: string[]) {
  const recommendations: Array<{
    type: 'resource_optimization' | 'schedule_compression' | 'risk_mitigation';
    description: string;
    impact: number;
    effort: number;
  }> = [];

  // 1. 资源优化建议
  const highFloatTasks = nodes.filter(node => node.total_float > 2 && !node.is_critical);
  if (highFloatTasks.length > 0) {
    recommendations.push({
      type: 'resource_optimization',
      description: `有${highFloatTasks.length}个任务具有较大浮动时间，可以调配资源到关键路径`,
      impact: 4,
      effort: 2
    });
  }

  // 2. 进度压缩建议
  if (criticalPath.length > 0) {
    const longCriticalTasks = criticalPath
      .map(id => nodes.find(n => n.task_id === id))
      .filter(node => node && node.duration > 5);

    if (longCriticalTasks.length > 0) {
      recommendations.push({
        type: 'schedule_compression',
        description: `关键路径上有${longCriticalTasks.length}个长时间任务，考虑快速跟进或赶工`,
        impact: 5,
        effort: 4
      });
    }
  }

  // 3. 风险缓解建议
  const criticalTaskCount = nodes.filter(node => node.is_critical).length;
  const totalTaskCount = nodes.length;
  const criticalRatio = criticalTaskCount / totalTaskCount;

  if (criticalRatio > 0.3) {
    recommendations.push({
      type: 'risk_mitigation',
      description: `关键任务比例较高(${(criticalRatio * 100).toFixed(1)}%)，建议增加缓冲时间和应急计划`,
      impact: 4,
      effort: 3
    });
  }

  // 4. 并行化建议
  const sequentialCritical = criticalPath.length;
  if (sequentialCritical > 5) {
    recommendations.push({
      type: 'schedule_compression',
      description: `关键路径较长(${sequentialCritical}个任务)，寻找并行执行机会`,
      impact: 3,
      effort: 3
    });
  }

  return recommendations;
}

/**
 * 计算进度压缩的影响
 */
export function calculateScheduleCompression(
  nodes: CriticalPathNode[],
  taskId: string,
  newDuration: number
): {
  newProjectDuration: number;
  timeSaved: number;
  affectedTasks: string[];
} {
  const targetNode = nodes.find(n => n.task_id === taskId);
  if (!targetNode || !targetNode.is_critical) {
    return {
      newProjectDuration: Math.max(...nodes.map(n => n.early_finish)),
      timeSaved: 0,
      affectedTasks: []
    };
  }

  const durationChange = targetNode.duration - newDuration;
  const currentProjectDuration = Math.max(...nodes.map(n => n.early_finish));

  // 简化计算：假设关键路径上的时间节省直接影响项目时间
  const newProjectDuration = Math.max(0, currentProjectDuration - durationChange);
  const timeSaved = currentProjectDuration - newProjectDuration;

  // 找到受影响的后续任务
  const affectedTasks = nodes
    .filter(n => n.early_start >= targetNode.early_finish)
    .map(n => n.task_id);

  return {
    newProjectDuration,
    timeSaved,
    affectedTasks
  };
}

/**
 * 什么是关键路径 - 教育性函数
 */
export function explainCriticalPath(): {
  definition: string;
  importance: string[];
  keyMetrics: string[];
} {
  return {
    definition: "关键路径是项目网络图中从开始到结束耗时最长的路径，决定了项目的最短完成时间。关键路径上的任务没有浮动时间，任何延误都会直接影响项目完成日期。",
    importance: [
      "识别对项目进度最关键的任务",
      "确定项目的最短完成时间",
      "指导资源分配和管理重点",
      "制定进度压缩策略",
      "进行风险管理和应急规划"
    ],
    keyMetrics: [
      "早开始时间(ES) - 任务最早可以开始的时间",
      "早完成时间(EF) - 任务最早可以完成的时间",
      "晚开始时间(LS) - 任务最晚必须开始的时间",
      "晚完成时间(LF) - 任务最晚必须完成的时间",
      "总浮动时间(TF) - 任务可以延误而不影响项目的时间",
      "自由浮动时间(FF) - 任务可以延误而不影响后续任务的时间"
    ]
  };
}