/**
 * 甘特图数据过滤和预处理工具
 * 用于清理异常任务数据，确保合理的显示效果
 */

import { GanttTask } from './gantt-time-utils';

export interface GanttDataFilterOptions {
  /** 最小有效年份（默认：2020年） */
  minValidYear?: number;
  /** 最大有效年份（默认：当前年+5年） */
  maxValidYear?: number;
  /** 是否过滤异常时间（默认：true） */
  filterInvalidDates?: boolean;
  /** 是否限制时间跨度（默认：true） */
  limitTimeSpan?: boolean;
  /** 最大允许跨度（月数，默认：24个月） */
  maxTimeSpanMonths?: number;
}

/**
 * 默认过滤选项
 */
export const DEFAULT_FILTER_OPTIONS: GanttDataFilterOptions = {
  minValidYear: 2020,
  maxValidYear: new Date().getFullYear() + 5,
  filterInvalidDates: true,
  limitTimeSpan: true,
  maxTimeSpanMonths: 24
};

/**
 * 检查日期是否有效
 */
function isValidDate(date: Date): boolean {
  return !isNaN(date.getTime()) && date.getFullYear() >= 1970;
}

/**
 * 检查任务时间是否在合理范围内
 */
function isReasonableTimeRange(startDate: Date, endDate: Date, options: GanttDataFilterOptions): boolean {
  const { minValidYear, maxValidYear } = options;

  // 检查年份范围
  if (startDate.getFullYear() < minValidYear! || endDate.getFullYear() > maxValidYear!) {
    return false;
  }

  // 检查时间跨度（不超过2年）
  const timeSpan = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 30);
  if (options.limitTimeSpan && timeSpan > options.maxTimeSpanMonths!) {
    return false;
  }

  return true;
}

/**
 * 清理异常任务数据
 */
export function filterGanttTasks(tasks: GanttTask[], options: GanttDataFilterOptions = {}): {
  validTasks: GanttTask[];
  invalidTasks: GanttTask[];
  statistics: {
    total: number;
    valid: number;
    invalid: number;
    filteredReasons: Record<string, number>;
  };
} {
  const opts = { ...DEFAULT_FILTER_OPTIONS, ...options };
  const validTasks: GanttTask[] = [];
  const invalidTasks: GanttTask[] = [];
  const filteredReasons: Record<string, number> = {};

  tasks.forEach(task => {
    let isValid = true;
    let reason = '';

    // 检查任务数据完整性
    if (!task.start_date || !task.due_date) {
      isValid = false;
      reason = '缺少日期字段';
    } else {
      const startDate = new Date(task.start_date);
      const endDate = new Date(task.due_date);

      // 检查日期有效性
      if (!isValidDate(startDate) || !isValidDate(endDate)) {
        isValid = false;
        reason = '无效日期格式';
      }
      // 检查开始时间是否早于1970年（Unix时间戳起点）
      else if (startDate.getFullYear() < 1971) {
        isValid = false;
        reason = '开始时间过早（1970年问题）';
      }
      // 检查时间范围合理性
      else if (!isReasonableTimeRange(startDate, endDate, opts)) {
        isValid = false;
        reason = '时间范围超出合理界限';
      }
      // 检查结束时间是否早于开始时间
      else if (endDate < startDate) {
        isValid = false;
        reason = '结束时间早于开始时间';
      }
    }

    if (isValid) {
      validTasks.push(task);
    } else {
      invalidTasks.push(task);
      filteredReasons[reason] = (filteredReasons[reason] || 0) + 1;
    }
  });

  return {
    validTasks,
    invalidTasks,
    statistics: {
      total: tasks.length,
      valid: validTasks.length,
      invalid: invalidTasks.length,
      filteredReasons
    }
  };
}

/**
 * 修复异常任务数据
 * 对于轻微异常的数据，尝试自动修复而不是过滤掉
 */
export function fixGanttTasks(tasks: GanttTask[]): {
  fixedTasks: GanttTask[];
  unfixableTasks: GanttTask[];
  fixLog: Array<{
    taskId: string;
    taskName: string;
    issue: string;
    fix: string;
  }>;
} {
  const fixedTasks: GanttTask[] = [];
  const unfixableTasks: GanttTask[] = [];
  const fixLog: Array<{ taskId: string; taskName: string; issue: string; fix: string }> = [];
  const now = new Date();

  tasks.forEach(task => {
    let fixedTask = { ...task };
    let isFixable = true;
    const issues: string[] = [];
    const fixes: string[] = [];

    // 处理空日期
    if (!fixedTask.start_date || !fixedTask.due_date) {
      issues.push('缺少日期');

      if (!fixedTask.start_date && !fixedTask.due_date) {
        // 两个日期都缺失，设置为当前月
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

        fixedTask.start_date = currentMonthStart.toISOString().split('T')[0];
        fixedTask.due_date = currentMonthEnd.toISOString().split('T')[0];
        fixes.push('设置为当前月');
      } else if (!fixedTask.start_date) {
        // 只有开始日期缺失，从结束日期推算
        const endDate = new Date(fixedTask.due_date);
        const startDate = new Date(endDate);
        startDate.setDate(startDate.getDate() - 7); // 默认1周期限

        fixedTask.start_date = startDate.toISOString().split('T')[0];
        fixes.push('从结束日期推算开始日期');
      } else {
        // 只有结束日期缺失，从开始日期推算
        const startDate = new Date(fixedTask.start_date);
        const endDate = new Date(startDate);
        endDate.setDate(endDate.getDate() + 7); // 默认1周期限

        fixedTask.due_date = endDate.toISOString().split('T')[0];
        fixes.push('从开始日期推算结束日期');
      }
    }

    // 处理1970年问题
    const startDate = new Date(fixedTask.start_date);
    if (startDate.getFullYear() < 1971) {
      issues.push('1970年问题');

      // 尝试修复为合理时间
      fixedTask.start_date = now.toISOString().split('T')[0];
      const endDate = new Date(now);
      endDate.setDate(endDate.getDate() + 7);
      fixedTask.due_date = endDate.toISOString().split('T')[0];

      fixes.push('修复1970年问题，设置为当前时间');
    }

    // 验证修复后的数据
    const finalStartDate = new Date(fixedTask.start_date);
    const finalEndDate = new Date(fixedTask.due_date);

    if (!isFixable || finalEndDate < finalStartDate) {
      unfixableTasks.push(task);
    } else {
      fixedTasks.push(fixedTask);
      if (issues.length > 0) {
        fixLog.push({
          taskId: task.id,
          taskName: task.name,
          issue: issues.join(', '),
          fix: fixes.join(', ')
        });
      }
    }
  });

  return {
    fixedTasks,
    unfixableTasks,
    fixLog
  };
}

/**
 * 获取数据质量报告
 */
export function getDataQualityReport(tasks: GanttTask[]) {
  const filterResult = filterGanttTasks(tasks);
  const fixResult = fixGanttTasks(filterResult.invalidTasks);

  return {
    originalCount: tasks.length,
    validCount: filterResult.validTasks.length,
    fixableCount: fixResult.fixedTasks.length,
    unfixableCount: fixResult.unfixableTasks.length,
    finalValidCount: filterResult.validTasks.length + fixResult.fixedTasks.length,
    qualityScore: ((filterResult.validTasks.length + fixResult.fixedTasks.length) / tasks.length) * 100,
    filterReasons: filterResult.statistics.filteredReasons,
    fixLog: fixResult.fixLog
  };
}