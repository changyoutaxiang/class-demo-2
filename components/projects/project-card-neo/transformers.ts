import { differenceInCalendarDays, isAfter, isBefore } from "date-fns";
import type { Project, ProjectKeyResult, ProjectRiskEntry, Task } from "@/types";
import type { FeaturedProject } from "@/types/workspace";
import type { ProjectCardSummary } from "./index";

interface BaseTransformOptions {
  href?: string;
  documents?: ProjectCardSummary["documents"];
  ownerOverride?: ProjectCardSummary["owner"];
}

export interface ProjectTransformOptions extends BaseTransformOptions {
  hrefBuilder?: (project: Project) => string;
}

export interface FeaturedProjectTransformOptions extends BaseTransformOptions {
  hrefBuilder?: (project: FeaturedProject) => string;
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

  // 同一数据源优先策略: 优先使用budget_detail(保证total_budget和actual_cost来自同一表)
  if (detail && hasValue(detail.total_budget)) {
    // 开发环境日志
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      console.debug(`[Budget] Project ${project.id}: 使用 budget_detail`, {
        total: detail.total_budget,
        actual: detail.actual_cost ?? 0,
      });
    }
    return {
      budgetTotal: detail.total_budget,
      budgetUsed: detail.actual_cost ?? 0,
    };
  }

  // 降级: 使用项目基础字段
  if (hasValue(project.budget)) {
    // 开发环境日志
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      console.debug(`[Budget] Project ${project.id}: 使用 project.budget`, {
        budget: project.budget,
        tasks_actual: project.tasks_actual_cost,
        actual: project.actual_cost,
      });
    }
    return {
      budgetTotal: project.budget,
      budgetUsed: project.tasks_actual_cost ?? project.actual_cost ?? 0,
    };
  }

  // 最后降级: 使用计算字段
  if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
    console.debug(`[Budget] Project ${project.id}: 使用计算字段`, {
      total: project.total_budget,
      actual: project.actual_cost,
    });
  }
  return {
    budgetTotal: project.total_budget ?? null,
    budgetUsed: project.actual_cost ?? 0,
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

const deriveOwner = (
  ownerRaw: Project["owner"],
  override?: ProjectCardSummary["owner"]
): ProjectCardSummary["owner"] => {
  if (override) return override;
  if (!ownerRaw) return null;

  if (typeof ownerRaw === "string") {
    return {
      id: ownerRaw,
      name: ownerRaw,
    };
  }

  return ownerRaw as ProjectCardSummary["owner"];
};

export const projectToCardSummary = (
  project: Project,
  options: ProjectTransformOptions = {}
): ProjectCardSummary => {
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
    owner: deriveOwner(project.owner, options.ownerOverride),
    isFeatured: Boolean((project as any).is_featured),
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
  options: FeaturedProjectTransformOptions = {}
): ProjectCardSummary => {
  const href = options.href ?? options.hrefBuilder?.(project);

  const taskTotal = project.taskStats?.active ?? project.taskStats?.total ?? 0;
  const taskCompleted = project.taskStats?.completed ?? 0;
  const taskProgress = taskTotal > 0 ? clamp((taskCompleted / taskTotal) * 100) : 0;
  const timeProgress = calculateTimeProgress(project.startDate ?? undefined, project.endDate ?? undefined);

  // 使用 FeaturedProject 中的预算数据
  const budgetTotal = project.budget ?? null;
  const budgetUsed = project.allocatedBudget ?? null;

  // 提取进行中的任务（与 projectToCardSummary 保持一致）
  const inProgressTasks = project.tasks
    ? project.tasks
        .filter((task) => task.status === "in_progress")
        .sort((a, b) => {
          if (!a.due_date && !b.due_date) return 0;
          if (!a.due_date) return 1;
          if (!b.due_date) return -1;
          return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
        })
        .map((task) => ({
          id: task.id,
          title: task.name,
          status: task.status ?? "in_progress",
          deadline: task.due_date ?? null,
        }))
    : [];

  return {
    id: project.id,
    name: project.name,
    description: project.description ?? null,
    priority: project.priority,
    status: project.status,
    projectGroupName: project.projectGroup?.name ?? null,
    owner: options.ownerOverride ?? project.owner ?? null,
    isFeatured: true,
    okrObjective: project.okrObjective ?? null,
    okrKeyResults: ensureKeyResults(project.okrKeyResults),
    documents: options.documents ?? [],
    progress: {
      timeProgress,
      taskProgress,
      taskCompleted,
      taskTotal,
      budgetTotal,
      budgetUsed,
    },
    inProgressTasks,
    risks: ensureRisks(project.riskRegister),
    updatedAt: project.updatedAt,
    href,
  };
};
