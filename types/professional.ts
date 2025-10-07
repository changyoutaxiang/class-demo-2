// 专业项目管理类型定义

// ========================================
// AI功能相关类型
// ========================================

// 项目模板
export interface ProjectTemplate {
  id: string;
  name: string;
  category: string;
  keywords: string[];
  typical_structure: {
    phases: {
      name: string;
      duration_ratio: number;
      tasks: string[];
    }[];
  };
  common_risks: string[];
  best_practices: string[];
  avg_duration_days?: number;
  success_rate: number;
  usage_count: number;
  created_at: string;
  updated_at: string;
}

// 用户偏好
export interface UserPreference {
  id: string;
  preference_type: string;
  preference_data: unknown;
  usage_count: number;
  success_rate: number;
  created_at: string;
  updated_at: string;
}

// 项目拆解历史
export interface ProjectDecompositionHistory {
  id: string;
  original_description: string;
  generated_structure: unknown;
  user_modifications?: unknown;
  final_project_id?: string;
  template_used_id?: string;
  satisfaction_score?: number;
  processing_time?: number;
  ai_model_used?: string;
  created_at: string;
}

// ========================================
// AI问答系统相关类型
// ========================================

// 问答对话
export interface QAConversation {
  id: string;
  session_id: string;
  user_question: string;
  ai_response: string;
  context_sources: QASource[];
  response_rating?: number;
  processing_time?: number;
  token_usage?: {
    input: number;
    output: number;
    total: number;
  };
  created_at: string;
}

// 问答会话
export interface QASession {
  id: string;
  session_title?: string;
  conversation_count: number;
  created_at: string;
  updated_at: string;
}

// 知识源
export interface QASource {
  id: string;
  source_type: 'project' | 'task' | 'subtask' | 'notebook';
  source_id: string;
  title: string;
}

// 知识库条目
export interface KnowledgeBase {
  id: string;
  source_type: 'project' | 'task' | 'subtask' | 'notebook';
  source_id: string;
  title: string;
  content: string;
  content_vector?: number[];
  tags: string[];
  created_at: string;
  updated_at: string;
}

// 智能建议
export interface SmartSuggestion {
  id: string;
  suggestion_type: 'optimization' | 'risk_alert' | 'resource_reallocation' | 'timeline_adjustment';
  target_type: 'project' | 'task' | 'subtask';
  target_id: string;
  suggestion_title: string;
  suggestion_content: string;
  confidence_score: number;
  status: 'pending' | 'accepted' | 'rejected' | 'implemented';
  created_at: string;
  implemented_at?: string;
}

// 项目拆解请求
export interface ProjectDecomposeRequest {
  description: string;
  projectGroupId?: string;
  constraints?: {
    maxDuration?: number;
    teamSize?: number;
    budget?: number;
  };
}

// 项目拆解响应
export interface ProjectDecomposeResponse {
  project: ProjectStructure;
  confidence: number;
  alternatives?: ProjectStructure[];
  warnings?: string[];
  template_used?: ProjectTemplate;
  processing_time: number;
}

// 项目结构
export interface ProjectStructure {
  name: string;
  description: string;
  estimated_duration: number;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  category: string;
  tasks: TaskStructure[];
  risks?: string[];
  milestones?: string[];
  team_size?: number;
}

// 任务结构
export interface TaskStructure {
  name: string;
  description?: string;
  estimated_hours: number;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  subtasks?: SubtaskStructure[];
  dependencies?: string[];
}

// 子任务结构
export interface SubtaskStructure {
  name: string;
  description?: string;
  estimated_hours: number;
  priority: 'low' | 'medium' | 'high' | 'urgent';
}

// 记事本语义索引
export interface NotebookSemanticIndex {
  id: string;
  notebook_id: string;
  project_id?: string;
  task_id?: string;
  topics: string[];
  entities: string[];
  decisions: string[];
  problems: string[];
  solutions: string[];
  mentioned_tasks: string[];
  mentioned_risks: string[];
  temporal_refs: string[];
  importance: number;
  relevance: number;
  content_summary?: string;
  last_indexed_at?: string;
  created_at: string;
  updated_at: string;
}

