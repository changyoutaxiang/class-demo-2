import { differenceInCalendarDays, isAfter, isBefore } from "date-fns";
import type { Project, ProjectKeyResult, ProjectRiskEntry, Task } from "@/types";
import type { FeaturedProject } from "@/types/workspace";
import { parseOwnerMeta, UUID_REGEX } from "@/lib/utils/project-owner";
import type { ProjectCardSummary } from "./index";

interface BaseTransformOptions {
  href?: string;
  documents?: ProjectCardSummary["documents"];
  ownerOverride?: ProjectCardSummary["owner"];
}

export interface ProjectTransformOptions extends BaseTransformOptions {
  hrefBuilder?: (project: Project) => string;
}

const clamp = (value: number, min = 0, max = 100) => Math.min(Math.max(value, min), max);

const calculateTimeProgress = (start?: string | null, end?: string | null) => {
  if (!start || !end) return 0;
  const startDate = new Date(start);
  const endDate = new Date(end);
  const today = new Date();

  if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime())) {
    return 0;
  }

  if (isBefore(endDate, startDate)) {
    return 100;
  }

  if (isBefore(today, startDate)) {
    return 0;
  }

  if (isAfter(today, endDate)) {
    return 100;
  }

  const totalDays = Math.max(differenceInCalendarDays(endDate, startDate), 1);
  const elapsedDays = differenceInCalendarDays(today, startDate);
  return clamp((elapsedDays / totalDays) * 100);
};

// 辅助函数: 精确检查数值是否存在(区分null/undefined和0)
const hasValue = (val: number | null | undefined): val is number =>
  val !== null && val !== undefined;

const pickBudget = (project: Project) => {
  const detail = project.budget_detail;

  // 预算总额优先级: budget_detail > budget > total_budget
  const budgetTotal =
    (detail && hasValue(detail.total_budget)) ? detail.total_budget :
    hasValue(project.budget) ? project.budget :
    project.total_budget ?? null;

  // 实际成本优先级策略 (只考虑项目级别，不考虑任务级别):
  // 1. 优先使用 budget_detail.actual_cost (来自project_budgets表，最准确)
  // 2. 其次使用 projects.actual_cost (项目级别的字段)
  // 注意: 任务没有预算概念，tasks_actual_cost不使用
  const budgetUsed =
    (detail && hasValue(detail.actual_cost)) ? detail.actual_cost :
    project.actual_cost ?? 0;

  // 开发环境日志 - 详细追踪
  if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
    console.group(`[Budget Debug] Project: ${project.name} (${project.id})`);
    console.log('📦 原始数据:', {
      'budget_detail?.actual_cost': detail?.actual_cost,
      'project.actual_cost': project.actual_cost,
      'budget_detail?.total_budget': detail?.total_budget,
      'project.budget': project.budget,
      'project.total_budget': project.total_budget,
    });
    console.log('🔍 hasValue检查:', {
      'hasValue(detail?.actual_cost)': detail && hasValue(detail.actual_cost),
      'hasValue(actual_cost)': hasValue(project.actual_cost),
      'hasValue(detail?.total_budget)': detail && hasValue(detail.total_budget),
      'hasValue(budget)': hasValue(project.budget),
    });
    console.log('✅ 最终结果:', {
      budgetTotal,
      budgetUsed,
      '预算数据源': (detail && hasValue(detail.total_budget)) ? 'budget_detail.total_budget' :
                    hasValue(project.budget) ? 'project.budget' :
                    'total_budget',
      '成本数据源': (detail && hasValue(detail.actual_cost)) ? 'budget_detail.actual_cost' :
                    'project.actual_cost或0'
    });
    console.groupEnd();
  }

  return {
    budgetTotal,
    budgetUsed,
  };
};

const ensureKeyResults = (krs?: ProjectKeyResult[] | null) => (Array.isArray(krs) ? krs : []);

const ensureRisks = (risks?: ProjectRiskEntry[] | null) => (Array.isArray(risks) ? risks : []);

const selectInProgressTasks = (tasks?: Task[] | null): ProjectCardSummary["inProgressTasks"] => {
  if (!tasks || tasks.length === 0) return [];

  // 筛选出所有"进行中"的任务
  const inProgressTasks = tasks.filter((task) => task.status === "in_progress");

  // 按完成日期排序（有完成日期的排在前面）
  const sorted = inProgressTasks.sort((a, b) => {
    if (!a.due_date && !b.due_date) return 0;
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
  });

  // 返回所有进行中的任务
  return sorted.map((task) => ({
    id: task.id,
    title: task.name,
    status: task.status ?? "in_progress",
    deadline: task.due_date ?? null,
  }));
};

