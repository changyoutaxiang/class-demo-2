/**
 * priority-helpers.ts 工具函数测试
 *
 * 测试覆盖:
 * - getPriorityName - 获取优先级显示名称
 * - getPriorityColor - 获取优先级颜色类名
 * - getPriorityValue - 获取优先级数值
 * - comparePriority - 比较两个优先级
 * - PRIORITY_OPTIONS - 优先级选项常量
 */

import { describe, it, expect } from 'vitest';
import {
  getPriorityName,
  getPriorityColor,
  getPriorityValue,
  comparePriority,
  PRIORITY_OPTIONS,
} from '../../utils/priority-helpers';
import type { Priority } from '../../types';

describe('priority-helpers', () => {
  describe('getPriorityName', () => {
    it('应该返回正确的优先级名称', () => {
      expect(getPriorityName('urgent')).toBe('紧急');
      expect(getPriorityName('high')).toBe('高');
      expect(getPriorityName('medium')).toBe('中');
      expect(getPriorityName('low')).toBe('低');
    });

    it('应该对未知优先级返回"未知"', () => {
      expect(getPriorityName('unknown' as Priority)).toBe('未知');
    });
  });

  describe('getPriorityColor', () => {
    it('应该返回正确的优先级颜色类名', () => {
      expect(getPriorityColor('urgent')).toBe('bg-red-500 text-white');
      expect(getPriorityColor('high')).toBe('bg-orange-500 text-white');
      expect(getPriorityColor('medium')).toBe('bg-yellow-500 text-black');
      expect(getPriorityColor('low')).toBe('bg-green-500 text-white');
    });

    it('应该对未知优先级返回默认颜色', () => {
      expect(getPriorityColor('unknown' as Priority)).toBe('bg-gray-500 text-white');
    });

    it('颜色类名应该包含 bg- 和 text- 前缀', () => {
      const colors = ['urgent', 'high', 'medium', 'low'] as Priority[];
      colors.forEach((priority) => {
        const color = getPriorityColor(priority);
        expect(color).toMatch(/bg-/);
        expect(color).toMatch(/text-/);
      });
    });
  });

  describe('getPriorityValue', () => {
    it('应该返回正确的优先级数值', () => {
      expect(getPriorityValue('urgent')).toBe(4);
      expect(getPriorityValue('high')).toBe(3);
      expect(getPriorityValue('medium')).toBe(2);
      expect(getPriorityValue('low')).toBe(1);
    });

    it('应该对未知优先级返回 0', () => {
      expect(getPriorityValue('unknown' as Priority)).toBe(0);
    });

    it('优先级数值应该按紧急程度递减', () => {
      expect(getPriorityValue('urgent')).toBeGreaterThan(getPriorityValue('high'));
      expect(getPriorityValue('high')).toBeGreaterThan(getPriorityValue('medium'));
      expect(getPriorityValue('medium')).toBeGreaterThan(getPriorityValue('low'));
    });
  });

  describe('comparePriority', () => {
    it('应该正确比较优先级大小', () => {
      // urgent > high
      expect(comparePriority('urgent', 'high')).toBeGreaterThan(0);

      // high > medium
      expect(comparePriority('high', 'medium')).toBeGreaterThan(0);

      // medium > low
      expect(comparePriority('medium', 'low')).toBeGreaterThan(0);

      // low < urgent
      expect(comparePriority('low', 'urgent')).toBeLessThan(0);
    });

    it('应该正确判断优先级相等', () => {
      expect(comparePriority('urgent', 'urgent')).toBe(0);
      expect(comparePriority('high', 'high')).toBe(0);
      expect(comparePriority('medium', 'medium')).toBe(0);
      expect(comparePriority('low', 'low')).toBe(0);
    });

    it('可以用于数组排序', () => {
      const priorities: Priority[] = ['low', 'urgent', 'medium', 'high'];
      const sorted = [...priorities].sort(comparePriority);

      // 应该按从低到高排序
      expect(sorted).toEqual(['low', 'medium', 'high', 'urgent']);
    });

    it('可以用于降序排序', () => {
      const priorities: Priority[] = ['low', 'urgent', 'medium', 'high'];
      const sorted = [...priorities].sort((a, b) => comparePriority(b, a));

      // 应该按从高到低排序
      expect(sorted).toEqual(['urgent', 'high', 'medium', 'low']);
    });
  });

  describe('PRIORITY_OPTIONS', () => {
    it('应该包含所有优先级选项', () => {
      expect(PRIORITY_OPTIONS).toHaveLength(4);

      const values = PRIORITY_OPTIONS.map((opt) => opt.value);
      expect(values).toContain('urgent');
      expect(values).toContain('high');
      expect(values).toContain('medium');
      expect(values).toContain('low');
    });

    it('每个选项应该有 value, label, color 字段', () => {
      PRIORITY_OPTIONS.forEach((option) => {
        expect(option).toHaveProperty('value');
        expect(option).toHaveProperty('label');
        expect(option).toHaveProperty('color');

        expect(typeof option.value).toBe('string');
        expect(typeof option.label).toBe('string');
        expect(typeof option.color).toBe('string');
      });
    });

    it('label 应该与 getPriorityName 返回值一致', () => {
      PRIORITY_OPTIONS.forEach((option) => {
        expect(option.label).toBe(getPriorityName(option.value));
      });
    });

    it('color 应该包含在 getPriorityColor 返回值中', () => {
      PRIORITY_OPTIONS.forEach((option) => {
        const fullColor = getPriorityColor(option.value);
        expect(fullColor).toContain(option.color);
      });
    });

    it('应该按紧急程度排序(urgent -> high -> medium -> low)', () => {
      const values = PRIORITY_OPTIONS.map((opt) => opt.value);
      expect(values).toEqual(['urgent', 'high', 'medium', 'low']);
    });
  });

  describe('边缘情况', () => {
    it('所有函数都应该能处理 null/undefined', () => {
      // @ts-expect-error 测试边缘情况
      expect(getPriorityName(null)).toBe('未知');
      // @ts-expect-error 测试边缘情况
      expect(getPriorityName(undefined)).toBe('未知');

      // @ts-expect-error 测试边缘情况
      expect(getPriorityColor(null)).toBe('bg-gray-500 text-white');
      // @ts-expect-error 测试边缘情况
      expect(getPriorityColor(undefined)).toBe('bg-gray-500 text-white');

      // @ts-expect-error 测试边缘情况
      expect(getPriorityValue(null)).toBe(0);
      // @ts-expect-error 测试边缘情况
      expect(getPriorityValue(undefined)).toBe(0);
    });

    it('空字符串应该返回默认值', () => {
      // @ts-expect-error 测试边缘情况
      expect(getPriorityName('')).toBe('未知');
      // @ts-expect-error 测试边缘情况
      expect(getPriorityColor('')).toBe('bg-gray-500 text-white');
      // @ts-expect-error 测试边缘情况
      expect(getPriorityValue('')).toBe(0);
    });
  });
});
