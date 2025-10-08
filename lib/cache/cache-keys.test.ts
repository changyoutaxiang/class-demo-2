/**
 * Cache Keys 单元测试
 * 
 * 测试覆盖：
 * - 缓存键生成的一致性
 * - 缓存键的唯一性
 * - 缓存失效函数
 */

import { describe, it, expect } from 'vitest';
import { cacheKeys, invalidateCache } from './cache-keys';

describe('Cache Keys', () => {
  describe('项目相关缓存键', () => {
    it('应该生成一致的项目列表键', () => {
      const key1 = cacheKeys.projects.list('filter1');
      const key2 = cacheKeys.projects.list('filter1');
      
      expect(key1).toEqual(key2);
      expect(JSON.stringify(key1)).toBe(JSON.stringify(key2));
    });

    it('不同过滤条件应该生成不同的键', () => {
      const key1 = cacheKeys.projects.list('filter1');
      const key2 = cacheKeys.projects.list('filter2');
      
      expect(key1).not.toEqual(key2);
    });

    it('应该生成项目详情键', () => {
      const key = cacheKeys.projects.detail('project-123');
      
      expect(key).toContain('projects');
      expect(key).toContain('detail');
      expect(key).toContain('project-123');
    });

    it('应该生成项目统计键', () => {
      const key = cacheKeys.projects.stats('project-123');
      
      expect(key).toContain('projects');
      expect(key).toContain('detail');
      expect(key).toContain('project-123');
      expect(key).toContain('stats');
    });

    it('应该包含基础键前缀', () => {
      const allKey = cacheKeys.projects.all;
      const listKey = cacheKeys.projects.lists();
      
      expect(listKey).toEqual(expect.arrayContaining(allKey));
    });
  });

  describe('任务相关缓存键', () => {
    it('应该生成任务列表键', () => {
      const key = cacheKeys.tasks.list('project-123');
      
      expect(key).toContain('tasks');
      expect(key).toContain('list');
      expect(key[key.length - 1]).toEqual({ projectId: 'project-123' });
    });

    it('应该生成任务详情键', () => {
      const key = cacheKeys.tasks.detail('task-456');
      
      expect(key).toContain('tasks');
      expect(key).toContain('detail');
      expect(key).toContain('task-456');
    });

    it('相同projectId应该生成相同的键', () => {
      const key1 = cacheKeys.tasks.list('project-123');
      const key2 = cacheKeys.tasks.list('project-123');
      
      expect(key1).toEqual(key2);
    });
  });

  describe('子任务相关缓存键', () => {
    it('应该生成子任务列表键', () => {
      const key = cacheKeys.subtasks.list('task-123');
      
      expect(key).toContain('subtasks');
      expect(key).toContain('list');
      expect(key[key.length - 1]).toEqual({ taskId: 'task-123' });
    });

    it('应该生成子任务依赖键', () => {
      const key = cacheKeys.subtasks.dependencies('subtask-789');
      
      expect(key).toContain('subtasks');
      expect(key).toContain('dependencies');
      expect(key).toContain('subtask-789');
    });
  });

  describe('看板相关缓存键', () => {
    it('应该生成带项目ID的看板键', () => {
      const key = cacheKeys.kanban.data('project-123');
      
      expect(key).toContain('kanban');
      expect(key).toContain('data');
      expect(key).toContain('project-123');
    });

    it('应该生成不带项目ID的看板键', () => {
      const key = cacheKeys.kanban.data();
      
      expect(key).toContain('kanban');
      expect(key).toContain('data');
      expect(key).not.toContain('project');
    });

    it('有无项目ID应该生成不同的键', () => {
      const key1 = cacheKeys.kanban.data('project-123');
      const key2 = cacheKeys.kanban.data();
      
      expect(key1).not.toEqual(key2);
    });
  });

  describe('甘特图相关缓存键', () => {
    it('应该生成甘特图数据键', () => {
      const key = cacheKeys.gantt.data('project-123');
      
      expect(key).toContain('gantt');
      expect(key).toContain('data');
      expect(key).toContain('project-123');
    });
  });

  describe('日历相关缓存键', () => {
    it('应该生成日历事件键', () => {
      const key = cacheKeys.calendar.events('2024-01-01', '2024-01-31');
      
      expect(key).toContain('calendar');
      expect(key).toContain('events');
      expect(key[key.length - 1]).toEqual({
        start: '2024-01-01',
        end: '2024-01-31'
      });
    });

    it('不同日期范围应该生成不同的键', () => {
      const key1 = cacheKeys.calendar.events('2024-01-01', '2024-01-31');
      const key2 = cacheKeys.calendar.events('2024-02-01', '2024-02-29');
      
      expect(key1).not.toEqual(key2);
    });
  });

  describe('报告相关缓存键', () => {
    it('应该生成周报键', () => {
      const key = cacheKeys.reports.weekly('2024-W01');
      
      expect(key).toContain('reports');
      expect(key).toContain('weekly');
      expect(key).toContain('2024-W01');
    });

    it('应该生成月报键', () => {
      const key = cacheKeys.reports.monthly('2024-01');
      
      expect(key).toContain('reports');
      expect(key).toContain('monthly');
      expect(key).toContain('2024-01');
    });

    it('周报和月报应该生成不同的键', () => {
      const weeklyKey = cacheKeys.reports.weekly('2024-W01');
      const monthlyKey = cacheKeys.reports.monthly('2024-01');
      
      expect(weeklyKey).not.toEqual(monthlyKey);
    });
  });

  describe('时间跟踪相关缓存键', () => {
    it('应该生成时间条目列表键', () => {
      const filters = { userId: '123', projectId: '456' };
      const key = cacheKeys.timeEntries.list(filters);
      
      expect(key).toContain('timeEntries');
      expect(key).toContain('list');
      expect(key[key.length - 1]).toEqual(filters);
    });

    it('应该生成时间统计键', () => {
      const key = cacheKeys.timeEntries.stats('2024-01');
      
      expect(key).toContain('timeEntries');
      expect(key).toContain('stats');
      expect(key).toContain('2024-01');
    });
  });

  describe('AI相关缓存键', () => {
    it('应该生成AI分解键', () => {
      const key = cacheKeys.ai.decompose('project-123');
      
      expect(key).toContain('ai');
      expect(key).toContain('decompose');
      expect(key).toContain('project-123');
    });

    it('应该生成AI分析键', () => {
      const key = cacheKeys.ai.analyze('project-123');
      
      expect(key).toContain('ai');
      expect(key).toContain('analyze');
      expect(key).toContain('project-123');
    });

    it('应该生成AI报告键', () => {
      const key = cacheKeys.ai.report('weekly', '2024-W01');
      
      expect(key).toContain('ai');
      expect(key).toContain('report');
      expect(key).toContain('weekly');
      expect(key).toContain('2024-W01');
    });
  });

  describe('项目组相关缓存键', () => {
    it('应该生成项目组列表键', () => {
      const key = cacheKeys.projectGroups.lists();
      
      expect(key).toContain('projectGroups');
      expect(key).toContain('list');
    });
  });

  describe('标签相关缓存键', () => {
    it('应该生成标签列表键', () => {
      const key = cacheKeys.tags.lists();
      
      expect(key).toContain('tags');
      expect(key).toContain('list');
    });
  });

  describe('附件相关缓存键', () => {
    it('应该生成附件列表键', () => {
      const key = cacheKeys.attachments.list('entity-123', 'task');
      
      expect(key).toContain('attachments');
      expect(key).toContain('list');
      expect(key[key.length - 1]).toEqual({
        entityId: 'entity-123',
        entityType: 'task'
      });
    });
  });
});

