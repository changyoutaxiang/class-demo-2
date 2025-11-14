/**
 * 简约甘特图时间计算工具函数
 * 提供时间范围计算、位置计算等基础功能
 */
const MS_PER_DAY = 24 * 60 * 60 * 1000;
function differenceInDays(a: Date, b: Date) { return Math.floor((a.getTime() - b.getTime()) / MS_PER_DAY); }
function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth() + 1, 0); }
function addMonths(d: Date, n: number) { return new Date(d.getFullYear(), d.getMonth() + n, d.getDate()); }
function subMonths(d: Date, n: number) { return new Date(d.getFullYear(), d.getMonth() - n, d.getDate()); }
function eachMonthOfInterval({ start, end }: { start: Date; end: Date; }) {
  const res: Date[] = [];
  let cur = startOfMonth(start);
  while (cur <= end) { res.push(cur); cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1); }
  return res;
}
function formatYYYYMM(d: Date) { const y = d.getFullYear(); const m = String(d.getMonth() + 1).padStart(2, '0'); return `${y}年${m}月`; }
function formatMMDD(d: Date) { const m = String(d.getMonth() + 1).padStart(2, '0'); const day = String(d.getDate()).padStart(2, '0'); return `${m}月${day}日`; }

export interface GanttTask {
  id: string;
  name: string;
  start_date: string; // ISO date string
  due_date: string;   // ISO date string
  status: 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';
  progress?: number;  // 0-100
  priority?: 'low' | 'medium' | 'high' | 'urgent';
}

export interface TimeRange {
  start: Date;
  end: Date;
  totalDays: number;
}

export interface MonthLabel {
  date: Date;
  label: string;
  position: number; // 0-1 相对位置
}

/**
 * 计算甘特图时间范围
 * 规则：以当前自然月为中轴，往前2个月，往后2个月
 * 如果项目时间超出这个范围，则以项目时间为准并扩展边界
 */
export function calculateTimeRange(tasks: GanttTask[]): TimeRange {
  const now = new Date();

  // 以当前自然月为中轴，往前2个月，往后2个月
  const currentMonthStart = startOfMonth(now);
  const currentMonthEnd = endOfMonth(now);

  const baseStart = subMonths(currentMonthStart, 2); // 往前2个月
  const baseEnd = addMonths(currentMonthEnd, 2);     // 往后2个月

  if (tasks.length === 0) {
    return {
      start: baseStart,
      end: baseEnd,
      totalDays: differenceInDays(baseEnd, baseStart)
    };
  }

  // 找出所有任务的最小开始日期和最大结束日期
  const startDates = tasks.map(task => new Date(task.start_date));
  const endDates = tasks.map(task => new Date(task.due_date));

  const minTaskStart = new Date(Math.min(...startDates.map(d => d.getTime())));
  const maxTaskEnd = new Date(Math.max(...endDates.map(d => d.getTime())));

  // 如果项目时间超出了基础范围，则扩展边界
  const finalStart = minTaskStart < baseStart ? minTaskStart : baseStart;
  const finalEnd = maxTaskEnd > baseEnd ? maxTaskEnd : baseEnd;

  return {
    start: finalStart,
    end: finalEnd,
    totalDays: differenceInDays(finalEnd, finalStart)
  };
}

/**
 * 计算月份标签列表
 * 用于时间轴顶部的月份显示
 */
export function calculateMonthLabels(timeRange: TimeRange): MonthLabel[] {
  const months = eachMonthOfInterval({
    start: timeRange.start,
    end: timeRange.end
  });

  return months.map(month => ({
    date: month,
    label: formatYYYYMM(month),
    position: differenceInDays(month, timeRange.start) / timeRange.totalDays
  }));
}

/**
 * 计算任务在时间轴中的位置和宽度
 * 返回相对位置（0-1）和宽度（0-1）
 */
export function calculateTaskPosition(
  task: GanttTask,
  timeRange: TimeRange
): { left: number; width: number } {
  const taskStart = new Date(task.start_date);
  const taskEnd = new Date(task.due_date);

  // 计算相对位置
  const startOffset = differenceInDays(taskStart, timeRange.start);
  const taskDuration = differenceInDays(taskEnd, taskStart) + 1; // 包含结束日期

  const left = startOffset / timeRange.totalDays;
  const width = taskDuration / timeRange.totalDays;

  return { left, width };
}

/**
 * 计算当前日期在时间轴中的位置
 */
export function calculateTodayPosition(timeRange: TimeRange): number {
  const now = new Date();
  const startOffset = differenceInDays(now, timeRange.start);
  return startOffset / timeRange.totalDays;
}

/**
 * 任务状态到颜色的映射
 * 遵循双维度设计：状态用背景色，优先级用装饰
 */
export function getStatusColor(status: GanttTask['status']): string {
  const colorMap = {
    todo: '#60a5fa',
    planning: '#60a5fa',
    blocked: '#60a5fa',
    pending: '#60a5fa',
    in_progress: '#10b981',
    done: '#6b7280'
  } as const;
  return colorMap[status] ?? colorMap.todo;
}

/**
 * 优先级装饰样式计算 - 适配深色主题
 */
export function getPriorityDecoration(priority?: GanttTask['priority']) {
  return {};
}

/**
 * 计算进度条样式
 */
export function getProgressStyle(progress?: number) {
  if (!progress || progress <= 0) return { display: 'none' };

  return {
    width: `${Math.min(100, Math.max(0, progress))}%`,
    height: '3px',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    position: 'absolute' as const,
    bottom: 0,
    left: 0,
    borderRadius: '0 0 6px 6px'
  };
}

/**
 * 格式化日期显示
 */
export function formatDateRange(startDate: string, endDate: string): string {
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${formatMMDD(start)} - ${String(end.getDate()).padStart(2, '0')}日`;
  } else {
    return `${formatMMDD(start)} - ${formatMMDD(end)}`;
  }
}
