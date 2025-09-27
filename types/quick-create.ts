export type ContentType = 'task' | 'project' | 'note' | 'auto';

export type TaskStatus = 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export type PriorityCN = '低' | '中' | '高' | '紧急';
export type ProjectStatusCN = '规划中' | '进行中' | '已暂停' | '已完成' | '已取消';

export interface QuickAnalyzeRequest {
  text: string;
  type: ContentType;
  context?: {
    currentPage?: string;
    projectId?: string;
    projectGroupId?: string;
  };
}

export interface TaskData {
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  due_date: string | null;
  suggested_project?: string | null;
}

export interface ProjectData {
  name: string;
  description: string;
  priority: PriorityCN;
  status: ProjectStatusCN;
  start_date?: string;
  estimated_end_date?: string;
  owner?: string;
}

export interface NoteData {
  title: string;
  content: string;
  tags: string[];
  is_favorite: boolean;
  project_id?: string | null;
  task_id?: string | null;
}

export interface SmartMatching {
  projectGroupId?: string;
  projectGroupName?: string;
  projectId?: string;
  projectName?: string;
  taskId?: string;
  taskName?: string;
  confidence: number;
  reason: string;
}

export type AutoResultTask = {
  detectedType: 'task';
  confidence: number;
  data: TaskData;
  reason: string;
};

export type AutoResultProject = {
  detectedType: 'project';
  confidence: number;
  data: ProjectData;
  reason: string;
};

export type AutoResultNote = {
  detectedType: 'note';
  confidence: number;
  data: NoteData;
  reason: string;
};

export type AutoResult = AutoResultTask | AutoResultProject | AutoResultNote;

export interface QuickAnalyzeSuccessResponse {
  success: true;
  data: {
    type: ContentType;
    content: TaskData | ProjectData | NoteData | AutoResult;
    smartMatching?: SmartMatching;
  };
  message?: string;
}

export interface QuickAnalyzeErrorResponse {
  success: false;
  error: string;
  code?: string;
}

export type QuickAnalyzeResponse = QuickAnalyzeSuccessResponse | QuickAnalyzeErrorResponse;