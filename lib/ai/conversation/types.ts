// AI 对话系统类型定义

export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  last_message_at: string | null;
  message_count: number;
  total_tokens_used: number;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  token_count: number | null;
  context_snapshot: Record<string, any> | null;
  model_used: string | null;
  metadata: Record<string, any>;
  created_at: string;
}

export interface ConversationContext {
  id: string;
  conversation_id: string;
  context_type: 'project' | 'task';
  context_id: string;
  context_snapshot: Record<string, any> | null;
  added_at: string;
}

export interface ContextItem {
  type: 'project' | 'task';
  id: string;
}

// 项目上下文数据结构
export interface ProjectContextData {
  project: {
    id: string;
    name: string;
    description: string | null;
    goals: string | null;
    status: string;
    priority: string;
    progress_percentage: number;
    start_date: string | null;
    estimated_end_date: string | null;
    actual_end_date: string | null;
    project_group: {
      name: string;
    } | null;
  };
  tasks: TaskWithSubtasks[];
  notebooks: Notebook[];
  timeEntries: TimeEntry[];
  budget: ProjectBudget | null;
}

// 任务上下文数据结构
export interface TaskContextData {
  task: {
    id: string;
    name: string;
    description: string | null;
    status: string;
    priority: string;
    start_date: string | null;
    due_date: string | null;
    estimated_hours: number | null;
    actual_hours: number | null;
    project: {
      id: string;
      name: string;
    } | null;
  };
  subtasks: Subtask[];
  notebooks: Notebook[];
}

// 辅助类型
export interface TaskWithSubtasks {
  id: string;
  name: string;
  description: string | null;
  status: string;
  priority: string;
  start_date: string | null;
  due_date: string | null;
  subtasks: Subtask[];
}

export interface Subtask {
  id: string;
  name: string;
  description: string | null;
  status: string;
  priority: string;
  estimated_hours: number | null;
}

export interface Notebook {
  id: string;
  title: string;
  content: string | null;
  type: string | null;
  tags: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface TimeEntry {
  id: string;
  hours: number;
  description: string | null;
  created_at: string;
}

export interface ProjectBudget {
  id: string;
  planned_budget: number;
  actual_cost: number;
  currency: string;
}