// 问答交互
export interface QAInteraction {
  id: string;
  project_id?: string;
  question: string;
  answer: string;
  data_sources?: unknown;
  confidence?: number;
  response_time?: number;
  user_feedback?: 'helpful' | 'not_helpful' | 'partially_helpful';
  feedback_reason?: string;
  ai_model_used?: string;
  created_at: string;
}

// 问答请求
export interface QARequest {
  projectId: string;
  question: string;
  context?: {
    timeRange?: { start: Date; end: Date };
    includeArchived?: boolean;
    focusAreas?: string[];
  };
}

// 问答响应
export interface QAResponse {
  answer: string;
  confidence: number;
  sources: {
    type: 'notebook' | 'task' | 'risk' | 'budget';
    id: string;
    title: string;
    relevance: number;
    excerpt?: string;
  }[];
  suggestions?: string[];
  followUpActions?: string[];
  processing_time: number;
}

// 项目预算
export interface ProjectBudget {
  id: string;
  project_id: string;
  budget_id?: string;          // 预算编号
  budget_name?: string;        // 预算名称
  description?: string;        // 预算描述
  category?: string;           // 预算类别
  total_budget?: number;       // 总预算
  currency?: string;           // 货币
  planned_value?: number;      // 计划价值（单值）
  earned_value?: number;       // 挣得价值（单值）
  actual_cost?: number;        // 实际成本（单值）
  status?: string;             // 状态
  baseline_budget?: number;
  contingency_reserve?: number;
  management_reserve?: number;
  created_at?: string;
  updated_at?: string;
}

// 风险管理
export interface ProjectRisk {
  id: string;
  project_id: string;
  risk_id: string;  // R001, R002等
  risk_name: string;
  description?: string;
  category: 'technical' | 'schedule' | 'cost' | 'resource' | 'external' | 'quality';
  probability: 1 | 2 | 3 | 4 | 5;
  impact: 1 | 2 | 3 | 4 | 5;
  risk_score?: number;  // probability * impact
  status: 'identified' | 'assessed' | 'mitigated' | 'closed' | 'occurred';
  response_strategy?: 'avoid' | 'mitigate' | 'transfer' | 'accept';
  mitigation_plan?: string;
  contingency_plan?: string;
  owner?: string;
  due_date?: string;
  created_at: string;
  updated_at: string;
}

// 资源
export interface Resource {
  id: string;
  name: string;
  type: 'human' | 'equipment' | 'material' | 'financial';
  skills?: string[];
  department?: string;
  cost_per_hour?: number;
  availability_hours: number;
  efficiency_rating: number;
  created_at: string;
}

// 资源分配
export interface ResourceAllocation {
  id: string;
  resource_id: string;
  project_id?: string;
  task_id?: string;
  allocated_hours: number;
  start_date: string;
  end_date: string;
  utilization_rate?: number;
  created_at: string;
  resource?: Resource;  // 关联的资源信息
}

// 项目基线
export interface ProjectBaseline {
  id: string;
  project_id: string;
  baseline_name: string;
  baseline_type: 'schedule' | 'cost' | 'scope' | 'integrated';
  baseline_date: string;
  baseline_data: unknown;  // JSON数据
  is_current: boolean;
  approved_by?: string;
  created_at: string;
}

// 挣值管理指标
export interface EVMMetrics {
  plannedValue: number;  // 计划价值 (PV)
  earnedValue: number;   // 挣值 (EV)
  actualCost: number;    // 实际成本 (AC)
  costVariance: number;  // 成本偏差 (CV) = EV - AC
  scheduleVariance: number; // 进度偏差 (SV) = EV - PV
  costPerformanceIndex: number; // 成本绩效指数 (CPI) = EV / AC
  schedulePerformanceIndex: number; // 进度绩效指数 (SPI) = EV / PV
  budgetAtCompletion: number; // 预算总额 (BAC)
  estimateAtCompletion: number; // 完工估算 (EAC)
  estimateToComplete: number; // 完工尚需 (ETC)
  varianceAtCompletion: number; // 完工偏差 (VAC)
}

// 风险矩阵单元格
export interface RiskMatrixCell {
  probability: number;
  impact: number;
  level: 'low' | 'medium' | 'high' | 'critical';
  color: string;
  risks: ProjectRisk[];
}

