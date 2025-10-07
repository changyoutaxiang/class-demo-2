// 记事本系统类型定义

// 从常量文件重新导出分类类型
export type { NotebookCategory } from '@/lib/constants/notebook-categories';

export interface Notebook {
  id: string;
  category?: string | null;  // 项目组ID（顶级分类）
  project_id?: string | null;
  task_id?: string | null;
  title: string;
  content?: string | null;
  content_type: 'markdown' | 'html' | 'plain';
  type?: NotebookType | null;
  tags?: string[] | null;
  is_template?: boolean;
  template_id?: string | null;
  version?: number;
  is_archived?: boolean;
  is_favorite?: boolean;  // 是否收藏
  is_featured?: boolean;  // 是否标记为重点文档（工作台显示）
  created_at: string;
  updated_at: string;
}

export type NotebookType =
  | 'project_overview'
  | 'meeting'
  | 'decision'
  | 'risk'
  | 'lesson'
  | 'task_detail'
  | 'problem_solving'
  | 'technical_spec'
  | 'progress_report';

export interface NotebookVersion {
  id: string;
  notebook_id: string;
  version: number;
  title: string;
  content?: string | null;
  change_summary?: string | null;
  created_at: string;
}

export interface NotebookTemplate {
  id: string;
  name: string;
  description?: string | null;
  type?: NotebookType | null;
  content: string;
  variables?: Record<string, unknown> | null;
  is_system?: boolean;
  usage_count?: number;
  created_at: string;
}

// API请求/响应类型
export interface CreateNotebookInput {
  category?: string;  // 项目组ID（顶级分类）
  project_id?: string;
  task_id?: string;
  title: string;
  content?: string;
  content_type?: 'markdown' | 'html' | 'plain';
  type?: NotebookType;
  tags?: string[];
  template_id?: string;
}

export interface UpdateNotebookInput {
  category?: string;
  title?: string;
  content?: string;
  content_type?: 'markdown' | 'html' | 'plain';
  type?: NotebookType;
  tags?: string[];
  is_archived?: boolean;
  is_favorite?: boolean;  // 是否收藏
  is_featured?: boolean;  // 是否标记为重点文档
}

export interface NotebookFilters {
  category?: string;  // 按项目组ID过滤
  project_id?: string;
  task_id?: string;
  type?: NotebookType;
  tags?: string[];
  is_archived?: boolean;
  is_favorite?: boolean;  // 按收藏过滤
  search?: string;
}

// 前端显示相关类型
export interface NotebookWithRelations extends Notebook {
  project?: {
    id: string;
    name: string;
  };
  task?: {
    id: string;
    name: string;
    project_id: string;
  };
  versions?: NotebookVersion[];
}

export interface NotebookSearchResult {
  notebook: Notebook;
  highlights?: string[];
  relevance_score?: number;
}