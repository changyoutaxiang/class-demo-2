/**
 * 工作台模块类型定义
 *
 * 包含：
 * - 艾森豪威尔矩阵相关类型
 * - 重点项目类型
 * - 重点文档类型
 */

import type { ProjectStatus, ProjectKeyResult, ProjectRiskEntry } from '@/types';

/**
 * 艾森豪威尔矩阵象限类型
 *
 * - do-first: 重要且紧急（红色象限）
 * - schedule: 重要不紧急（绿色象限）
 * - delegate: 不重要但紧急（黄色象限）
 * - eliminate: 不重要不紧急（灰色象限）
 */
export type Quadrant = 'do-first' | 'schedule' | 'delegate' | 'eliminate';

/**
 * 任务状态
 */
export type TaskStatus = 'todo' | 'in_progress' | 'done' | 'cancelled';

/**
 * 任务优先级
 */
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';

/**
 * 带象限信息的任务
 *
 * 用于任务矩阵展示，包含任务基本信息和所属象限
 */
export interface TaskWithQuadrant {
  id: string;
  name: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  estimatedHours?: number | null;
  quadrant: Quadrant;
  assignee?: {
    id: string;
    name: string;
    email: string;
    avatar?: string | null;
  };
  project: {
    id: string;
    name: string;
    color?: string | null;
    groupName?: string;
  };
  tags: Array<{
    id: string;
    name: string;
    color?: string | null;
  }>;
}

/**
 * 按象限分组的任务
 *
 * 艾森豪威尔矩阵的4个象限，每个象限包含任务列表
 */
export interface QuadrantTasks {
  'do-first': TaskWithQuadrant[];
  schedule: TaskWithQuadrant[];
  delegate: TaskWithQuadrant[];
  eliminate: TaskWithQuadrant[];
}

/**
 * 象限配置
 *
 * 定义每个象限的显示样式和元数据
 */
export interface QuadrantConfig {
  id: Quadrant;
  title: string;
  description: string;
  color: string;
  borderColor: string;
  icon: string;
  emptyMessage: string;
  emptyHint: string;
}

/**
 * @deprecated 使用 Project 类型代替（从 @/types 导入）
 *
 * 重点项目（已废弃）
 *
 * 为了统一项目管理页面和工作台页面的数据流，现在工作台直接使用标准的 Project 类型。
 * getFeaturedProjects() 函数已改为返回 Project[] 而不是 FeaturedProject[]。
 *
 * 工作台展示的重点项目信息
 */
export interface FeaturedProject {
  id: string;
  name: string;
  description?: string | null;
  status: ProjectStatus;
  priority: TaskPriority;
  progress: number;
  startDate?: string | null;
  endDate?: string | null;
  updatedAt: string;
  is_featured: boolean;  // 是否为重点项目（用于切换星标状态）
  okrObjective?: string | null;
  okrKeyResults: ProjectKeyResult[];
  riskRegister: ProjectRiskEntry[];
  projectGroup: {
    id: string;
    name: string;
    color?: string | null;
  };
  taskStats: {
    total: number;
    completed: number;
    inProgress: number;
    active: number;  // 活动任务数（排除planning）
  };
  owner?: {
    id: string;
    name: string;
    avatar?: string | null;
  } | null;
  // 预算相关字段（完全与项目管理页面保持一致，确保ProjectCardNeo组件正常工作）
  budget?: number;  // 兼容旧字段
  total_budget?: number | null;  // pickBudget需要的字段
  actual_cost?: number | null;  // 项目级别的实际成本（pickBudget优先使用）
  budget_detail?: {  // 完整的预算详情对象（用于编辑对话框和pickBudget）
    id?: string;
    total_budget?: number | null;
    actual_cost?: number | null;
    [key: string]: any;
  } | null;
  budgetUtilization?: number;
  allocatedBudget?: number;
  unallocatedBudget?: number;
  // 任务列表（用于显示进行中的任务）
  tasks?: Array<{
    id: string;
    name: string;
    status: string;
    due_date?: string | null;
  }>;
}

