/**
 * 甘特图进度计算工具
 * 
 * 提供轻量级的实际进度 vs 计划进度对比功能
 */

import { differenceInDays } from 'date-fns';

/**
 * 进度健康度状态
 */
export type ProgressHealth = 'healthy' | 'warning' | 'at-risk';

/**
 * 进度对比结果
 */
export interface ProgressComparison {
  actualProgress: number;      // 实际进度（0-100）
  plannedProgress: number;      // 计划进度（0-100）
  deviation: number;            // 偏差（实际-计划，正值表示提前）
  health: ProgressHealth;       // 健康度状态
}

/**
 * 计算任务的计划进度（基于时间）
 * 
 * @param startDate - 任务开始日期
 * @param endDate - 任务结束日期
 * @param currentDate - 当前日期（默认为今天）
 * @returns 计划进度百分比（0-100）
 */
export function calculatePlannedProgress(
  startDate: Date,
  endDate: Date,
  currentDate: Date = new Date()
): number {
  // 任务尚未开始
  if (currentDate < startDate) {
    return 0;
  }

  // 任务已结束
  if (currentDate >= endDate) {
    return 100;
  }

  // 计算时间进度
  const totalDuration = differenceInDays(endDate, startDate);
  const elapsed = differenceInDays(currentDate, startDate);

  if (totalDuration <= 0) {
    return 100; // 防止除零错误
  }

  const progress = (elapsed / totalDuration) * 100;
  return Math.max(0, Math.min(100, Math.round(progress)));
}

/**
 * 获取进度健康度
 * 
 * @param actualProgress - 实际进度（0-100）
 * @param plannedProgress - 计划进度（0-100）
 * @returns 健康度状态
 */
export function getProgressHealth(
  actualProgress: number,
  plannedProgress: number
): ProgressHealth {
  const deviation = actualProgress - plannedProgress;

  // 健康：实际进度 >= 计划进度（按计划或提前）
  if (deviation >= 0) {
    return 'healthy';
  }

  // 风险：落后超过 10%
  if (Math.abs(deviation) > 10) {
    return 'at-risk';
  }

  // 警告：落后 0-10%
  return 'warning';
}

/**
 * 计算完整的进度对比
 * 
 * @param task - 任务对象（需包含 start, end, progress 字段）
 * @param currentDate - 当前日期（默认为今天）
 * @returns 进度对比结果
 */
export function compareProgress(task: {
  start: Date;
  end: Date;
  progress: number;
}, currentDate: Date = new Date()): ProgressComparison {
  const actualProgress = task.progress || 0;
  const plannedProgress = calculatePlannedProgress(
    task.start,
    task.end,
    currentDate
  );
  const deviation = actualProgress - plannedProgress;
  const health = getProgressHealth(actualProgress, plannedProgress);

  return {
    actualProgress,
    plannedProgress,
    deviation,
    health,
  };
}

/**
 * 格式化进度标签
 * 
 * @param actualProgress - 实际进度
 * @param plannedProgress - 计划进度
 * @returns 格式化的标签字符串（如："45%/60%"）
 */
export function formatProgressLabel(
  actualProgress: number,
  plannedProgress: number
): string {
  return `${actualProgress}%/${plannedProgress}%`;
}

/**
 * 获取健康度的颜色样式
 * 
 * @param health - 健康度状态
 * @returns Tailwind CSS 类名
 */
export function getHealthColorClass(health: ProgressHealth): string {
  switch (health) {
    case 'healthy':
      return 'border-emerald-400/60 ring-emerald-400/30';
    case 'warning':
      return 'border-amber-400/60 ring-amber-400/30';
    case 'at-risk':
      return 'border-rose-400/60 ring-rose-400/30';
  }
}

/**
 * 获取健康度图标
 * 
 * @param health - 健康度状态
 * @returns Emoji 图标
 */
export function getHealthIcon(health: ProgressHealth): string {
  switch (health) {
    case 'healthy':
      return '🟢';
    case 'warning':
      return '🟡';
    case 'at-risk':
      return '🔴';
  }
}

/**
 * 获取健康度文字描述
 * 
 * @param health - 健康度状态
 * @returns 中文描述
 */
export function getHealthLabel(health: ProgressHealth): string {
  switch (health) {
    case 'healthy':
      return '按计划进行';
    case 'warning':
      return '轻微延迟';
    case 'at-risk':
      return '严重延迟';
  }
}

/**
 * 计算项目整体进度
 * 
 * @param tasks - 任务列表
 * @returns 整体进度对比
 */
export function calculateProjectProgress(tasks: Array<{
  start: Date;
  end: Date;
  progress: number;
  status?: string | null;
}>): ProgressComparison {
  if (tasks.length === 0) {
    return {
      actualProgress: 0,
      plannedProgress: 0,
      deviation: 0,
      health: 'healthy',
    };
  }

  // 计算所有任务的平均进度
  const totalActual = tasks.reduce((sum, task) => sum + (task.progress || 0), 0);
  const actualProgress = Math.round(totalActual / tasks.length);

  const totalPlanned = tasks.reduce((sum, task) => {
    const planned = calculatePlannedProgress(task.start, task.end);
    return sum + planned;
  }, 0);
  const plannedProgress = Math.round(totalPlanned / tasks.length);

  const deviation = actualProgress - plannedProgress;
  const health = getProgressHealth(actualProgress, plannedProgress);

  return {
    actualProgress,
    plannedProgress,
    deviation,
    health,
  };
}