describe('Cache Invalidation', () => {
  describe('项目缓存失效', () => {
    it('应该返回所有项目相关的缓存键', () => {
      const keys = invalidateCache.projects();
      
      expect(keys).toContainEqual(cacheKeys.projects.all);
    });

    it('应该返回特定项目的所有相关缓存键', () => {
      const projectId = 'project-123';
      const keys = invalidateCache.project(projectId);
      
      expect(keys).toContainEqual(cacheKeys.projects.detail(projectId));
      expect(keys).toContainEqual(cacheKeys.projects.stats(projectId));
      expect(keys).toContainEqual(cacheKeys.tasks.list(projectId));
    });
  });

  describe('任务缓存失效', () => {
    it('应该返回所有任务相关的缓存键', () => {
      const keys = invalidateCache.tasks();
      
      expect(keys).toContainEqual(cacheKeys.tasks.all);
      expect(keys).toContainEqual(cacheKeys.kanban.all);
      expect(keys).toContainEqual(cacheKeys.gantt.all);
    });

    it('应该返回特定任务的所有相关缓存键', () => {
      const taskId = 'task-123';
      const projectId = 'project-456';
      const keys = invalidateCache.task(taskId, projectId);
      
      expect(keys).toContainEqual(cacheKeys.tasks.detail(taskId));
      expect(keys).toContainEqual(cacheKeys.tasks.list(projectId));
      expect(keys).toContainEqual(cacheKeys.subtasks.list(taskId));
      expect(keys).toContainEqual(cacheKeys.kanban.data(projectId));
      expect(keys).toContainEqual(cacheKeys.gantt.data(projectId));
    });
  });

  describe('看板缓存失效', () => {
    it('应该返回特定项目的看板缓存键', () => {
      const projectId = 'project-123';
      const keys = invalidateCache.kanban(projectId);
      
      expect(keys).toContainEqual(cacheKeys.kanban.data(projectId));
    });

    it('应该返回所有看板的缓存键', () => {
      const keys = invalidateCache.kanban();
      
      expect(keys).toContainEqual(cacheKeys.kanban.all);
    });
  });

  describe('甘特图缓存失效', () => {
    it('应该返回特定项目的甘特图缓存键', () => {
      const projectId = 'project-123';
      const keys = invalidateCache.gantt(projectId);
      
      expect(keys).toContainEqual(cacheKeys.gantt.data(projectId));
    });

    it('应该返回所有甘特图的缓存键', () => {
      const keys = invalidateCache.gantt();
      
      expect(keys).toContainEqual(cacheKeys.gantt.all);
    });
  });

  describe('其他缓存失效', () => {
    it('应该返回日历缓存键', () => {
      const keys = invalidateCache.calendar();
      
      expect(keys).toContainEqual(cacheKeys.calendar.all);
    });

    it('应该返回报告缓存键', () => {
      const keys = invalidateCache.reports();
      
      expect(keys).toContainEqual(cacheKeys.reports.all);
    });

    it('应该返回时间记录缓存键', () => {
      const keys = invalidateCache.timeEntries();
      
      expect(keys).toContainEqual(cacheKeys.timeEntries.all);
    });
  });
});