// 风险分类统计
export interface RiskStatistics {
  total: number;
  byCategory: Record<string, number>;
  byStatus: Record<string, number>;
  byLevel: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
  averageScore: number;
  highestRisk?: ProjectRisk;
}

// 资源利用率
export interface ResourceUtilization {
  resource: Resource;
  totalAllocatedHours: number;
  utilizationRate: number;  // 百分比
  projects: Array<{
    project_id: string;
    project_name?: string;
    allocated_hours: number;
  }>;
  isOverallocated: boolean;
}

// 成本绩效报告
export interface CostPerformanceReport {
  project_id: string;
  period: string;  // 报告期间
  budget: ProjectBudget;
  metrics: EVMMetrics;
  trend: 'improving' | 'stable' | 'declining';
  recommendations: string[];
}

// 风险响应计划
export interface RiskResponsePlan {
  risk_id: string;
  strategy: 'avoid' | 'mitigate' | 'transfer' | 'accept';
  actions: Array<{
    description: string;
    responsible: string;
    due_date: string;
    status: 'pending' | 'in_progress' | 'completed';
  }>;
  triggers: string[];  // 触发条件
  cost_estimate?: number;
  effectiveness?: number;  // 1-5
}

// 三点估算
export interface ThreePointEstimate {
  id: string;
  task_id: string;
  subtask_id?: string;
  optimistic: number;     // 乐观估算 (O)
  most_likely: number;    // 最可能估算 (M)
  pessimistic: number;    // 悲观估算 (P)
  expected: number;       // 期望时间 (TE) = (O + 4M + P) / 6
  standard_deviation: number; // 标准差 (σ) = (P - O) / 6
  variance: number;       // 方差 (σ²)
  confidence_level: number; // 置信水平 (68%, 95%, 99.7%)
  unit: 'hours' | 'days' | 'weeks';
  created_at: string;
  updated_at: string;
}

// PERT分析结果
export interface PERTAnalysis {
  task_id: string;
  three_point_estimate: ThreePointEstimate;
  probability_ranges: Array<{
    confidence: number;  // 68%, 95%, 99.7%
    min_duration: number;
    max_duration: number;
  }>;
  risk_assessment: {
    schedule_risk: 'low' | 'medium' | 'high';
    variability: number;  // 变异系数
    buffer_recommendation: number;  // 建议缓冲时间
  };
}

// 关键路径节点
export interface CriticalPathNode {
  task_id: string;
  task_name: string;
  duration: number;
  early_start: number;    // 最早开始时间 (ES)
  early_finish: number;   // 最早完成时间 (EF)
  late_start: number;     // 最晚开始时间 (LS)
  late_finish: number;    // 最晚完成时间 (LF)
  total_float: number;    // 总浮动时间 (TF) = LS - ES
  free_float: number;     // 自由浮动时间 (FF)
  is_critical: boolean;   // 是否为关键路径
  predecessors: string[]; // 前置任务
  successors: string[];   // 后续任务
}

// 关键路径分析
export interface CriticalPathAnalysis {
  project_id: string;
  nodes: CriticalPathNode[];
  critical_path: string[];  // 关键路径任务ID序列
  project_duration: number;
  critical_path_duration: number;
  analysis_date: string;
  recommendations: Array<{
    type: 'resource_optimization' | 'schedule_compression' | 'risk_mitigation';
    description: string;
    impact: number;  // 影响程度 1-5
    effort: number;  // 实施难度 1-5
  }>;
}

// 进度预警规则
export interface ScheduleAlert {
  id: string;
  project_id: string;
  rule_type: 'delay_risk' | 'critical_path_extension' | 'resource_conflict' | 'milestone_risk';
  severity: 'low' | 'medium' | 'high' | 'critical';
  trigger_condition: string;  // 触发条件描述
  current_value: number;      // 当前值
  threshold_value: number;    // 阈值
  message: string;
  recommended_actions: string[];
  is_active: boolean;
  created_at: string;
  resolved_at?: string;
}

// 预算统计
export interface BudgetStatistics {
  total: number;
  byStatus: Record<string, number>;
  byCategory: Record<string, number>;
  totalBudget: number;
  totalActual: number;
  totalEarned: number;
  costVariance: number;
  scheduleVariance: number;
  costPerformanceIndex: number;
  schedulePerformanceIndex: number;
}