/**
 * 项目基线管理
 * 用于保存和比较项目计划与实际执行的差异
 */

import { Task, Subtask } from '@/types';

export interface BaselineSnapshot {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  createdBy: string;
  projectId: string;
  tasks: BaselineTask[];
  subtasks: BaselineSubtask[];
}

export interface BaselineTask {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  estimatedHours?: number;
  progress: number;
}

export interface BaselineSubtask {
  id: string;
  taskId: string;
  name: string;
  startDate?: string;
  endDate?: string;
  estimatedHours?: number;
  progress: number;
}

export interface BaselineComparison {
  taskId: string;
  name: string;
  type: 'task' | 'subtask';
  baseline: {
    startDate?: string;
    endDate?: string;
    estimatedHours?: number;
    progress: number;
  };
  current: {
    startDate?: string;
    endDate?: string;
    estimatedHours?: number;
    progress: number;
    status: string;
  };
  variance: {
    startDays: number; // 开始时间偏差（天）
    endDays: number; // 结束时间偏差（天）
    hoursDiff: number; // 工时偏差
    progressDiff: number; // 进度偏差
  };
  status: 'ahead' | 'on_track' | 'behind' | 'at_risk';
}

/**
 * 创建项目基线快照
 */
export function createBaseline(
  projectId: string,
  name: string,
  tasks: Task[],
  subtasks: Subtask[],
  description?: string,
  createdBy: string = 'System'
): BaselineSnapshot {
  const baseline: BaselineSnapshot = {
    id: `baseline_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    name,
    description,
    createdAt: new Date().toISOString(),
    createdBy,
    projectId,
    tasks: tasks.map(task => ({
      id: task.id,
      name: task.name,
      startDate: task.start_date,
      endDate: task.due_date,
      estimatedHours: task.estimated_hours,
      progress: calculateTaskProgress(task)
    })),
    subtasks: subtasks.map(subtask => ({
      id: subtask.id,
      taskId: subtask.task_id,
      name: subtask.name,
      startDate: subtask.start_date,
      endDate: subtask.due_date,
      estimatedHours: subtask.estimated_hours,
      progress: calculateSubtaskProgress(subtask)
    }))
  };

  return baseline;
}

/**
 * 计算任务进度
 */
function calculateTaskProgress(task: Task): number {
  switch (task.status) {
    case 'done':
      return 100;
    case 'in_progress':
      return 50; // 可以根据实际情况调整
    case 'todo':
      return 10;
    case 'planning':
      return 0;
    default:
      return 0;
  }
}

/**
 * 计算子任务进度
 */
function calculateSubtaskProgress(subtask: Subtask): number {
  switch (subtask.status) {
    case 'done':
      return 100;
    case 'in_progress':
      return 50;
    case 'todo':
      return 10;
    case 'planning':
      return 0;
    default:
      return 0;
  }
}

/**
 * 比较当前状态与基线
 */
export function compareWithBaseline(
  baseline: BaselineSnapshot,
  currentTasks: Task[],
  currentSubtasks: Subtask[]
): BaselineComparison[] {
  const comparisons: BaselineComparison[] = [];

  // 比较任务
  baseline.tasks.forEach(baselineTask => {
    const currentTask = currentTasks.find(t => t.id === baselineTask.id);
    if (!currentTask) return;

    const comparison = createTaskComparison(baselineTask, currentTask);
    comparisons.push(comparison);
  });

  // 比较子任务
  baseline.subtasks.forEach(baselineSubtask => {
    const currentSubtask = currentSubtasks.find(s => s.id === baselineSubtask.id);
    if (!currentSubtask) return;

    const comparison = createSubtaskComparison(baselineSubtask, currentSubtask);
    comparisons.push(comparison);
  });

  return comparisons;
}

/**
 * 创建任务对比结果
 */
function createTaskComparison(
  baselineTask: BaselineTask,
  currentTask: Task
): BaselineComparison {
  const startDays = calculateDateDifference(
    baselineTask.startDate,
    currentTask.start_date
  );
  const endDays = calculateDateDifference(
    baselineTask.endDate,
    currentTask.due_date
  );
  const hoursDiff = (currentTask.estimated_hours || 0) - (baselineTask.estimatedHours || 0);
  const currentProgress = calculateTaskProgress(currentTask);
  const progressDiff = currentProgress - baselineTask.progress;

  const status = determineStatus(startDays, endDays, progressDiff, currentTask.status);

  return {
    taskId: baselineTask.id,
    name: baselineTask.name,
    type: 'task',
    baseline: {
      startDate: baselineTask.startDate,
      endDate: baselineTask.endDate,
      estimatedHours: baselineTask.estimatedHours,
      progress: baselineTask.progress
    },
    current: {
      startDate: currentTask.start_date,
      endDate: currentTask.due_date,
      estimatedHours: currentTask.estimated_hours,
      progress: currentProgress,
      status: currentTask.status
    },
    variance: {
      startDays,
      endDays,
      hoursDiff,
      progressDiff
    },
    status
  };
}

/**
 * 创建子任务对比结果
 */
function createSubtaskComparison(
  baselineSubtask: BaselineSubtask,
  currentSubtask: Subtask
): BaselineComparison {
  const startDays = calculateDateDifference(
    baselineSubtask.startDate,
    currentSubtask.start_date
  );
  const endDays = calculateDateDifference(
    baselineSubtask.endDate,
    currentSubtask.due_date
  );
  const hoursDiff = (currentSubtask.estimated_hours || 0) - (baselineSubtask.estimatedHours || 0);
  const currentProgress = calculateSubtaskProgress(currentSubtask);
  const progressDiff = currentProgress - baselineSubtask.progress;

  const status = determineStatus(startDays, endDays, progressDiff, currentSubtask.status);

  return {
    taskId: baselineSubtask.id,
    name: baselineSubtask.name,
    type: 'subtask',
    baseline: {
      startDate: baselineSubtask.startDate,
      endDate: baselineSubtask.endDate,
      estimatedHours: baselineSubtask.estimatedHours,
      progress: baselineSubtask.progress
    },
    current: {
      startDate: currentSubtask.start_date,
      endDate: currentSubtask.due_date,
      estimatedHours: currentSubtask.estimated_hours,
      progress: currentProgress,
      status: currentSubtask.status
    },
    variance: {
      startDays,
      endDays,
      hoursDiff,
      progressDiff
    },
    status
  };
}

/**
 * 计算日期差异（天数）
 */
function calculateDateDifference(baselineDate?: string, currentDate?: string): number {
  if (!baselineDate || !currentDate) return 0;

  const baseline = new Date(baselineDate);
  const current = new Date(currentDate);
  const diffTime = current.getTime() - baseline.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * 确定任务状态
 */
function determineStatus(
  startDays: number,
  endDays: number,
  progressDiff: number,
  currentStatus: string
): 'ahead' | 'on_track' | 'behind' | 'at_risk' {
  // 如果已完成且进度超前，则为超前
  if (currentStatus === 'done' && endDays < 0) {
    return 'ahead';
  }

  // 如果延期超过3天，则为延后
  if (endDays > 3) {
    return 'behind';
  }

  // 如果进度显著落后，则为风险
  if (progressDiff < -20) {
    return 'at_risk';
  }

  // 如果延期1-3天，则为风险
  if (endDays > 0) {
    return 'at_risk';
  }

  // 其他情况为按计划进行
  return 'on_track';
}

/**
 * 生成基线报告
 */
export function generateBaselineReport(
  baseline: BaselineSnapshot,
  comparisons: BaselineComparison[]
): {
  summary: {
    totalTasks: number;
    ahead: number;
    onTrack: number;
    behind: number;
    atRisk: number;
  };
  details: BaselineComparison[];
  recommendations: string[];
} {
  const summary = {
    totalTasks: comparisons.length,
    ahead: comparisons.filter(c => c.status === 'ahead').length,
    onTrack: comparisons.filter(c => c.status === 'on_track').length,
    behind: comparisons.filter(c => c.status === 'behind').length,
    atRisk: comparisons.filter(c => c.status === 'at_risk').length
  };

  const recommendations: string[] = [];

  if (summary.behind > 0) {
    recommendations.push(`${summary.behind}个任务已延后，需要立即采取行动`);
  }

  if (summary.atRisk > 0) {
    recommendations.push(`${summary.atRisk}个任务存在风险，建议密切关注`);
  }

  if (summary.behind + summary.atRisk > summary.totalTasks * 0.3) {
    recommendations.push('超过30%的任务偏离计划，建议重新评估项目范围');
  }

  if (summary.ahead > 0) {
    recommendations.push(`${summary.ahead}个任务超前完成，可考虑提前开始后续任务`);
  }

  return {
    summary,
    details: comparisons,
    recommendations
  };
}

/**
 * 保存基线到本地存储
 */
export function saveBaselineToStorage(baseline: BaselineSnapshot): void {
  const key = `baseline_${baseline.projectId}`;
  const baselines = getBaselinesFromStorage(baseline.projectId);
  baselines.push(baseline);
  localStorage.setItem(key, JSON.stringify(baselines));
}

/**
 * 从本地存储获取基线
 */
export function getBaselinesFromStorage(projectId: string): BaselineSnapshot[] {
  const key = `baseline_${projectId}`;
  const stored = localStorage.getItem(key);
  return stored ? JSON.parse(stored) : [];
}

/**
 * 删除基线
 */
export function deleteBaselineFromStorage(projectId: string, baselineId: string): void {
  const key = `baseline_${projectId}`;
  const baselines = getBaselinesFromStorage(projectId);
  const filtered = baselines.filter(b => b.id !== baselineId);
  localStorage.setItem(key, JSON.stringify(filtered));
}