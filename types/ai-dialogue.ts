export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date | string;
  metadata?: {
    questionType?: QuestionType;
    dimension?: QualityDimension;
  };
}

export type QuestionType = 'clarification' | 'exploration' | 'challenge' | 'synthesis';

export type QualityDimension = 'clarity' | 'depth' | 'readiness' | 'health';

export interface ConversationQuality {
  clarity: number;
  depth: number;
  readiness: number;
  health: number;
  confidence: number;
  detailedScores: {
    clarity: QualityDetail;
    depth: QualityDetail;
    readiness: QualityDetail;
    health: QualityDetail;
  };
}

export interface QualityDetail {
  score: number;
  reasoning: string;
  improvements: string[];
}

export interface ProjectIntent {
  understood: boolean;
  projectType: string;
  mainGoal: string;
  keyAspects: string[];
  uncertainties: string[];
  confidence: number;
}

export interface GeneratedQuestion {
  question: string;
  type: QuestionType;
  targetDimension: QualityDimension;
  reasoning: string;
  priority: number;
}

export type TerminationDecision = 'ready' | 'pause' | 'continue';

export interface TerminationAnalysis {
  decision: TerminationDecision;
  reasoning: string;
  confidence: number;
  nextSteps?: string[];
  qualityGaps?: {
    dimension: QualityDimension;
    currentScore: number;
    targetScore: number;
    recommendations: string[];
  }[];
}

export interface AIGeneratedStructure {
  project: {
    name: string;
    description: string;
    projectGroupId: string;
    projectGroupName: string;
    matchReasoning: string;
    startDate: string;
    endDate: string;
    priority: 'low' | 'medium' | 'high';
    status: string;
  };
  tasks: Array<{
    name: string;
    description: string;
    priority: 'low' | 'medium' | 'high';
    estimatedHours: number;
    subtasks: Array<{
      title: string;
      description: string;
      estimatedHours: number;
      priority: 'low' | 'medium' | 'high';
    }>;
  }>;
}

export interface ConversationState {
  conversationId: string;
  messages: ConversationMessage[];
  quality: ConversationQuality;
  intent: ProjectIntent;
  roundCount: number;
  status: 'active' | 'completed' | 'paused';
}

export interface AIDialogueRequest {
  conversationId?: string;
  userMessage: string;
  conversationHistory?: ConversationMessage[];
}

export interface AIDialogueResponse {
  conversationId: string;
  assistantMessage: string;
  quality: ConversationQuality;
  intent: ProjectIntent;
  terminationAnalysis: TerminationAnalysis;
  suggestedQuestions?: string[];
  canGenerateProject: boolean;
  usage?: TokenUsage; // AI 调用的 token 使用情况
  modelUsed?: string; // 使用的模型 ID
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCost: number;
}

// 数据库 tokens_used 字段的格式(用于 ai_generation_logs 表)
export interface TokensUsedFormat {
  input: number;
  output: number;
  total: number;
  cost: number;
}

// 转换函数: TokenUsage -> TokensUsedFormat
export function convertTokenUsageToTokensUsed(usage: TokenUsage | null | undefined): TokensUsedFormat {
  return {
    input: usage?.promptTokens ?? 0,
    output: usage?.completionTokens ?? 0,
    total: usage?.totalTokens ?? 0,
    cost: usage?.estimatedCost ?? 0,
  };
}

export interface AIGenerationLog {
  id: string;
  conversationId: string;
  userInput: string;
  clarifiedRequirements: Record<string, unknown>;
  generatedStructure: AIGeneratedStructure;
  matchedProjectGroupId: string;
  matchConfidence: number;
  matchReasoning: string;
  executionStatus: 'pending' | 'success' | 'failed';
  createdProjectId?: string;
  errorMessage?: string;
  modelUsed: string;
  tokensUsed: TokensUsedFormat; // 使用数据库格式
  generationTimeMs: number;
  createdAt: Date;
}