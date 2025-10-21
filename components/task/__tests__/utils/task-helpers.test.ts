/**
 * task-helpers.ts 工具函数测试
 *
 * 测试覆盖:
 * - getStatusName - 获取任务状态显示名称
 * - getStatusColor - 获取任务状态颜色类名
 * - isTaskOverdue - 检查任务是否逾期
 * - getTaskRemainingDays - 计算任务剩余天数
 * - calculateSubtaskStats - 计算子任务统计信息
 * - formatRelativeDate - 格式化相对时间
 * - formatHours - 格式化工时显示
 * - TASK_STATUS_OPTIONS - 任务状态选项常量
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getStatusName,
  getStatusColor,
  isTaskOverdue,
  getTaskRemainingDays,
  calculateSubtaskStats,
  formatRelativeDate,
  formatHours,
  TASK_STATUS_OPTIONS,
} from '../../utils/task-helpers';
import type { Task, TaskStatus, Subtask } from '../../types';

describe('task-helpers', () => {
  describe('getStatusName', () => {
    it('应该返回正确的状态名称', () => {
      expect(getStatusName('planning')).toBe('规划中');
      expect(getStatusName('todo')).toBe('待办');
      expect(getStatusName('in_progress')).toBe('进行中');
      expect(getStatusName('done')).toBe('已完成');
      expect(getStatusName('blocked')).toBe('阻塞');
      expect(getStatusName('pending')).toBe('暂停');
      expect(getStatusName('cancelled')).toBe('已取消');
    });

    it('应该对未知状态返回"未知"', () => {
      expect(getStatusName('unknown' as TaskStatus)).toBe('未知');
    });
  });

  describe('getStatusColor', () => {
    it('应该返回正确的状态颜色类名', () => {
      expect(getStatusColor('planning')).toBe('bg-blue-500 text-white');
      expect(getStatusColor('todo')).toBe('bg-gray-500 text-white');
      expect(getStatusColor('in_progress')).toBe('bg-yellow-500 text-black');
      expect(getStatusColor('done')).toBe('bg-green-500 text-white');
      expect(getStatusColor('blocked')).toBe('bg-red-500 text-white');
      expect(getStatusColor('pending')).toBe('bg-orange-500 text-white');
      expect(getStatusColor('cancelled')).toBe('bg-gray-400 text-white');
    });

    it('应该对未知状态返回默认颜色', () => {
      expect(getStatusColor('unknown' as TaskStatus)).toBe('bg-gray-500 text-white');
    });
  });

  describe('isTaskOverdue', () => {
    beforeEach(() => {
      // Mock 当前时间为 2025-10-21 12:00:00
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2025-10-21T12:00:00'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('应该正确判断任务逾期', () => {
      const overdueTask = {
        id: '1',
        due_date: '2025-10-20', // 昨天
        status: 'in_progress',
      } as Task;

      expect(isTaskOverdue(overdueTask)).toBe(true);
    });

    it('应该正确判断任务未逾期', () => {
      const futureTask = {
        id: '1',
        due_date: '2025-10-22', // 明天
        status: 'in_progress',
      } as Task;

      expect(isTaskOverdue(futureTask)).toBe(false);
    });

    it('没有截止日期的任务不应该算逾期', () => {
      const taskWithoutDueDate = {
        id: '1',
        due_date: null,
        status: 'in_progress',
      } as Task;

      expect(isTaskOverdue(taskWithoutDueDate)).toBe(false);
    });

    it('已完成的任务不应该算逾期(即使过期了)', () => {
      const completedTask = {
        id: '1',
        due_date: '2025-10-20', // 昨天
        status: 'done',
      } as Task;

      expect(isTaskOverdue(completedTask)).toBe(false);
    });

    it('已取消的任务不应该算逾期', () => {
      const cancelledTask = {
        id: '1',
        due_date: '2025-10-20', // 昨天
        status: 'cancelled',
      } as Task;

      expect(isTaskOverdue(cancelledTask)).toBe(false);
    });
  });

  describe('getTaskRemainingDays', () => {
    beforeEach(() => {
      // Mock 当前时间为 2025-10-21 12:00:00
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2025-10-21T12:00:00'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('应该返回正确的剩余天数', () => {
      const task = {
        id: '1',
        due_date: '2025-10-25', // 4天后
      } as Task;

      expect(getTaskRemainingDays(task)).toBe(4);
    });

    it('应该返回负数表示逾期天数', () => {
      const task = {
        id: '1',
        due_date: '2025-10-19', // 2天前
      } as Task;

      expect(getTaskRemainingDays(task)).toBe(-2);
    });

    it('没有截止日期应该返回 null', () => {
      const task = {
        id: '1',
        due_date: null,
      } as Task;

      expect(getTaskRemainingDays(task)).toBeNull();
    });

    it('今天到期应该返回 0 或 1(根据具体时间)', () => {
      const task = {
        id: '1',
        due_date: '2025-10-21', // 今天
      } as Task;

      const result = getTaskRemainingDays(task);
      expect(result).toBeGreaterThanOrEqual(-1);
      expect(result).toBeLessThanOrEqual(1);
    });
  });

  describe('calculateSubtaskStats', () => {
    it('应该正确计算空子任务列表的统计', () => {
      const stats = calculateSubtaskStats([]);

      expect(stats).toEqual({
        total: 0,
        completed: 0,
        in_progress: 0,
        todo: 0,
        completion_rate: 0,
      });
    });

    it('应该正确计算子任务统计信息', () => {
      const subtasks = [
        { id: '1', status: 'done' },
        { id: '2', status: 'done' },
        { id: '3', status: 'in_progress' },
        { id: '4', status: 'todo' },
        { id: '5', status: 'todo' },
      ] as Subtask[];

      const stats = calculateSubtaskStats(subtasks);

      expect(stats).toEqual({
        total: 5,
        completed: 2,
        in_progress: 1,
        todo: 2,
        completion_rate: 40, // 2/5 = 40%
      });
    });

    it('应该正确计算完成率(百分比)', () => {
      const subtasks = [
        { id: '1', status: 'done' },
        { id: '2', status: 'done' },
        { id: '3', status: 'done' },
        { id: '4', status: 'todo' },
      ] as Subtask[];

      const stats = calculateSubtaskStats(subtasks);

      expect(stats.completion_rate).toBe(75); // 3/4 = 75%
    });

    it('全部完成时完成率应该是 100%', () => {
      const subtasks = [
        { id: '1', status: 'done' },
        { id: '2', status: 'done' },
      ] as Subtask[];

      const stats = calculateSubtaskStats(subtasks);

      expect(stats.completion_rate).toBe(100);
    });

    it('完成率应该向下取整', () => {
      const subtasks = [
        { id: '1', status: 'done' },
        { id: '2', status: 'todo' },
        { id: '3', status: 'todo' },
      ] as Subtask[];

      const stats = calculateSubtaskStats(subtasks);

      // 1/3 = 33.333... 应该四舍五入为 33
      expect(stats.completion_rate).toBe(33);
    });
  });

  describe('formatRelativeDate', () => {
    beforeEach(() => {
      // Mock 当前时间为 2025-10-21 12:00:00
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2025-10-21T12:00:00'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('应该返回空字符串对于 null/undefined', () => {
      expect(formatRelativeDate(null)).toBe('');
      expect(formatRelativeDate(undefined)).toBe('');
    });

    it('应该返回"今天"对于今天的日期', () => {
      expect(formatRelativeDate('2025-10-21')).toBe('今天');
    });

    it('应该返回"昨天"对于昨天的日期', () => {
      expect(formatRelativeDate('2025-10-20')).toBe('昨天');
    });

    it('应该返回"明天"对于明天的日期', () => {
      expect(formatRelativeDate('2025-10-22')).toBe('明天');
    });

    it('应该返回"X天前"对于最近7天内', () => {
      expect(formatRelativeDate('2025-10-19')).toBe('2天前');
      expect(formatRelativeDate('2025-10-15')).toBe('6天前');
    });

    it('应该返回"X天后"对于未来7天内', () => {
      expect(formatRelativeDate('2025-10-23')).toBe('2天后');
      expect(formatRelativeDate('2025-10-27')).toBe('6天后');
    });

    it('应该返回完整日期对于超过7天的日期', () => {
      const result = formatRelativeDate('2025-10-10');
      expect(result).toMatch(/2025/);
      expect(result).toMatch(/10/);
    });
  });

  describe('formatHours', () => {
    it('应该返回"0小时"对于 null/undefined', () => {
      expect(formatHours(null)).toBe('0小时');
      expect(formatHours(undefined)).toBe('0小时');
    });

    it('应该返回"0小时"对于 0', () => {
      expect(formatHours(0)).toBe('0小时');
    });

    it('应该正确格式化小于1小时的工时(转为分钟)', () => {
      expect(formatHours(0.5)).toBe('30分钟');
      expect(formatHours(0.25)).toBe('15分钟');
      expect(formatHours(0.75)).toBe('45分钟');
    });

    it('应该正确格式化小时数', () => {
      expect(formatHours(1)).toBe('1小时');
      expect(formatHours(2)).toBe('2小时');
      expect(formatHours(8)).toBe('8小时');
      expect(formatHours(24)).toBe('24小时');
    });

    it('应该处理小数小时(>= 1)', () => {
      expect(formatHours(1.5)).toBe('1.5小时');
      expect(formatHours(2.75)).toBe('2.75小时');
    });
  });

  describe('TASK_STATUS_OPTIONS', () => {
    it('应该包含所有任务状态选项', () => {
      expect(TASK_STATUS_OPTIONS).toHaveLength(7);

      const values = TASK_STATUS_OPTIONS.map((opt) => opt.value);
      expect(values).toContain('planning');
      expect(values).toContain('todo');
      expect(values).toContain('in_progress');
      expect(values).toContain('done');
      expect(values).toContain('blocked');
      expect(values).toContain('pending');
      expect(values).toContain('cancelled');
    });

    it('每个选项应该有 value, label, color 字段', () => {
      TASK_STATUS_OPTIONS.forEach((option) => {
        expect(option).toHaveProperty('value');
        expect(option).toHaveProperty('label');
        expect(option).toHaveProperty('color');

        expect(typeof option.value).toBe('string');
        expect(typeof option.label).toBe('string');
        expect(typeof option.color).toBe('string');
      });
    });

    it('label 应该与 getStatusName 返回值一致', () => {
      TASK_STATUS_OPTIONS.forEach((option) => {
        expect(option.label).toBe(getStatusName(option.value));
      });
    });

    it('color 应该包含在 getStatusColor 返回值中', () => {
      TASK_STATUS_OPTIONS.forEach((option) => {
        const fullColor = getStatusColor(option.value);
        expect(fullColor).toContain(option.color);
      });
    });
  });
});
