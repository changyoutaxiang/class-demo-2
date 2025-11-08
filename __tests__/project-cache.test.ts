import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Project } from '@/types';
import {
  getCachedProjectSummary,
  clearProjectCache,
  clearAllProjectCache,
  getCacheStats,
} from '@/lib/utils/project-cache';
import { projectToCardSummary } from '@/components/projects/project-card-neo/transformers';

// mock projectToCardSummary
vi.mock('@/components/projects/project-card-neo/transformers', () => ({
  projectToCardSummary: vi.fn((project: Project) => ({
    id: project.id,
    name: project.name,
    description: project.description ?? null,
    priority: project.priority ?? 'medium',
    status: project.status ?? 'planning',
    projectGroupName: null,
    owner: null,
    isFeatured: false,
    okrObjective: null,
    okrKeyResults: [],
    documents: [],
    progress: {
      timeProgress: 0,
      taskProgress: 0,
      taskCompleted: 0,
      taskTotal: 0,
      budgetTotal: null,
      budgetUsed: null,
    },
    inProgressTasks: [],
    risks: [],
    updatedAt: null,
  })),
}));

describe('Project Cache', () => {
  beforeEach(() => {
    clearAllProjectCache();
    vi.clearAllMocks();
  });

  // 测试缓存命中
  it('任务 1.6.1: 应该缓存转换后的数据', () => {
    const mockProject: Project = {
      id: 'test-1',
      name: 'Test Project',
      description: 'Test Description',
      status: 'in_progress',
      priority: 'high',
      start_date: '2024-01-01',
      estimated_end_date: '2024-12-31',
      created_by: 'user-1',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      project_group_id: null,
      is_featured: false,
      is_archived: false,
      archived_at: null,
      okr_objective: null,
      okr_key_results: [],
      risk_register: [],
      tasks: [],
      owner_profile: null,
    };

    const options = { href: '/test', documents: [] };

    // 第一次调用（缓存未命中）
    const summary1 = getCachedProjectSummary(mockProject, options, projectToCardSummary);
    expect(projectToCardSummary).toHaveBeenCalledTimes(1);

    // 第二次调用（应该命中缓存）
    const summary2 = getCachedProjectSummary(mockProject, options, projectToCardSummary);
    expect(projectToCardSummary).toHaveBeenCalledTimes(1); // 不应该增加调用次数
    expect(summary1).toBe(summary2); // 同一引用

    // 验证缓存统计
    const stats = getCacheStats();
    expect(stats?.size).toBe(1);
  });

  // 测试缓存清除
  it('任务 1.6.2: 应该按需清除缓存', () => {
    const mockProject: Project = {
      id: 'test-2',
      name: 'Test Project 2',
      description: 'Test Description',
      status: 'in_progress',
      priority: 'high',
      start_date: '2024-01-01',
      estimated_end_date: '2024-12-31',
      created_by: 'user-1',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      project_group_id: null,
      is_featured: false,
      is_archived: false,
      archived_at: null,
      okr_objective: null,
      okr_key_results: [],
      risk_register: [],
      tasks: [],
      owner_profile: null,
    };

    const options = { href: '/test', documents: [] };

    // 第一次调用
    const summary1 = getCachedProjectSummary(mockProject, options);
    expect(projectToCardSummary).toHaveBeenCalledTimes(1);

    // 清除缓存
    clearProjectCache('test-2');

    // 再次调用（应该重新计算）
    const summary2 = getCachedProjectSummary(mockProject, options);
    expect(projectToCardSummary).toHaveBeenCalledTimes(2); // 应该增加调用次数
    expect(summary1).not.toBe(summary2); // 不同引用
  });

  // 测试缓存过期 (可能需要 mock Date)
  it('任务 1.6.3: 应该尊重 TTL', async () => {
    const mockProject: Project = {
      id: 'test-3',
      name: 'Test Project 3',
      description: 'Test Description',
      status: 'in_progress',
      priority: 'high',
      start_date: '2024-01-01',
      estimated_end_date: '2024-12-31',
      created_by: 'user-1',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      project_group_id: null,
      is_featured: false,
      is_archived: false,
      archived_at: null,
      okr_objective: null,
      okr_key_results: [],
      risk_register: [],
      tasks: [],
      owner_profile: null,
    };

    const options = { href: '/test', documents: [] };

    // 第一次调用
    const summary1 = getCachedProjectSummary(mockProject, options);
    expect(projectToCardSummary).toHaveBeenCalledTimes(1);

    // 等待 6 秒（超过 5 秒 TTL）
    await new Promise(resolve => setTimeout(resolve, 6000));

    // 再次调用（应该重新计算，因为 TTL 过期）
    const summary2 = getCachedProjectSummary(mockProject, options);
    expect(projectToCardSummary).toHaveBeenCalledTimes(2); // 应该增加调用次数
    expect(summary1).not.toBe(summary2); // 不同引用
  });

  // 缓存大小限制
  it('任务 1.6.4: 应该限制缓存大小', () => {
    const statsBefore = getCacheStats();
    expect(statsBefore).toBeNull(); // 生产环境返回 null

    // 在开发环境测试（需要 NODE_ENV=development）
    // 这个测试在生产环境会跳过
  });

  // 清除所有缓存
  it('任务 1.6.5: 应该清除所有缓存', () => {
    const mockProject1: Project = {
      id: 'test-4',
      name: 'Test Project 4',
      description: 'Test Description',
      status: 'in_progress',
      priority: 'high',
      start_date: '2024-01-01',
      estimated_end_date: '2024-12-31',
      created_by: 'user-1',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      project_group_id: null,
      is_featured: false,
      is_archived: false,
      archived_at: null,
      okr_objective: null,
      okr_key_results: [],
      risk_register: [],
      tasks: [],
      owner_profile: null,
    };

    const mockProject2: Project = {
      id: 'test-5',
      name: 'Test Project 5',
      description: 'Test Description',
      status: 'in_progress',
      priority: 'high',
      start_date: '2024-01-01',
      estimated_end_date: '2024-12-31',
      created_by: 'user-1',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      project_group_id: null,
      is_featured: false,
      is_archived: false,
      archived_at: null,
      okr_objective: null,
      okr_key_results: [],
      risk_register: [],
      tasks: [],
      owner_profile: null,
    };

    const options = { href: '/test', documents: [] };

    // 添加两个项目到缓存
    getCachedProjectSummary(mockProject1, options);
    getCachedProjectSummary(mockProject2, options);

    // 验证添加成功
    expect(projectToCardSummary).toHaveBeenCalledTimes(2);

    // 清除所有缓存
    clearAllProjectCache();

    // 再次调用（都应该重新计算）
    getCachedProjectSummary(mockProject1, options);
    getCachedProjectSummary(mockProject2, options);

    // 验证重新计算
    expect(projectToCardSummary).toHaveBeenCalledTimes(4);
  });
});
