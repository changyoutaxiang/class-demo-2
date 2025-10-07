// 数据库类型定义（按照PRD 5.1数据模型）

// 项目组
export interface ProjectGroup {
  id: string;
  name: string;
  description?: string;
  display_order: number;
  created_at: string;
  updated_at: string;
}

// 项目
export interface Project {
  id: string;
  project_group_id: string;
  name: string;
  description?: string;
  goals?: string;
  owner?: string;
  status: 'planning' | 'in_progress' | 'completed' | 'archived';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  start_date?: string;
  estimated_end_date?: string;
  actual_end_date?: string;
  progress_percentage: number;
  budget?: number;
  currency?: string;
  doc_url?: string;
  is_featured?: boolean;  // 是否为重点项目（最多6个）
  is_archived: boolean;  // 是否已归档（归档后不在常规视图显示，数据库默认false）
  created_at: string;
  updated_at: string;
}

// 任务（6种状态）
export interface Task {
  id: string;
  project_id: string | null;  // ✅ 允许 null（任务可以不属于任何项目）
  name: string;
  description?: string;
  status: 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  owner?: string;
  estimated_hours: number;
  actual_hours: number;
  budget?: number;
  start_date?: string;
  due_date?: string;
  position: number;
  doc_url?: string;
  created_at: string;
  updated_at: string;
}

// 子任务
export interface Subtask {
  id: string;
  task_id: string;
  name: string;
  description?: string;
  status: 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  owner?: string;
  estimated_hours: number;
  actual_hours: number;
  budget?: number;
  start_date?: string;
  due_date?: string;
  position: number;
  created_at: string;
  updated_at: string;
}

// 子任务依赖
export interface SubtaskDependency {
  id: string;
  predecessor_id: string;
  successor_id: string;
  dependency_type: 'finish_to_start' | 'start_to_start' | 'finish_to_finish' | 'start_to_finish';
  created_at: string;
}

// 标签
export interface Tag {
  id: string;
  name: string;
  color: string;
  created_at: string;
}

// 时间记录
export interface TimeEntry {
  id: string;
  task_id?: string;
  subtask_id?: string;
  start_time: string;
  end_time?: string;
  duration_minutes?: number;
  description?: string;
  created_at: string;
}

// 附件
export interface Attachment {
  id: string;
  project_id?: string;
  task_id?: string;
  subtask_id?: string;
  filename: string;
  file_path: string;
  file_size?: number;
  mime_type?: string;
  uploaded_by?: string;
  created_at: string;
}

// 固定的项目组列表（PRD 2.2.1）
// 使用数据库中实际的UUID来确保数据一致性
export const FIXED_PROJECT_GROUPS = [
  {
    id: '0e4ac155-0274-4d7b-b7e5-0875949a112a',
    name: 'AI训战营',
    description: 'AI相关培训和实战项目'
  },
  {
    id: 'd34bff25-ecc5-45b9-a5d4-9953e25dfafb',
    name: '团队建设',
    description: '团队管理和组织建设相关项目'
  },
  {
    id: '7e46112c-ca09-451a-a74c-890e3ecbbbf7',
    name: 'FSD原子场景',
    description: 'FSD原子场景开发项目'
  },
  {
    id: 'c9295761-72de-49d5-b417-f12811c428c2',
    name: 'FSD基建',
    description: 'FSD基础设施建设项目'
  },
  {
    id: 'cf140996-0364-4d9b-85fb-07a8962f6313',
    name: '日常项目',
    description: '其他日常工作项目'
  }
] as const;

// 任务状态配置
export const TASK_STATUS = {
  planning: { label: '规划中', color: '#94a3b8' },
  todo: { label: '待办', color: '#3b82f6' },
  in_progress: { label: '进行中', color: '#f59e0b' },
  done: { label: '已完成', color: '#10b981' },
  blocked: { label: '阻塞中', color: '#ef4444' },
  pending: { label: '搁置中', color: '#6b7280' }
} as const;

// 优先级配置
export const PRIORITY_CONFIG = {
  low: { label: '低', color: '#10b981' },
  medium: { label: '中', color: '#3b82f6' },
  high: { label: '高', color: '#f59e0b' },
  urgent: { label: '紧急', color: '#ef4444' }
} as const;