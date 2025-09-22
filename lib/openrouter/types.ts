export interface ProjectDecomposition {
  summary: string;
  total_estimated_hours: number;
  suggested_team_size?: number;
  risk_factors?: string[];
  tasks: TaskDecomposition[];
}

export interface TaskDecomposition {
  name: string;
  description: string;
  priority: "urgent" | "high" | "medium" | "low";
  estimated_hours: number;
  status: "planning" | "todo" | "in_progress" | "done" | "blocked" | "pending";
  owner?: string;
  subtasks?: SubtaskDecomposition[];
}

export interface SubtaskDecomposition {
  name: string;
  description?: string;
  priority: "urgent" | "high" | "medium" | "low";
  estimated_hours: number;
  status: "todo" | "in_progress" | "done" | "blocked";
  owner?: string;
}

export interface RiskAnalysis {
  risk_level: "low" | "medium" | "high";
  delay_probability: number;
  critical_paths: string[];
  risk_factors: RiskFactor[];
  recommendations: Recommendation[];
  estimated_completion_date: string;
  confidence_level: number;
}

export interface RiskFactor {
  factor: string;
  impact: "low" | "medium" | "high";
  probability: "low" | "medium" | "high";
  mitigation: string;
}

export interface Recommendation {
  priority: "urgent" | "high" | "medium" | "low";
  action: string;
  expected_impact: string;
}

export interface SmartReport {
  title: string;
  period: string;
  summary: string;
  highlights: string[];
  achievements: Achievement[];
  in_progress: InProgressItem[];
  blockers: Blocker[];
  next_steps: string[];
  metrics: ReportMetrics;
}

export interface Achievement {
  task: string;
  impact: string;
  completion_date: string;
}

export interface InProgressItem {
  task: string;
  progress: number;
  expected_completion: string;
}

export interface Blocker {
  issue: string;
  impact: string;
  proposed_solution: string;
}

export interface ReportMetrics {
  tasks_completed: number;
  tasks_in_progress: number;
  overall_progress: number;
  efficiency_score: number;
}

export interface NaturalLanguageIntent {
  intent: "create_task" | "update_task" | "query_status" | "generate_report" | "other";
  action?: {
    type: string;
    params: Record<string, any>;
  };
  confidence: number;
  clarification_needed: boolean;
  clarification_question?: string;
}