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

const pickBudget = (project: Project) => {
  const detail = project.budget_detail;
  const budgetTotal =
    (typeof project.total_budget === "number" ? project.total_budget : null) ??
    (detail && typeof detail.total_budget === "number" ? detail.total_budget : null) ??
    (typeof project.budget === "number" ? project.budget : null);

  const budgetUsed =
    (typeof project.actual_cost === "number" ? project.actual_cost : null) ??
    (detail && typeof detail.actual_cost === "number" ? detail.actual_cost : null) ??
    (typeof project.tasks_actual_cost === "number" ? project.tasks_actual_cost : null);
  return {
    budgetTotal,
    budgetUsed,
  };
};

const ensureKeyResults = (krs?: ProjectKeyResult[] | null) => (Array.isArray(krs) ? krs : []);

const ensureRisks = (risks?: ProjectRiskEntry[] | null) => (Array.isArray(risks) ? risks : []);

const selectNextTask = (tasks?: Task[] | null): ProjectCardSummary["nextTask"] => {
  if (!tasks || tasks.length === 0) return undefined;
  const candidates = tasks
    .filter((task) => task.status === "in_progress")
    .filter((task) => Boolean(task.due_date))
    .sort((a, b) => new Date(a.due_date || 0).getTime() - new Date(b.due_date || 0).getTime());

  if (candidates.length === 0) {
    return undefined;
  }

  const first = candidates[0];
  return {
    id: first.id,
    title: first.name,
    status: first.status ?? "in_progress",
    deadline: first.due_date ?? null,
  };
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
    nextTask: selectNextTask(project.tasks),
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
      budgetTotal: null,
      budgetUsed: null,
    },
    nextTask: undefined,
    risks: ensureRisks(project.riskRegister),
    updatedAt: project.updatedAt,
    href,
  };
};
