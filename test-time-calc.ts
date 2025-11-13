// 测试时间计算逻辑
import { calculateTimeRange, calculateTaskPosition, calculateTodayPosition, GanttTask } from './lib/utils/gantt-time-utils';

// 模拟当前时间（2025年11月）
const mockTasks: GanttTask[] = [
  {
    id: '1',
    name: '当前任务',
    start_date: '2025-11-01',
    due_date: '2025-11-15',
    status: 'in_progress'
  },
  {
    id: '2',
    name: '下个月任务',
    start_date: '2025-12-01',
    due_date: '2025-12-15',
    status: 'todo'
  }
];

console.log('=== 时间范围计算测试 ===');
const timeRange = calculateTimeRange(mockTasks);
console.log('时间范围:');
console.log('开始:', timeRange.start.toISOString());
console.log('结束:', timeRange.end.toISOString());
console.log('总天数:', timeRange.totalDays);

console.log('\n=== 任务位置计算测试 ===');
mockTasks.forEach(task => {
  const position = calculateTaskPosition(task, timeRange);
  console.log(`\n任务: ${task.name}`);
  console.log(`开始日期: ${task.start_date}`);
  console.log(`结束日期: ${task.due_date}`);
  console.log(`相对位置 (left): ${(position.left * 100).toFixed(2)}%`);
  console.log(`相对宽度 (width): ${(position.width * 100).toFixed(2)}%`);
});

console.log('\n=== 当前日期位置测试 ===');
const todayPos = calculateTodayPosition(timeRange);
console.log(`当前日期位置: ${(todayPos * 100).toFixed(2)}%`);