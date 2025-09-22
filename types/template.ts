// 项目模板相关类型
export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  category: 'development' | 'design' | 'marketing' | 'management' | 'custom';
  icon: string;
  color: string;
  structure: {
    tasks: TaskTemplate[];
    defaultSettings: {
      priority: 'low' | 'medium' | 'high';
      estimatedHours: number;
      tags: string[];
    };
  };
  createdAt: string;
  updatedAt: string;
  isPublic: boolean;
}

export interface TaskTemplate {
  name: string;
  description?: string;
  status: 'planning' | 'todo' | 'in_progress';
  estimatedHours?: number;
  subtasks: SubtaskTemplate[];
  dependencies?: string[];
  tags?: string[];
}

export interface SubtaskTemplate {
  title: string;
  description?: string;
  estimatedHours?: number;
}

// 记事本模板相关类型
export interface NotebookTemplate {
  id: string
  name: string
  description: string | null
  type: 'meeting' | 'technical_spec' | 'problem_solving' | 'decision_record' | 'project_overview' | 'risk_log' | 'lesson_learned' | 'progress_report'
  content: string
  variables?: Record<string, string>
  is_system: boolean
  usage_count: number
  created_at: string
  updated_at: string
}

export interface TemplateVariable {
  key: string
  label: string
  defaultValue?: string
}

export interface CreateNotebookFromTemplateInput {
  templateId: string
  title: string
  projectId?: string
  taskId?: string
  variables?: Record<string, string>
}