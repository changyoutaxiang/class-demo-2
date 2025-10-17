/**
 * ProjectCardNeo transformers 单元测试
 *
 * 测试 projectToCardSummary 和 featuredProjectToCardSummary 的数据转换逻辑
 */

import { describe, it, expect } from 'vitest';
import { projectToCardSummary, featuredProjectToCardSummary } from '@/components/projects/project-card-neo/transformers';
import type { Project, Task } from '@/types';
import type { FeaturedProject } from '@/types/workspace';

describe('projectToCardSummary', () => {
  it('应该正确转换基础项目数据', () => {
    const project: Partial<Project> = {
      id: 'test-1',
      name: '测试项目',
      description: '这是一个测试项目',
      priority: 'high',
      status: 'in_progress',
      owner: 'user-123',
    };

    const result = projectToCardSummary(project as Project);

    expect(result.id).toBe('test-1');
    expect(result.name).toBe('测试项目');
    expect(result.description).toBe('这是一个测试项目');
    expect(result.priority).toBe('high');
    expect(result.status).toBe('in_progress');
  });

  it('应该正确计算时间进度（项目进行中）', () => {
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - 5); // 5天前开始
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + 5); // 5天后结束

    const project: Partial<Project> = {
      id: 'test-2',
      name: '测试项目',
      start_date: startDate.toISOString(),
      estimated_end_date: endDate.toISOString(),
    };

    const result = projectToCardSummary(project as Project);

    // 时间进度应该是 50%（5天已过/10天总共）
    expect(result.progress.timeProgress).toBeGreaterThanOrEqual(45);
    expect(result.progress.timeProgress).toBeLessThanOrEqual(55);
  });

  it('应该正确计算时间进度（项目未开始）', () => {
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() + 5); // 5天后开始
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + 15); // 15天后结束

    const project: Partial<Project> = {
      id: 'test-3',
      name: '测试项目',
      start_date: startDate.toISOString(),
      estimated_end_date: endDate.toISOString(),
    };

    const result = projectToCardSummary(project as Project);

    // 项目未开始，时间进度应该是 0%
    expect(result.progress.timeProgress).toBe(0);
  });

  it('应该正确计算时间进度（项目已结束）', () => {
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - 15); // 15天前开始
    const endDate = new Date(today);
    endDate.setDate(today.getDate() - 5); // 5天前结束

    const project: Partial<Project> = {
      id: 'test-4',
      name: '测试项目',
      start_date: startDate.toISOString(),
      estimated_end_date: endDate.toISOString(),
    };

    const result = projectToCardSummary(project as Project);

    // 项目已结束，时间进度应该是 100%
    expect(result.progress.timeProgress).toBe(100);
  });

  it('应该正确计算任务进度', () => {
    const project: Partial<Project> = {
      id: 'test-5',
      name: '测试项目',
      active_task_count: 10,
      completed_tasks: 3,
    };

    const result = projectToCardSummary(project as Project);

    // 任务进度应该是 30%（3/10）
    expect(result.progress.taskProgress).toBe(30);
    expect(result.progress.taskTotal).toBe(10);
    expect(result.progress.taskCompleted).toBe(3);
  });

  it('应该正确处理没有任务的项目', () => {
    const project: Partial<Project> = {
      id: 'test-6',
      name: '测试项目',
      active_task_count: 0,
      completed_tasks: 0,
    };

    const result = projectToCardSummary(project as Project);

    expect(result.progress.taskProgress).toBe(0);
    expect(result.progress.taskTotal).toBe(0);
    expect(result.progress.taskCompleted).toBe(0);
  });

  it('应该正确提取预算信息', () => {
    const project: Partial<Project> = {
      id: 'test-7',
      name: '测试项目',
      total_budget: 100000,
      actual_cost: 35000,
    };

    const result = projectToCardSummary(project as Project);

    expect(result.progress.budgetTotal).toBe(100000);
    expect(result.progress.budgetUsed).toBe(35000);
  });

  it('应该正确选择所有进行中的任务', () => {
    const today = new Date();
    const tasks: Task[] = [
      {
        id: 'task-1',
        name: '任务1',
        status: 'in_progress',
        due_date: new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString(), // 3天后
      } as Task,
      {
        id: 'task-2',
        name: '任务2',
        status: 'in_progress',
        due_date: new Date(today.getTime() + 1 * 24 * 60 * 60 * 1000).toISOString(), // 1天后
      } as Task,
      {
        id: 'task-3',
        name: '任务3',
        status: 'done',
        due_date: new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString(), // 2天后（已完成）
      } as Task,
    ];

    const project: Partial<Project> = {
      id: 'test-8',
      name: '测试项目',
      tasks,
    };

    const result = projectToCardSummary(project as Project);

    // 应该包含所有进行中的任务，按完成日期排序
    expect(result.inProgressTasks).toHaveLength(2);
    expect(result.inProgressTasks[0].id).toBe('task-2'); // 最近的在前
    expect(result.inProgressTasks[0].title).toBe('任务2');
    expect(result.inProgressTasks[1].id).toBe('task-1');
    expect(result.inProgressTasks[1].title).toBe('任务1');
  });

  it('应该正确处理 OKR 数据', () => {
    const project: Partial<Project> = {
      id: 'test-9',
      name: '测试项目',
      okr_objective: '提升用户满意度',
      okr_key_results: [
        { description: 'NPS 提升至 80 分', target: 80, current: 75 },
        { description: '用户留存率达到 90%', target: 90, current: 85 },
      ],
    };

    const result = projectToCardSummary(project as Project);

    expect(result.okrObjective).toBe('提升用户满意度');
    expect(result.okrKeyResults).toHaveLength(2);
    expect(result.okrKeyResults[0].description).toBe('NPS 提升至 80 分');
  });

  it('应该正确处理风险数据', () => {
    const project: Partial<Project> = {
      id: 'test-10',
      name: '测试项目',
      risk_register: [
        { description: '技术风险：API 性能瓶颈', severity: 'high', status: 'active' },
        { description: '进度风险：资源不足', severity: 'medium', status: 'active' },
      ],
    };

    const result = projectToCardSummary(project as Project);

    expect(result.risks).toHaveLength(2);
    expect(result.risks[0].description).toBe('技术风险：API 性能瓶颈');
    expect(result.risks[0].severity).toBe('high');
  });

  it('应该正确处理空值和默认值', () => {
    const project: Partial<Project> = {
      id: 'test-11',
      name: '测试项目',
    };

    const result = projectToCardSummary(project as Project);

    expect(result.description).toBeNull();
    expect(result.priority).toBe('medium'); // 默认优先级
    expect(result.okrObjective).toBeNull();
    expect(result.okrKeyResults).toHaveLength(0);
    expect(result.documents).toHaveLength(0);
    expect(result.risks).toHaveLength(0);
    expect(result.inProgressTasks).toHaveLength(0);
  });

  it('应该支持 owner 覆盖选项', () => {
    const project: Partial<Project> = {
      id: 'test-12',
      name: '测试项目',
      owner: 'user-123',
    };

    const customOwner = {
      id: 'user-456',
      name: '张三',
      avatar: 'avatar.jpg',
    };

    const result = projectToCardSummary(project as Project, {
      ownerOverride: customOwner,
    });

    expect(result.owner?.id).toBe('user-456');
    expect(result.owner?.name).toBe('张三');
  });

  it('应该解析 JSON 字符串形式的 owner 数据', () => {
    const project: Partial<Project> = {
      id: 'test-12-json',
      name: '测试项目',
      owner: JSON.stringify({ id: 'user-789', name: '李四', avatar: 'avatar.png' }),
    };

    const result = projectToCardSummary(project as Project);

    expect(result.owner?.id).toBe('user-789');
    expect(result.owner?.name).toBe('李四');
    expect(result.owner?.avatar).toBe('avatar.png');
  });

  it('应该优先使用 project.owner_profile 提供的负责人信息', () => {
    const project: Partial<Project> = {
      id: 'test-12-profile',
      name: '测试项目',
      owner: 'user-uuid-1234',
    };

    (project as any).owner_profile = {
      id: 'user-uuid-1234',
      name: '王五',
      avatar: 'profile.png',
    };

    const result = projectToCardSummary(project as Project);

    expect(result.owner?.id).toBe('user-uuid-1234');
    expect(result.owner?.name).toBe('王五');
    expect(result.owner?.avatar).toBe('profile.png');
  });

  it('应该支持自定义 href 生成器', () => {
    const project: Partial<Project> = {
      id: 'test-13',
      name: '测试项目',
    };

    const result = projectToCardSummary(project as Project, {
      hrefBuilder: (p) => `/projects/${p.id}/details`,
    });

    expect(result.href).toBe('/projects/test-13/details');
  });
});

