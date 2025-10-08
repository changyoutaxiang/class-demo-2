import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MemoryCache, CacheKeys, CacheInvalidation } from './memory-cache';

describe('MemoryCache', () => {
  let cache: MemoryCache;

  beforeEach(() => {
    // 创建一个新的缓存实例，使用较短的清理间隔用于测试
    cache = new MemoryCache(5000, 10, 10000); // 5秒TTL, 最大10条, 10秒清理
  });

  afterEach(() => {
    cache.destroy();
  });

  describe('set 和 get', () => {
    it('应该能够设置和获取简单值', () => {
      cache.set('key1', 'value1');
      expect(cache.get('key1')).toBe('value1');
    });

    it('应该能够存储对象', () => {
      const obj = { id: 1, name: '测试' };
      cache.set('obj-key', obj);
      expect(cache.get('obj-key')).toEqual(obj);
    });

    it('应该能够存储数组', () => {
      const arr = [1, 2, 3, 'test'];
      cache.set('arr-key', arr);
      expect(cache.get('arr-key')).toEqual(arr);
    });

    it('不存在的键应该返回null', () => {
      expect(cache.get('non-existent')).toBeNull();
    });

    it('应该能够覆盖已存在的键', () => {
      cache.set('key', 'value1');
      cache.set('key', 'value2');
      expect(cache.get('key')).toBe('value2');
    });
  });

  describe('TTL 过期策略', () => {
    it('应该在TTL到期后返回null', async () => {
      vi.useFakeTimers();
      
      cache.set('temp-key', 'temp-value', 1000); // 1秒TTL
      expect(cache.get('temp-key')).toBe('temp-value');
      
      // 前进时间 1.5秒
      vi.advanceTimersByTime(1500);
      
      expect(cache.get('temp-key')).toBeNull();
      
      vi.useRealTimers();
    });

    it('使用自定义TTL应该覆盖默认TTL', async () => {
      vi.useFakeTimers();
      
      cache.set('key1', 'value1', 1000); // 自定义1秒
      cache.set('key2', 'value2'); // 使用默认5秒
      
      vi.advanceTimersByTime(1500);
      
      expect(cache.get('key1')).toBeNull();
      expect(cache.get('key2')).toBe('value2');
      
      vi.useRealTimers();
    });

    it('过期的条目应该被自动删除', async () => {
      vi.useFakeTimers();
      
      cache.set('expired', 'value', 100);
      expect(cache.size()).toBe(1);
      
      vi.advanceTimersByTime(200);
      cache.get('expired'); // 触发过期检查
      
      expect(cache.size()).toBe(0);
      
      vi.useRealTimers();
    });
  });

  describe('delete 和 deletePattern', () => {
    it('应该能够删除单个键', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      
      expect(cache.delete('key1')).toBe(true);
      expect(cache.get('key1')).toBeNull();
      expect(cache.get('key2')).toBe('value2');
    });

    it('删除不存在的键应该返回false', () => {
      expect(cache.delete('non-existent')).toBe(false);
    });

    it('应该能够根据字符串模式删除', () => {
      cache.set('user:1', 'data1');
      cache.set('user:2', 'data2');
      cache.set('project:1', 'data3');
      
      const deleted = cache.deletePattern('user:');
      
      expect(deleted).toBe(2);
      expect(cache.get('user:1')).toBeNull();
      expect(cache.get('user:2')).toBeNull();
      expect(cache.get('project:1')).toBe('data3');
    });

    it('应该能够根据正则表达式删除', () => {
      cache.set('test-1', 'v1');
      cache.set('test-2', 'v2');
      cache.set('other-1', 'v3');
      
      const deleted = cache.deletePattern(/^test-/);
      
      expect(deleted).toBe(2);
      expect(cache.get('test-1')).toBeNull();
      expect(cache.get('other-1')).toBe('v3');
    });

    it('invalidateByPrefix应该删除指定前缀的所有键', () => {
      cache.set('cache:projects:list', 'data1');
      cache.set('cache:projects:detail', 'data2');
      cache.set('cache:tasks:list', 'data3');
      
      const deleted = cache.invalidateByPrefix('cache:projects');
      
      expect(deleted).toBe(2);
      expect(cache.get('cache:projects:list')).toBeNull();
      expect(cache.get('cache:tasks:list')).toBe('data3');
    });
  });

  describe('has 方法', () => {
    it('存在的键应该返回true', () => {
      cache.set('key', 'value');
      expect(cache.has('key')).toBe(true);
    });

    it('不存在的键应该返回false', () => {
      expect(cache.has('non-existent')).toBe(false);
    });

    it('过期的键应该返回false', async () => {
      vi.useFakeTimers();
      
      cache.set('temp', 'value', 100);
      expect(cache.has('temp')).toBe(true);
      
      vi.advanceTimersByTime(200);
      expect(cache.has('temp')).toBe(false);
      
      vi.useRealTimers();
    });
  });

  describe('clear 和 size', () => {
    it('clear应该删除所有缓存', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.set('key3', 'value3');
      
      expect(cache.size()).toBe(3);
      
      cache.clear();
      
      expect(cache.size()).toBe(0);
      expect(cache.get('key1')).toBeNull();
    });

    it('size应该返回当前缓存数量', () => {
      expect(cache.size()).toBe(0);
      
      cache.set('k1', 'v1');
      expect(cache.size()).toBe(1);
      
      cache.set('k2', 'v2');
      expect(cache.size()).toBe(2);
      
      cache.delete('k1');
      expect(cache.size()).toBe(1);
    });
  });

  describe('最大容量限制', () => {
    it('达到最大容量时应该删除最旧的条目', () => {
      // 缓存容量为10
      for (let i = 0; i < 12; i++) {
        cache.set(`key${i}`, `value${i}`);
      }
      
      expect(cache.size()).toBe(10);
      expect(cache.get('key0')).toBeNull(); // 最旧的被删除
      expect(cache.get('key1')).toBeNull();
      expect(cache.get('key11')).toBe('value11'); // 最新的保留
    });
  });

  describe('keys 方法', () => {
    it('应该返回所有缓存键', () => {
      cache.set('a', '1');
      cache.set('b', '2');
      cache.set('c', '3');
      
      const keys = cache.keys();
      
      expect(keys).toHaveLength(3);
      expect(keys).toContain('a');
      expect(keys).toContain('b');
      expect(keys).toContain('c');
    });

    it('空缓存应该返回空数组', () => {
      expect(cache.keys()).toEqual([]);
    });
  });

  describe('stats 方法', () => {
    it('应该返回缓存统计信息', () => {
      cache.set('k1', 'v1');
      cache.set('k2', 'v2');
      
      const stats = cache.stats();
      
      expect(stats.size).toBe(2);
      expect(stats.maxSize).toBe(10);
      expect(stats.keys).toHaveLength(2);
      expect(stats).toHaveProperty('hitRate');
    });

    it('getStats应该返回简化统计', () => {
      cache.set('k1', 'v1');
      
      const stats = cache.getStats();
      
      expect(stats.size).toBe(1);
      expect(stats).toHaveProperty('hitRate');
    });
  });

  describe('自动清理过期缓存', () => {
    it('过期的条目在get时会被删除', () => {
      vi.useFakeTimers();
      
      // 设置会过期的缓存
      cache.set('expire1', 'v1', 100);
      cache.set('expire2', 'v2', 200);
      cache.set('keep', 'v3', 10000);
      
      expect(cache.size()).toBe(3);
      
      // 前进时间使expire1和expire2过期
      vi.advanceTimersByTime(250);
      
      // get操作会检查过期并删除
      expect(cache.get('expire1')).toBeNull();
      expect(cache.get('expire2')).toBeNull();
      
      // keep还未过期
      expect(cache.get('keep')).toBe('v3');
      expect(cache.size()).toBe(1); // 只剩keep
      
      vi.useRealTimers();
    });
  });
});