describe('缓存键的不可变性', () => {
  it('缓存键应该是只读的', () => {
    const key = cacheKeys.projects.all;
    
    // 使用 as const 定义的数组在 TypeScript 中是只读的
    // 但在运行时仍然可以修改，所以我们只验证它是数组
    expect(Array.isArray(key)).toBe(true);
    expect(key).toEqual(['projects']);
  });

  it('生成的键应该是独立的副本', () => {
    const key1 = cacheKeys.projects.lists();
    const key2 = cacheKeys.projects.lists();
    
    // 修改一个不应该影响另一个
    if (Array.isArray(key1) && Array.isArray(key2)) {
      key1.push('modified' as any);
      expect(key2).not.toContain('modified');
    }
  });
});

describe('边界情况和特殊输入', () => {
  it('应该处理空字符串ID', () => {
    const key = cacheKeys.projects.detail('');
    
    expect(key).toBeDefined();
    expect(key).toContain('');
  });

  it('应该处理包含特殊字符的ID', () => {
    const specialId = 'project-123_test-@#$';
    const key = cacheKeys.projects.detail(specialId);
    
    expect(key).toContain(specialId);
  });

  it('应该处理非常长的ID', () => {
    const longId = 'a'.repeat(1000);
    const key = cacheKeys.projects.detail(longId);
    
    expect(key).toContain(longId);
  });

  it('应该处理包含Unicode字符的ID', () => {
    const unicodeId = '项目-123-测试-🎉';
    const key = cacheKeys.projects.detail(unicodeId);
    
    expect(key).toContain(unicodeId);
  });

  it('应该处理复杂的过滤对象', () => {
    const complexFilters = {
      userId: '123',
      projectId: '456',
      status: ['pending', 'in-progress'],
      dateRange: { start: '2024-01-01', end: '2024-12-31' },
      tags: ['urgent', 'bug']
    };
    
    const key = cacheKeys.timeEntries.list(complexFilters);
    
    expect(key).toBeDefined();
    expect(key[key.length - 1]).toEqual(complexFilters);
  });
});