const normalizeOwnerProfile = (value: unknown): ProjectCardSummary["owner"] | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const meta = parseOwnerMeta(value);
  let id = typeof meta.id === "string" ? meta.id.trim() : undefined;
  let name = typeof meta.name === "string" ? meta.name.trim() : undefined;
  const avatar = typeof meta.avatar === "string" ? meta.avatar : null;

  if (!name && id && !UUID_REGEX.test(id)) {
    name = id;
  }

  if (!name && typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed) {
      name = trimmed;
      if (!id && UUID_REGEX.test(trimmed)) {
        id = trimmed;
      }
    }
  }

  if (!name && !id) {
    return null;
  }

  return {
    id: id ?? null,
    name: name ?? id ?? "",
    avatar,
  };
};

const deriveOwner = (
  ownerProfile: any,
  override?: ProjectCardSummary["owner"]
): ProjectCardSummary["owner"] => {
  const overrideProfile = normalizeOwnerProfile(override);
  if (overrideProfile) {
    return overrideProfile;
  }

  return normalizeOwnerProfile(ownerProfile);
};

export const projectToCardSummary = (
  project: Project,
  options: ProjectTransformOptions = {}
): ProjectCardSummary => {
  const ownerProfileOverride =
    options.ownerOverride ??
    normalizeOwnerProfile((project as any)?.owner_profile ?? null) ??
    undefined;

  const taskTotal =
    project.active_task_count ??
    project.task_count ??
    (Array.isArray(project.tasks) ? project.tasks.length : 0);

  const taskCompleted =
    project.completed_tasks ??
    (Array.isArray(project.tasks)
      ? project.tasks.filter((task) => task.status === "done").length
      : 0);

  const baseProgress =
    project.progress ??
    (typeof project.progress_percentage === "number" ? project.progress_percentage : undefined);

  const taskProgress =
    baseProgress !== undefined && Number.isFinite(baseProgress)
      ? clamp(baseProgress)
      : taskTotal > 0
        ? clamp((taskCompleted / taskTotal) * 100)
        : 0;

  const timeProgress = calculateTimeProgress(project.start_date ?? undefined, project.estimated_end_date ?? undefined);
  const { budgetTotal, budgetUsed } = pickBudget(project);

  const href = options.href ?? options.hrefBuilder?.(project);

  return {
    id: project.id,
    name: project.name,
    description: project.description ?? null,
    priority: (project.priority as ProjectCardSummary["priority"]) ?? "medium",
    status: project.status ?? "planning",
    projectGroupName: (project as any).group_name ?? null,
    owner: deriveOwner((project as any).owner_profile, ownerProfileOverride),
    isFeatured: Boolean((project as any).is_featured),
    isCategoryPinned: Boolean((project as any).is_category_pinned),
    okrObjective: project.okr_objective ?? null,
    okrKeyResults: ensureKeyResults(project.okr_key_results),
    documents: options.documents ?? [],
    progress: {
      timeProgress,
      taskProgress,
      taskCompleted,
      taskTotal,
      budgetTotal,
      budgetUsed,
    },
    inProgressTasks: selectInProgressTasks(project.tasks),
    risks: ensureRisks(project.risk_register),
    updatedAt: project.updated_at ?? null,
    href,
  };
};

export const featuredProjectToCardSummary = (
  project: FeaturedProject,
  options: BaseTransformOptions = {}
): ProjectCardSummary => {
  const taskStats = project.taskStats ?? { total: 0, completed: 0, active: 0 };
  const taskTotal =
    typeof taskStats.active === "number" ? taskStats.active :
    typeof taskStats.total === "number" ? taskStats.total :
    0;
  const taskCompleted = typeof taskStats.completed === "number" ? taskStats.completed : 0;
  const taskProgress = taskTotal > 0 ? clamp((taskCompleted / taskTotal) * 100) : 0;

  const ownerProfile =
    normalizeOwnerProfile(options.ownerOverride) ??
    normalizeOwnerProfile((project as any).owner_profile);

  return {
    id: project.id,
    name: project.name,
    description: project.description ?? null,
    priority: (project.priority as ProjectCardSummary["priority"]) ?? "medium",
    status: project.status ?? "planning",
    projectGroupName: project.projectGroup?.name ?? null,
    owner: ownerProfile,
    isFeatured: true,
    isCategoryPinned: false,
    okrObjective: project.okrObjective ?? null,
    okrKeyResults: ensureKeyResults(project.okrKeyResults),
    documents: options.documents ?? [],
    progress: {
      timeProgress: 0,
      taskProgress,
      taskCompleted,
      taskTotal,
      budgetTotal: null,
      budgetUsed: null,
    },
    inProgressTasks: [],
    risks: ensureRisks(project.riskRegister),
    updatedAt: project.updatedAt ?? null,
    href: options.href ?? undefined,
  };
};