describe('CacheKeys 生成器', () => {
  it('应该生成一致的项目列表缓存键', () => {
    const key1 = CacheKeys.projects.list('user1', 'group1', 'active', 'high');
    const key2 = CacheKeys.projects.list('user1', 'group1', 'active', 'high');
    
    expect(key1).toBe(key2);
    expect(key1).toContain('user1');
    expect(key1).toContain('group1');
  });

  it('相同参数应该生成相同的键', () => {
    expect(CacheKeys.projects.detail('proj-123')).toBe(
      CacheKeys.projects.detail('proj-123')
    );
  });

  it('不同参数应该生成不同的键', () => {
    const key1 = CacheKeys.tasks.list('proj1', 'todo');
    const key2 = CacheKeys.tasks.list('proj2', 'todo');
    
    expect(key1).not.toBe(key2);
  });

  it('应该处理可选参数', () => {
    const key1 = CacheKeys.tasks.list();
    const key2 = CacheKeys.tasks.list('proj1');
    
    expect(key1).toContain('all');
    expect(key2).toContain('proj1');
  });
});

describe('CacheInvalidation 缓存失效', () => {
  // 注意: CacheInvalidation使用全局单例，所以这些测试验证全局行为
  // 我们需要使用导入的全局cache进行测试
  
  it('应该提供项目缓存失效功能', () => {
    // 验证函数存在且可调用
    expect(CacheInvalidation.invalidateProject).toBeDefined();
    expect(typeof CacheInvalidation.invalidateProject).toBe('function');
    
    // 调用不应该抛出错误
    expect(() => {
      CacheInvalidation.invalidateProject('proj1', 'user1');
    }).not.toThrow();
  });

  it('应该提供任务缓存失效功能', () => {
    expect(CacheInvalidation.invalidateTask).toBeDefined();
    expect(typeof CacheInvalidation.invalidateTask).toBe('function');
    
    expect(() => {
      CacheInvalidation.invalidateTask('task1', 'proj1');
    }).not.toThrow();
  });

  it('应该提供笔记本缓存失效功能', () => {
    expect(CacheInvalidation.invalidateNotebook).toBeDefined();
    expect(typeof CacheInvalidation.invalidateNotebook).toBe('function');
    
    expect(() => {
      CacheInvalidation.invalidateNotebook('nb1', 'user1');
    }).not.toThrow();
  });

  it('应该提供用户缓存失效功能', () => {
    expect(CacheInvalidation.invalidateUser).toBeDefined();
    expect(typeof CacheInvalidation.invalidateUser).toBe('function');
    
    expect(() => {
      CacheInvalidation.invalidateUser('user1');
    }).not.toThrow();
  });
});
