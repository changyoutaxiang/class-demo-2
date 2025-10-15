/**
 * AI项目拆解助手类型定义
 *
 * 支持两种模式:
 * 1. 引导式输入(guided): AI主动追问,逐步完善项目信息
 * 2. 一次性输入(one-shot): 用户快速提供完整信息,AI直接生成
 */

// ==================== 基础类型 ====================

/** 拆解模式 */
export type PlannerMode = 'guided' | 'one-shot';

/** 拆解阶段 */
export type PlannerStage =
  | 'input'        // 初始输入
  | 'clarifying'   // 澄清问答(仅guided模式)
  | 'generating'   // AI生成中
  | 'preview'      // 结果预览
  | 'error';       // 错误状态

/** 对话消息 */
export interface PlannerMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;  // ISO 8601格式: "2025-10-15T10:30:00Z"
  metadata?: {
    questionRound?: number;  // 第几轮问答
    isSkipped?: boolean;     // 用户是否跳过了该问题
  };
}

// ==================== 请求/响应类型 ====================

/** 拆解请求 */
export interface PlannerRequest {
  mode: PlannerMode;
  conversation: PlannerMessage[];
  metadata?: {
    maxClarifyingRounds?: number;  // 最大问答轮次(默认3)
    projectPriority?: 'low' | 'medium' | 'high';
    forceGenerate?: boolean;       // 强制生成(跳过质量检查)
  };
}

/** 项目摘要 */
export interface ProjectSummary {
  name: string;
  goal: string;
  successCriteria: string[];
  stakeholders: string[];
  timeline?: {
    start?: string;
    end?: string;
  };
  risks?: string[];
  priority?: 'low' | 'medium' | 'high';
  status?: string;
}

/** 任务信息 */
export interface TaskInfo {
  title: string;
  description: string;
  owner?: string;
  estimate?: string;  // 例如: "3天", "2周"
  dependencies?: string[];
  notes?: string;
  priority?: 'low' | 'medium' | 'high';
}

/** 拆解响应 */
export interface PlannerResponse {
  project: ProjectSummary;
  tasks: TaskInfo[];
  assumptions: string[];  // AI做出的关键假设
  suggestedNextSteps?: string[];
  confidence?: number;    // 拆解结果的置信度(0-1)
}

/** 澄清问题 */
export interface ClarifyingQuestion {
  question: string;
  category: 'goal' | 'scope' | 'resource' | 'timeline' | 'risk';
  reasoning: string;  // AI为何提出这个问题
  priority: number;   // 优先级(1-10)
}

/** 澄清响应 */
export interface ClarifyResponse {
  questions: ClarifyingQuestion[];
  currentRound: number;
  totalRounds: number;
  canSkip: boolean;
  canGenerate: boolean;  // 是否已经可以生成项目
  qualitySummary?: {
    clarity: number;
    completeness: number;
    confidence: number;
  };
}

// ==================== 状态管理类型 ====================

/** Planner状态 */
export interface PlannerState {
  // 模式与阶段
  mode: PlannerMode;
  stage: PlannerStage;

  // 对话历史
  conversation: PlannerMessage[];
  currentRound: number;
  maxRounds: number;

  // 生成结果
  result: PlannerResponse | null;

  // UI状态
  isLoading: boolean;
  error: string | null;

  // 澄清问答状态(仅guided模式)
  clarifyingQuestions: ClarifyingQuestion[];
  skippedQuestions: number[];

  // 编辑状态
  editedProject: Partial<ProjectSummary> | null;
  editedTasks: Record<number, Partial<TaskInfo>>;  // taskIndex -> edits (使用Record代替Map以支持JSON序列化)
}

/** Store Actions */
export interface PlannerActions {
  // 模式控制
  setMode: (mode: PlannerMode) => void;
  setStage: (stage: PlannerStage) => void;

  // 对话管理
  addMessage: (message: PlannerMessage) => void;
  clearConversation: () => void;

  // 澄清问答
  setClarifyingQuestions: (questions: ClarifyingQuestion[]) => void;
  skipQuestion: (questionIndex: number) => void;
  answerQuestion: (answer: string) => void;

  // 生成控制
  startGeneration: () => void;
  setResult: (result: PlannerResponse) => void;
  regenerate: () => void;

  // 编辑功能
  updateProject: (updates: Partial<ProjectSummary>) => void;
  updateTask: (taskIndex: number, updates: Partial<TaskInfo>) => void;
  deleteTask: (taskIndex: number) => void;

  // 错误处理
  setError: (error: string | null) => void;

  // 重置
  reset: () => void;
}

// ==================== API接口类型 ====================

/** 澄清API请求 */
export interface ClarifyApiRequest {
  mode: 'guided';
  initialInput: string;
  conversationHistory?: PlannerMessage[];
  currentRound?: number;
}

/** 澄清API响应 */
export interface ClarifyApiResponse {
  success: boolean;
  data?: ClarifyResponse;
  error?: string;
}

/** 生成API请求 */
export interface GenerateApiRequest {
  mode: PlannerMode;
  conversation: PlannerMessage[];
  metadata?: {
    forceGenerate?: boolean;
    projectGroupId?: string;
  };
}

/** 生成API响应 */
export interface GenerateApiResponse {
  success: boolean;
  data?: PlannerResponse;
  error?: string;
  details?: string;
}

/** 导出API请求 */
export interface ExportApiRequest {
  project: ProjectSummary;
  tasks: TaskInfo[];
  assumptions: string[];
  format: 'markdown' | 'json';
}

/** 导出API响应 */
export interface ExportApiResponse {
  success: boolean;
  data?: {
    content: string;
    filename: string;
  };
  error?: string;
}

// ==================== 工具类型 ====================

/** 质量评分 */
export interface QualityScore {
  clarity: number;      // 需求清晰度(0-10)
  completeness: number; // 信息完整度(0-10)
  feasibility: number;  // 可行性(0-10)
  confidence: number;   // 总体置信度(0-1)
}

/** 拆解统计 */
export interface PlannerStats {
  totalRounds: number;
  questionsAsked: number;
  questionsSkipped: number;
  generationTimeMs: number;
  tokensUsed?: number;
  modelUsed?: string;
}
