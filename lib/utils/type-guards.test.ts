/**
 * Type Guards 单元测试
 * 
 * 测试覆盖：
 * - 基础类型守卫
 * - 数据库类型守卫
 * - 数组类型守卫
 * - null/undefined 处理
 * - 验证结果类型守卫
 */

import { describe, it, expect } from 'vitest';
import {
  isDefined,
  isNullish,
  isString,
  isNonEmptyString,
  isNumber,
  isBoolean,
  isArray,
  isObject,
  hasId,
  isTask,
  isProject,
  taskHasProject,
  taskHasNoProject,
  filterDefined,
  isNonEmptyArray,
  withDefault,
  nullToUndefined,
  undefinedToNull,
  isValidationSuccess,
  isValidationError,
} from './type-guards';

describe('Type Guards', () => {
  describe('基础类型守卫', () => {
    describe('isDefined', () => {
      it('应该对非null非undefined值返回true', () => {
        expect(isDefined(0)).toBe(true);
        expect(isDefined('')).toBe(true);
        expect(isDefined(false)).toBe(true);
        expect(isDefined([])).toBe(true);
        expect(isDefined({})).toBe(true);
      });

      it('应该对null返回false', () => {
        expect(isDefined(null)).toBe(false);
      });

      it('应该对undefined返回false', () => {
        expect(isDefined(undefined)).toBe(false);
      });
    });

    describe('isNullish', () => {
      it('应该对null返回true', () => {
        expect(isNullish(null)).toBe(true);
      });

      it('应该对undefined返回true', () => {
        expect(isNullish(undefined)).toBe(true);
      });

      it('应该对其他值返回false', () => {
        expect(isNullish(0)).toBe(false);
        expect(isNullish('')).toBe(false);
        expect(isNullish(false)).toBe(false);
      });
    });

    describe('isString', () => {
      it('应该对字符串返回true', () => {
        expect(isString('hello')).toBe(true);
        expect(isString('')).toBe(true);
        expect(isString('123')).toBe(true);
      });

      it('应该对非字符串返回false', () => {
        expect(isString(123)).toBe(false);
        expect(isString(true)).toBe(false);
        expect(isString(null)).toBe(false);
        expect(isString(undefined)).toBe(false);
        expect(isString([])).toBe(false);
        expect(isString({})).toBe(false);
      });
    });

    describe('isNonEmptyString', () => {
      it('应该对非空字符串返回true', () => {
        expect(isNonEmptyString('hello')).toBe(true);
        expect(isNonEmptyString(' ')).toBe(true);
        expect(isNonEmptyString('123')).toBe(true);
      });

      it('应该对空字符串返回false', () => {
        expect(isNonEmptyString('')).toBe(false);
      });

      it('应该对非字符串返回false', () => {
        expect(isNonEmptyString(123)).toBe(false);
        expect(isNonEmptyString(null)).toBe(false);
      });
    });

    describe('isNumber', () => {
      it('应该对有效数字返回true', () => {
        expect(isNumber(0)).toBe(true);
        expect(isNumber(123)).toBe(true);
        expect(isNumber(-456)).toBe(true);
        expect(isNumber(3.14)).toBe(true);
      });

      it('应该对NaN返回false', () => {
        expect(isNumber(NaN)).toBe(false);
      });

      it('应该对非数字返回false', () => {
        expect(isNumber('123')).toBe(false);
        expect(isNumber(true)).toBe(false);
        expect(isNumber(null)).toBe(false);
      });
    });

    describe('isBoolean', () => {
      it('应该对布尔值返回true', () => {
        expect(isBoolean(true)).toBe(true);
        expect(isBoolean(false)).toBe(true);
      });

      it('应该对非布尔值返回false', () => {
        expect(isBoolean(1)).toBe(false);
        expect(isBoolean(0)).toBe(false);
        expect(isBoolean('true')).toBe(false);
        expect(isBoolean(null)).toBe(false);
      });
    });

    describe('isArray', () => {
      it('应该对数组返回true', () => {
        expect(isArray([])).toBe(true);
        expect(isArray([1, 2, 3])).toBe(true);
        expect(isArray(['a', 'b'])).toBe(true);
      });

      it('应该对非数组返回false', () => {
        expect(isArray({})).toBe(false);
        expect(isArray('array')).toBe(false);
        expect(isArray(null)).toBe(false);
      });
    });

    describe('isObject', () => {
      it('应该对普通对象返回true', () => {
        expect(isObject({})).toBe(true);
        expect(isObject({ key: 'value' })).toBe(true);
      });

      it('应该对null返回false', () => {
        expect(isObject(null)).toBe(false);
      });

      it('应该对数组返回false', () => {
        expect(isObject([])).toBe(false);
      });

      it('应该对基本类型返回false', () => {
        expect(isObject('string')).toBe(false);
        expect(isObject(123)).toBe(false);
        expect(isObject(true)).toBe(false);
      });
    });
  });

  describe('数据库类型守卫', () => {
    describe('hasId', () => {
      it('应该对有id字段的对象返回true', () => {
        expect(hasId({ id: '123' })).toBe(true);
        expect(hasId({ id: 'abc', name: 'test' })).toBe(true);
      });

      it('应该对没有id字段的对象返回false', () => {
        expect(hasId({})).toBe(false);
        expect(hasId({ name: 'test' })).toBe(false);
      });

      it('应该对id为空字符串的对象返回false', () => {
        expect(hasId({ id: '' })).toBe(false);
      });

      it('应该对非对象返回false', () => {
        expect(hasId(null)).toBe(false);
        expect(hasId('123')).toBe(false);
      });
    });

    describe('isTask', () => {
      it('应该对有效的Task对象返回true', () => {
        const task = {
          id: 'task-123',
          name: '任务名称',
          user_id: 'user-123',
          project_id: 'project-123'
        };
        expect(isTask(task)).toBe(true);
      });

      it('应该允许project_id为null', () => {
        const task = {
          id: 'task-123',
          name: '任务名称',
          user_id: 'user-123',
          project_id: null
        };
        expect(isTask(task)).toBe(true);
      });

      it('应该对缺少必需字段的对象返回false', () => {
        expect(isTask({ id: '123' })).toBe(false);
        expect(isTask({ id: '123', name: 'test' })).toBe(false);
      });

      it('应该对非对象返回false', () => {
        expect(isTask(null)).toBe(false);
        expect(isTask('task')).toBe(false);
      });
    });

    describe('isProject', () => {
      it('应该对有效的Project对象返回true', () => {
        const project = {
          id: 'project-123',
          name: '项目名称',
          user_id: 'user-123'
        };
        expect(isProject(project)).toBe(true);
      });

      it('应该对缺少必需字段的对象返回false', () => {
        expect(isProject({ id: '123' })).toBe(false);
        expect(isProject({ id: '123', name: 'test' })).toBe(false);
      });
    });

    describe('taskHasProject', () => {
      it('应该对有project_id的任务返回true', () => {
        const task = {
          id: 'task-123',
          name: '任务',
          user_id: 'user-123',
          project_id: 'project-123'
        } as any;
        expect(taskHasProject(task)).toBe(true);
      });

      it('应该对project_id为null的任务返回false', () => {
        const task = {
          id: 'task-123',
          name: '任务',
          user_id: 'user-123',
          project_id: null
        } as any;
        expect(taskHasProject(task)).toBe(false);
      });
    });

    describe('taskHasNoProject', () => {
      it('应该对project_id为null的任务返回true', () => {
        const task = {
          id: 'task-123',
          name: '任务',
          user_id: 'user-123',
          project_id: null
        } as any;
        expect(taskHasNoProject(task)).toBe(true);
      });

      it('应该对有project_id的任务返回false', () => {
        const task = {
          id: 'task-123',
          name: '任务',
          user_id: 'user-123',
          project_id: 'project-123'
        } as any;
        expect(taskHasNoProject(task)).toBe(false);
      });
    });
  });

  describe('数组类型守卫', () => {
    describe('filterDefined', () => {
      it('应该过滤掉null和undefined', () => {
        const arr = [1, null, 2, undefined, 3];
        const result = filterDefined(arr);
        
        expect(result).toEqual([1, 2, 3]);
      });

      it('应该保留0和空字符串', () => {
        const arr = [0, '', false, null, undefined];
        const result = filterDefined(arr);
        
        expect(result).toEqual([0, '', false]);
      });

      it('应该处理空数组', () => {
        expect(filterDefined([])).toEqual([]);
      });

      it('应该处理全是null的数组', () => {
        expect(filterDefined([null, null, undefined])).toEqual([]);
      });
    });

    describe('isNonEmptyArray', () => {
      it('应该对非空数组返回true', () => {
        expect(isNonEmptyArray([1])).toBe(true);
        expect(isNonEmptyArray([1, 2, 3])).toBe(true);
        expect(isNonEmptyArray(['a'])).toBe(true);
      });

      it('应该对空数组返回false', () => {
        expect(isNonEmptyArray([])).toBe(false);
      });

      it('应该对非数组返回false', () => {
        expect(isNonEmptyArray({})).toBe(false);
        expect(isNonEmptyArray(null)).toBe(false);
        expect(isNonEmptyArray('array')).toBe(false);
      });
    });
  });

  describe('null/undefined 处理', () => {
    describe('withDefault', () => {
      it('应该返回非null非undefined的值', () => {
        expect(withDefault(123, 0)).toBe(123);
        expect(withDefault('hello', 'default')).toBe('hello');
        expect(withDefault(false, true)).toBe(false);
        expect(withDefault(0, 100)).toBe(0);
      });

      it('应该对null返回默认值', () => {
        expect(withDefault(null, 'default')).toBe('default');
      });

      it('应该对undefined返回默认值', () => {
        expect(withDefault(undefined, 'default')).toBe('default');
      });
    });

    describe('nullToUndefined', () => {
      it('应该将null转换为undefined', () => {
        expect(nullToUndefined(null)).toBeUndefined();
      });

      it('应该保留非null值', () => {
        expect(nullToUndefined('value')).toBe('value');
        expect(nullToUndefined(123)).toBe(123);
        expect(nullToUndefined(0)).toBe(0);
      });

      it('应该保留undefined', () => {
        expect(nullToUndefined(undefined)).toBeUndefined();
      });
    });

    describe('undefinedToNull', () => {
      it('应该将undefined转换为null', () => {
        expect(undefinedToNull(undefined)).toBeNull();
      });

      it('应该保留非undefined值', () => {
        expect(undefinedToNull('value')).toBe('value');
        expect(undefinedToNull(123)).toBe(123);
        expect(undefinedToNull(0)).toBe(0);
      });

      it('应该保留null', () => {
        expect(undefinedToNull(null)).toBeNull();
      });
    });
  });

  describe('验证结果类型守卫', () => {
    describe('isValidationSuccess', () => {
      it('应该对成功的验证结果返回true', () => {
        const result = {
          success: true,
          data: { name: 'test' }
        };
        expect(isValidationSuccess(result)).toBe(true);
      });

      it('应该对失败的验证结果返回false', () => {
        const result = {
          success: false,
          errors: ['error1']
        };
        expect(isValidationSuccess(result)).toBe(false);
      });

      it('应该对没有data的成功结果返回false', () => {
        const result = {
          success: true
        };
        expect(isValidationSuccess(result)).toBe(false);
      });
    });

    describe('isValidationError', () => {
      it('应该对失败的验证结果返回true', () => {
        const result = {
          success: false,
          errors: ['error1', 'error2']
        };
        expect(isValidationError(result)).toBe(true);
      });

      it('应该对成功的验证结果返回false', () => {
        const result = {
          success: true,
          data: { name: 'test' }
        };
        expect(isValidationError(result)).toBe(false);
      });

      it('应该对没有errors的失败结果返回false', () => {
        const result = {
          success: false
        };
        expect(isValidationError(result)).toBe(false);
      });
    });
  });

  describe('边界情况', () => {
    it('应该正确处理特殊数字值', () => {
      expect(isNumber(Infinity)).toBe(true);
      expect(isNumber(-Infinity)).toBe(true);
      expect(isNumber(NaN)).toBe(false);
    });

    it('应该正确处理空字符串', () => {
      expect(isString('')).toBe(true);
      expect(isNonEmptyString('')).toBe(false);
    });

    it('应该正确处理空对象和空数组', () => {
      expect(isObject({})).toBe(true);
      expect(isArray([])).toBe(true);
      expect(isNonEmptyArray([])).toBe(false);
    });

    it('应该处理嵌套的null/undefined', () => {
      const arr = [[1, null], [undefined, 2]];
      expect(isArray(arr)).toBe(true);
      expect(arr.every(isArray)).toBe(true);
    });
  });

  describe('类型收窄效果', () => {
    it('isDefined应该正确收窄类型', () => {
      const value: string | null | undefined = 'test';
      if (isDefined(value)) {
        // TypeScript应该知道value是string类型
        expect(value.length).toBeGreaterThan(0);
      }
    });

    it('isNonEmptyString应该正确收窄类型', () => {
      const value: unknown = 'test';
      if (isNonEmptyString(value)) {
        // TypeScript应该知道value是string类型
        expect(value.toUpperCase()).toBe('TEST');
      }
    });

    it('isNumber应该正确收窄类型', () => {
      const value: unknown = 42;
      if (isNumber(value)) {
        // TypeScript应该知道value是number类型
        expect(value + 1).toBe(43);
      }
    });
  });
});