describe('featuredProjectToCardSummary', () => {
  it('应该正确转换重点项目数据', () => {
    const project: FeaturedProject = {
      id: 'featured-1',
      name: '重点项目',
      description: '这是一个重点项目',
      priority: 'urgent',
      status: 'in_progress',
      projectGroup: {
        id: 'group-1',
        name: '工作项目',
      },
      owner: {
        id: 'user-123',
        name: '李四',
      },
      taskStats: {
        total: 20,
        completed: 8,
        active: 12,
        blocked: 0,
      },
      startDate: null,
      endDate: null,
      okrObjective: '完成核心功能开发',
      okrKeyResults: [
        { description: 'API 开发完成度 100%', target: 100, current: 80 },
      ],
      riskRegister: [],
      updatedAt: '2025-10-08T12:00:00Z',
    };

    const result = featuredProjectToCardSummary(project);

    expect(result.id).toBe('featured-1');
    expect(result.name).toBe('重点项目');
    expect(result.priority).toBe('urgent');
    expect(result.status).toBe('in_progress');
    expect(result.isFeatured).toBe(true);
    expect(result.projectGroupName).toBe('工作项目');
    expect(result.owner?.name).toBe('李四');
  });

  it('应该正确计算重点项目的任务进度', () => {
    const project: FeaturedProject = {
      id: 'featured-2',
      name: '重点项目',
      priority: 'high',
      status: 'in_progress',
      taskStats: {
        total: 50,
        completed: 20,
        active: 30,
        blocked: 0,
      },
    } as FeaturedProject;

    const result = featuredProjectToCardSummary(project);

    // 任务进度应该基于 active 任务数：20/30 = 66.67%
    expect(result.progress.taskProgress).toBeCloseTo(66.67, 1);
    expect(result.progress.taskTotal).toBe(30);
    expect(result.progress.taskCompleted).toBe(20);
  });

  it('重点项目不应该有预算信息', () => {
    const project: FeaturedProject = {
      id: 'featured-3',
      name: '重点项目',
      priority: 'high',
      status: 'in_progress',
      taskStats: {
        total: 10,
        completed: 5,
        active: 5,
        blocked: 0,
      },
    } as FeaturedProject;

    const result = featuredProjectToCardSummary(project);

    expect(result.progress.budgetTotal).toBeNull();
    expect(result.progress.budgetUsed).toBeNull();
  });

  it('重点项目不应该有进行中的任务列表', () => {
    const project: FeaturedProject = {
      id: 'featured-4',
      name: '重点项目',
      priority: 'high',
      status: 'in_progress',
      taskStats: {
        total: 10,
        completed: 5,
        active: 5,
        blocked: 0,
      },
    } as FeaturedProject;

    const result = featuredProjectToCardSummary(project);

    expect(result.inProgressTasks).toHaveLength(0);
  });

  it('应该支持自定义文档列表', () => {
    const project: FeaturedProject = {
      id: 'featured-5',
      name: '重点项目',
      priority: 'high',
      status: 'in_progress',
    } as FeaturedProject;

    const customDocs = [
      { id: 'doc-1', title: 'API 文档', url: '/docs/api' },
      { id: 'doc-2', title: '需求文档', url: '/docs/requirements' },
    ];

    const result = featuredProjectToCardSummary(project, {
      documents: customDocs,
    });

    expect(result.documents).toHaveLength(2);
    expect(result.documents[0].title).toBe('API 文档');
  });
});
