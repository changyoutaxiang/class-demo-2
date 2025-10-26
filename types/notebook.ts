// 记事本系统类型定义

// 从常量文件重新导出分类类型
export type { NotebookCategory } from '@/lib/constants/notebook-categories';

// AI 元数据类型
export interface NotebookAIMetadata {
  // AI 自动生成的摘要（150字左右）
  summary?: string;
  
  // AI 提取的关键词（5-10个）
  keywords?: string[];
  
  // 实体识别
  entities?: {
    people?: string[];       // 提及的人员
    projects?: string[];     // 关联的项目
    tasks?: string[];        // 关联的任务
    technologies?: string[]; // 涉及的技术栈
  };
  
  // 情感分析（用于识别风险、问题等）
  sentiment?: 'positive' | 'neutral' | 'negative';
  
  // AI 评估的优先级
  priority?: 'urgent' | 'high' | 'medium' | 'low';
  
  // 提取的行动项
  actionItems?: string[];
  
  // 识别的决策点
  decisions?: string[];
  
  // 文档质量评分（0-100）
  quality_score?: number;
  
  // 质量改进建议
  quality_suggestions?: string[];
}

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
  document_type?: 'background' | 'process' | 'decision' | 'value' | null;  // 项目文档类型
  created_at: string;
  updated_at: string;

  // AI 相关字段
  ai_metadata?: NotebookAIMetadata | null;
  ai_summary?: string | null;
  ai_keywords?: string[] | null;
  ai_quality_score?: number | null;
  last_ai_analysis_at?: string | null;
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
  category?: string | null;  // 项目组ID（顶级分类）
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
  category?: string | null;
  project_id?: string | null;
  task_id?: string | null;
  title?: string;
  content?: string;
  content_type?: 'markdown' | 'html' | 'plain';
  type?: NotebookType;
  tags?: string[];
  is_archived?: boolean;
  is_favorite?: boolean;  // 是否收藏
  is_featured?: boolean;  // 是否标记为重点文档
  document_type?: 'background' | 'process' | 'decision' | 'value' | null;  // 项目文档类型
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