/**
 * 重点文档
 *
 * 工作台展示的重点笔记本/文档信息
 */
export interface FeaturedDocument {
  id: string;
  title: string;
  description?: string | null;
  category?: string | null;
  updatedAt: string;
  project: {
    id: string;
    name: string;
    color?: string | null;
  } | null;
}

/**
 * 工作台数据
 *
 * 工作台页面的完整数据结构
 */
export interface WorkspaceData {
  featuredProjects: FeaturedProject[];
  matrixTasks: QuadrantTasks;
  featuredDocuments: FeaturedDocument[];
}

/**
 * 数据查询结果包装器
 *
 * 用于统一错误处理和状态管理
 */
export interface QueryResult<T> {
  data: T;
  error: string | null;
  isLoading?: boolean;
}

/**
 * ========================================
 * Zod 运行时类型验证 Schemas
 * ========================================
 *
 * 提供数据库查询结果的运行时验证，确保类型安全
 */

import { z } from 'zod';

/**
 * 任务状态 Schema
 */
export const TaskStatusSchema = z.enum(['todo', 'in_progress', 'done', 'cancelled']);

/**
 * 任务优先级 Schema
 */
export const TaskPrioritySchema = z.enum(['urgent', 'high', 'medium', 'low']);

/**
 * 项目状态 Schema（与数据库约束一致）
 */
export const ProjectStatusSchema = z.enum(['planning', 'in_progress', 'completed', 'archived']);

/**
 * 象限类型 Schema
 */
export const QuadrantSchema = z.enum(['do-first', 'schedule', 'delegate', 'eliminate']);

/**
 * 可选的实体 ID Schema
 * 用于处理新建/编辑实体时的 ID 字段
 * - 新建时：可以是空字符串、null 或 undefined
 * - 编辑时：必须是有效的 UUID
 */
const OptionalEntityIdSchema = z.union([
  z.string().uuid(),
  z.literal(''),
  z.null()
]).optional().describe('实体 ID（新建时可为空）');

/**
 * 项目组 Schema
 */
const ProjectGroupSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  color: z.string().nullable().optional(),
});

/**
 * 任务统计 Schema
 */
const TaskStatsSchema = z.object({
  total: z.number().int().min(0),
  completed: z.number().int().min(0),
  inProgress: z.number().int().min(0),
  active: z.number().int().min(0),  // 活动任务数（排除planning）
});

/**
 * 负责人 Schema
 * 注意: id 可能是 UUID 或用户名字符串,因此放宽验证
 */
const OwnerSchema = z.object({
  id: z.string().min(1), // 允许任意字符串 ID (UUID 或用户名)
  name: z.string().min(1),
  avatar: z.string().nullable().optional(),
});

const ProjectKeyResultStatusSchema = z.enum(['not_started', 'on_track', 'at_risk', 'off_track', 'completed']);

const ProjectKeyResultSchema = z.object({
  id: OptionalEntityIdSchema,
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  metric: z.string().nullable().optional(),
  unit: z.string().nullable().optional(),
  current: z.number().nullable().optional(),
  target: z.number().nullable().optional(),
  progress: z.number().nullable().optional(),
  status: ProjectKeyResultStatusSchema.nullable().optional(),
});

const ProjectRiskSeveritySchema = z.enum(['low', 'medium', 'high', 'critical']);
const ProjectRiskStatusSchema = z.enum(['open', 'monitoring', 'mitigating', 'resolved', 'closed']);

const ProjectRiskEntrySchema = z.object({
  id: OptionalEntityIdSchema,
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  owner: z.string().nullable().optional(),
  status: ProjectRiskStatusSchema.nullable().optional(),
  impact: ProjectRiskSeveritySchema.nullable().optional(),
  likelihood: ProjectRiskSeveritySchema.nullable().optional(),
  mitigation: z.string().nullable().optional(),
  contingency: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
});

