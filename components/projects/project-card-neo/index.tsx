"use client";

import { memo, useMemo } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  Plus,
  LayoutGrid,
  HelpCircle,
  StickyNote,
  FileText,
  Sparkles,
  Edit,
  Archive,
  Trash2,
  Zap,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { ProjectKeyResult, ProjectRiskEntry, ProjectStatus, TaskStatus } from "@/types";

export interface ProjectCardQuickActions {
  onAddTask?: () => void;
  onViewDashboard?: () => void;
  onAIChat?: () => void;
  onViewNotebook?: () => void;
  onGenerateReport?: () => void;
  onToggleFeatured?: () => void;
  onEdit?: () => void;
  onArchive?: () => void;
  onDelete?: () => void;
}

export interface ProjectCardSummary {
  id: string;
  name: string;
  description?: string | null;
  priority: "urgent" | "high" | "medium" | "low";
  status: ProjectStatus | string;
  projectGroupName?: string | null;
  owner?: {
    id?: string | null;
    name: string;
    avatar?: string | null;
  } | null;
  isFeatured?: boolean;
  okrObjective?: string | null;
  okrKeyResults: ProjectKeyResult[];
  documents: Array<{
    id?: string;
    title: string;
    url?: string;
    icon?: ReactNode;
  }>;
  progress: {
    timeProgress: number; // 0-100
    taskProgress: number; // 0-100
    taskCompleted: number;
    taskTotal: number;
    budgetUsed?: number | null;
    budgetTotal?: number | null;
  };
  nextTask?: {
    id?: string;
    title: string;
    status: TaskStatus | string;
    deadline?: string | null;
    url?: string;
  };
  risks: ProjectRiskEntry[];
  updatedAt?: string | null;
  href?: string;
}

export interface ProjectCardNeoProps extends ProjectCardQuickActions {
  data: ProjectCardSummary;
  className?: string;
  isTogglingFeatured?: boolean;
  onClick?: () => void;
}

const PRIORITY_TEXT: Record<ProjectCardSummary["priority"], string> = {
  urgent: "紧急",
  high: "高",
  medium: "中",
  low: "低",
};

const PRIORITY_COLOR: Record<ProjectCardSummary["priority"], string> = {
  urgent: "bg-red-500/10 text-red-400 border-red-400/30",
  high: "bg-orange-500/10 text-orange-400 border-orange-400/30",
  medium: "bg-blue-500/10 text-blue-400 border-blue-400/30",
  low: "bg-slate-500/10 text-slate-400 border-slate-400/30",
};

const STATUS_TEXT: Record<string, string> = {
  planning: "规划中",
  in_progress: "进行中",
  completed: "已完成",
  archived: "已归档",
};

const STATUS_DOT: Record<string, string> = {
  planning: "bg-slate-500",
  in_progress: "bg-blue-500",
  completed: "bg-emerald-500",
  archived: "bg-amber-500",
};

const MAX_RISKS_DISPLAY = 3;

const formatPercent = (value: number) => `${Math.round(Math.min(Math.max(value, 0), 100))}%`;

const formatDate = (date?: string | null) => {
  if (!date) return "未设置";
  try {
    return new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium" }).format(new Date(date));
  } catch (error) {
    console.warn("Invalid date for ProjectCardNeo", date, error);
    return date.slice(0, 10);
  }
};

const formatBudget = (value?: number | null) => {
  if (value === null || value === undefined) return "—";
  if (Math.abs(value) >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  return value.toFixed(0);
};

interface SectionProps {
  children: React.ReactNode;
  className?: string;
}

const Section = ({ children, className }: SectionProps) => (
  <div
    className={cn(
      "rounded-xl border border-white/5 bg-white/[0.03] px-4 py-3 backdrop-blur-sm",
      className
    )}
  >
    {children}
  </div>
);

const Header = memo(function Header({
  data,
  actions,
  isTogglingFeatured,
  onClick,
}: {
  data: ProjectCardSummary;
  actions: ProjectCardQuickActions;
  isTogglingFeatured?: boolean;
  onClick?: () => void;
}) {
  const {
    onAddTask,
    onViewDashboard,
    onAIChat,
    onViewNotebook,
    onGenerateReport,
    onToggleFeatured,
    onEdit,
    onArchive,
    onDelete,
  } = actions;

  const quickActions = useMemo(
    () => [
      {
        icon: <Plus className="h-4 w-4" />,
        label: "添加任务",
        handler: onAddTask,
      },
      {
        icon: <LayoutGrid className="h-4 w-4" />,
        label: "看板视图",
        handler: onViewDashboard,
      },
      {
        icon: <HelpCircle className="h-4 w-4" />,
        label: "AI 问答",
        handler: onAIChat,
      },
      {
        icon: <StickyNote className="h-4 w-4" />,
        label: "项目记事本",
        handler: onViewNotebook,
      },
      {
        icon: <Sparkles className="h-4 w-4" />,
        label: "生成周报",
        handler: onGenerateReport,
      },
    ].filter((item) => Boolean(item.handler)),
    [onAddTask, onViewDashboard, onAIChat, onViewNotebook, onGenerateReport]
  );

  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex items-center gap-3">
          <Link
            href={data.href || "#"}
            onClick={(event) => {
              if (!data.href) {
                event.preventDefault();
                onClick?.();
              }
            }}
            className="group flex items-center gap-3 text-left"
          >
            <h2 className="truncate text-xl font-semibold text-white group-hover:text-sky-400">
              {data.name}
            </h2>
          </Link>
          {data.projectGroupName && (
            <span className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-xs text-slate-300">
              {data.projectGroupName}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <Badge
            variant="outline"
            className={cn("border bg-transparent", PRIORITY_COLOR[data.priority])}
          >
            {PRIORITY_TEXT[data.priority]}
          </Badge>
          <span className="flex items-center gap-1">
            <span className={cn("h-2 w-2 rounded-full", STATUS_DOT[data.status] ?? "bg-slate-500")}></span>
            <span>{STATUS_TEXT[data.status] ?? data.status}</span>
          </span>
          {data.updatedAt && (
            <span className="text-slate-400">更新于 {formatDate(data.updatedAt)}</span>
          )}
        </div>

        {data.description && (
          <p className="line-clamp-2 text-sm text-slate-400">{data.description}</p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2">
          {data.owner ? (
            <div className="flex items-center gap-2">
              <Avatar className="h-9 w-9 border border-white/10">
                {data.owner.avatar ? (
                  <AvatarImage src={data.owner.avatar} alt={data.owner.name} />
                ) : (
                  <AvatarFallback className="bg-slate-700 text-xs text-slate-200">
                    {data.owner.name.slice(0, 2)}
                  </AvatarFallback>
                )}
              </Avatar>
              <div className="min-w-[80px] text-right">
                <div className="text-xs text-slate-400">负责人</div>
                <div className="truncate text-sm text-slate-100">{data.owner.name}</div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400">未分配负责人</div>
          )}
        </div>

        <div className="flex items-center gap-1">
          {quickActions.map((action, index) => (
            <Button
              key={index}
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-slate-400 transition hover:text-slate-100"
              onClick={(event) => {
                event.stopPropagation();
                action.handler?.();
              }}
            >
              {action.icon}
            </Button>
          ))}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              "h-8 w-8 transition",
              data.isFeatured
                ? "text-amber-400 hover:text-amber-300"
                : "text-slate-400 hover:text-amber-300"
            )}
            disabled={!onToggleFeatured || isTogglingFeatured}
            onClick={(event) => {
              event.stopPropagation();
              onToggleFeatured?.();
            }}
            title={data.isFeatured ? "取消重点项目" : "标记为重点项目"}
          >
            {isTogglingFeatured ? (
              <div className="h-4 w-4 animate-spin rounded-full border border-slate-400 border-t-transparent" />
            ) : (
              <Zap className={cn("h-4 w-4", data.isFeatured ? "fill-current" : undefined)} />
            )}
          </Button>

          {(onEdit || onArchive || onDelete) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-slate-400 transition hover:text-slate-100"
                  onClick={(event) => event.stopPropagation()}
                >
                  <Edit className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 bg-slate-900 text-slate-100">
                {onEdit && (
                  <DropdownMenuItem
                    onClick={(event) => {
                      event.stopPropagation();
                      onEdit();
                    }}
                  >
                    <Edit className="mr-2 h-4 w-4" />编辑项目
                  </DropdownMenuItem>
                )}
                {onArchive && (
                  <DropdownMenuItem
                    onClick={(event) => {
                      event.stopPropagation();
                      onArchive();
                    }}
                  >
                    <Archive className="mr-2 h-4 w-4" />{data.status === "archived" ? "取消归档" : "归档项目"}
                  </DropdownMenuItem>
                )}
                {onDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={(event) => {
                        event.stopPropagation();
                        onDelete();
                      }}
                      className="text-red-400 focus:text-red-400"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />删除项目
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </div>
  );
});

const OKRSection = memo(function OKRSection({
  objective,
  results,
  documents,
}: {
  objective?: string | null;
  results: ProjectKeyResult[];
  documents: ProjectCardSummary["documents"];
}) {
  const docs = documents.slice(0, 3);

  return (
    <Section className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="flex-1 space-y-2">
        <p className="text-sm font-medium text-slate-100">
          {objective ? objective : "暂无目标（请设置项目 OKR）"}
        </p>
        <div className="space-y-2">
          {results.length > 0 ? (
            results.slice(0, 3).map((kr, index) => (
              <div key={kr.id || index} className="flex items-start gap-2 text-sm text-slate-300">
                <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-slate-500" />
                <span className="leading-relaxed">
                  {kr.title}
                  {kr.metric && kr.target !== undefined && (
                    <span className="ml-2 text-xs text-slate-400">
                      {kr.metric} {kr.current ?? 0}/{kr.target}
                    </span>
                  )}
                  {kr.progress !== undefined && kr.progress !== null && (
                    <span className="ml-2 text-xs text-slate-400">{formatPercent(kr.progress)}</span>
                  )}
                </span>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">尚未设置关键结果</p>
          )}
        </div>
      </div>

      <div className="flex min-w-[180px] flex-col gap-2">
        <div className="text-xs font-medium text-slate-400">重点文档</div>
        {docs.length > 0 ? (
          <div className="flex flex-col gap-2">
            {docs.map((doc, index) => (
              <Link
                key={doc.id || index}
                href={doc.url || "#"}
                target={doc.url ? "_blank" : undefined}
                rel={doc.url ? "noreferrer" : undefined}
                className="group flex items-center gap-2 rounded-lg border border-white/5 bg-black/20 px-2 py-1.5 text-xs text-slate-300 transition hover:border-sky-400 hover:text-slate-100"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-800/60 text-slate-200">
                  {doc.icon ?? <FileText className="h-3.5 w-3.5" />}
                </span>
                <span className="line-clamp-1 flex-1">{doc.title}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-white/10 bg-black/10 px-3 py-2 text-xs text-slate-500">
            尚未配置重点文档
          </div>
        )}
      </div>
    </Section>
  );
});

interface ProgressSectionProps {
  progress: ProjectCardSummary["progress"];
  nextTask?: ProjectCardSummary["nextTask"];
}

const ProgressSection = memo(function ProgressSection({ progress, nextTask }: ProgressSectionProps) {
  const timeProgress = Math.min(Math.max(progress.timeProgress, 0), 100);
  const taskProgress = Math.min(Math.max(progress.taskProgress, 0), 100);

  return (
    <Section className="space-y-4">
      <div className="space-y-3">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>任务进度</span>
            <span className="text-sm text-slate-100">
              {formatPercent(taskProgress)} ({progress.taskCompleted}/{progress.taskTotal})
            </span>
          </div>
          <div className="relative">
            <Progress value={taskProgress} className="h-2 bg-slate-800" />
            <div
              className="absolute top-1/2 -translate-y-1/2"
              style={{ left: `${timeProgress}%` }}
            >
              <div className="flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border border-sky-400 bg-slate-950">
                <Clock className="h-3.5 w-3.5 text-sky-400" />
              </div>
            </div>
          </div>
          <div className="flex justify-between text-xs text-slate-500">
            <span>时间进度 {formatPercent(timeProgress)}</span>
            <span>任务进度 {formatPercent(taskProgress)}</span>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-slate-900/40 px-3 py-2 text-xs text-slate-300">
          <span>预算消耗</span>
          <span className="text-sm text-slate-100">
            {formatBudget(progress.budgetUsed)} / {formatBudget(progress.budgetTotal)}
          </span>
        </div>
      </div>

      {nextTask && (
        <div className="space-y-2 border-t border-white/5 pt-3">
          <div className="text-xs font-medium text-slate-400">下一关键任务</div>
          <div className="flex items-start gap-3">
            <div className="mt-1 h-6 w-1 rounded-full bg-sky-500" />
            <div className="space-y-1 text-sm text-slate-200">
              <div className="font-medium">{nextTask.title}</div>
              <div className="text-xs text-slate-400">
                {STATUS_TEXT[nextTask.status] ?? nextTask.status}
                {nextTask.deadline && <span className="ml-1">· 截止 {formatDate(nextTask.deadline)}</span>}
              </div>
            </div>
          </div>
        </div>
      )}
    </Section>
  );
});

const RiskSection = memo(function RiskSection({ risks }: { risks: ProjectRiskEntry[] }) {
  if (!risks.length) {
    return (
      <Section className="flex items-center gap-2 text-sm text-slate-400">
        <AlertTriangle className="h-4 w-4 text-slate-500" />
        <span>暂无风险或阻塞信息</span>
      </Section>
    );
  }

  const visibleRisks = risks.slice(0, MAX_RISKS_DISPLAY);

  return (
    <Section className="space-y-2 border border-amber-400/30 bg-amber-500/5">
      <div className="flex items-center gap-2 text-sm font-medium text-amber-300">
        <AlertTriangle className="h-4 w-4" />
        风险与阻塞
      </div>
      <div className="space-y-2">
        {visibleRisks.map((risk, index) => (
          <div key={risk.id || index} className="text-sm text-amber-100">
            <div className="font-medium">{risk.title}</div>
            {risk.description && (
              <div className="text-xs text-amber-200/80">{risk.description}</div>
            )}
          </div>
        ))}
        {risks.length > MAX_RISKS_DISPLAY && (
          <div className="text-xs text-amber-200/80">还有 {risks.length - MAX_RISKS_DISPLAY} 条风险待查看…</div>
        )}
      </div>
    </Section>
  );
});

export const ProjectCardNeo = memo(function ProjectCardNeo({
  data,
  className,
  isTogglingFeatured,
  onClick,
  ...actions
}: ProjectCardNeoProps) {
  return (
    <Card
      className={cn(
        "group flex h-full flex-col gap-4 overflow-hidden border border-white/10 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950/80 p-5 transition hover:border-sky-400",
        className
      )}
      onClick={onClick}
    >
      <Header data={data} actions={actions} isTogglingFeatured={isTogglingFeatured} onClick={onClick} />

      <div className="space-y-4">
        <OKRSection objective={data.okrObjective} results={data.okrKeyResults} documents={data.documents} />
        <ProgressSection progress={data.progress} nextTask={data.nextTask} />
        <RiskSection risks={data.risks} />
      </div>
    </Card>
  );
});

ProjectCardNeo.displayName = "ProjectCardNeo";

export default ProjectCardNeo;