/**
 * 重点项目 Schema
 */
export const FeaturedProjectSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  status: ProjectStatusSchema,
  priority: TaskPrioritySchema,
  progress: z.number().min(0).max(100),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  updatedAt: z.string(),
  is_featured: z.boolean(),  // 是否为重点项目
  okrObjective: z.string().nullable().optional(),
  okrKeyResults: z.array(ProjectKeyResultSchema).default([]),
  riskRegister: z.array(ProjectRiskEntrySchema).default([]),
  projectGroup: ProjectGroupSchema,
  taskStats: TaskStatsSchema,
  owner: OwnerSchema.nullable().optional(),
  // 预算相关字段（完全与项目管理页面保持一致）
  budget: z.number().optional(),  // 兼容旧字段
  total_budget: z.number().nullable().optional(),  // pickBudget需要的字段
  actual_cost: z.number().nullable().optional(),  // 项目级别的实际成本
  budget_detail: z.object({  // 完整的预算详情对象
    id: z.string().optional(),
    total_budget: z.number().nullable().optional(),
    actual_cost: z.number().nullable().optional(),
  }).catchall(z.any()).nullable().optional(),
  budgetUtilization: z.number().optional(),
  allocatedBudget: z.number().optional(),
  unallocatedBudget: z.number().optional(),
});

/**
 * 项目关联信息 Schema (用于文档)
 */
const ProjectRefSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  color: z.string().nullable().optional(),
});

/**
 * 重点文档 Schema
 */
export const FeaturedDocumentSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  updatedAt: z.string(),
  project: ProjectRefSchema.nullable(),
});

/**
 * 标签 Schema
 */
const TagSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  color: z.string().nullable().optional(),
});

/**
 * 任务项目关联 Schema (包含项目组名称)
 */
const TaskProjectSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  color: z.string().nullable().optional(),
  groupName: z.string().optional(),
});

/**
 * 任务负责人 Schema
 */
const TaskAssigneeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string(),
  avatar: z.string().nullable().optional(),
});

/**
 * 带象限的任务 Schema
 */
export const TaskWithQuadrantSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  status: TaskStatusSchema,
  priority: TaskPrioritySchema,
  dueDate: z.string(),
  estimatedHours: z.number().nonnegative().nullable().optional(), // 允许 0 和 null
  quadrant: QuadrantSchema,
  assignee: TaskAssigneeSchema.optional(),
  project: TaskProjectSchema,
  tags: z.array(TagSchema),
});

/**
 * 象限任务集合 Schema
 */
export const QuadrantTasksSchema = z.object({
  'do-first': z.array(TaskWithQuadrantSchema),
  schedule: z.array(TaskWithQuadrantSchema),
  delegate: z.array(TaskWithQuadrantSchema),
  eliminate: z.array(TaskWithQuadrantSchema),
});

/**
 * 验证辅助函数
 */

/**
 * 验证重点项目数据
 *
 * @param data 待验证的数据
 * @returns 验证后的数据（类型安全）
 * @throws ZodError 如果验证失败
 */
export function validateFeaturedProject(data: unknown): FeaturedProject {
  return FeaturedProjectSchema.parse(data);
}

/**
 * 验证重点文档数据
 *
 * @param data 待验证的数据
 * @returns 验证后的数据（类型安全）
 * @throws ZodError 如果验证失败
 */
export function validateFeaturedDocument(data: unknown): FeaturedDocument {
  return FeaturedDocumentSchema.parse(data);
}

/**
 * 验证象限任务数据
 *
 * @param data 待验证的数据
 * @returns 验证后的数据（类型安全）
 * @throws ZodError 如果验证失败
 */
export function validateQuadrantTasks(data: unknown): QuadrantTasks {
  return QuadrantTasksSchema.parse(data);
}
