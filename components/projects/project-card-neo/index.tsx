"use client";

import { memo, useMemo } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  Plus,
  LayoutGrid,
  StickyNote,
  Edit,
  Archive,
  Trash2,
  Zap,
  Clock,
  AlertTriangle,
  MoreVertical,
  Target,
  TrendingUp,
  BookOpen,
  Trophy,
  Circle,
  Presentation,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  onViewNotebook?: () => void;
  onViewSandbox?: () => void; // 项目详情（沙盘）
  onToggleFeatured?: () => void;
  onEdit?: () => void;
  onArchive?: () => void;
  onDelete?: () => void;
  onTaskClick?: (taskId: string) => void;
  onToggleKeyResultAchieved?: (krId: string, isAchieved: boolean) => void; // 切换关键结果达成状态
}

export interface ProjectCardSummary {
  id: string;
  name: string;
  /** @deprecated 已被 okrObjective 替代 */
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
  inProgressTasks: Array<{
    id?: string;
    title: string;
    status: TaskStatus | string;
    deadline?: string | null;
    url?: string;
  }>;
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
  in_progress: "进行中",
  completed: "已完成",
  archived: "已归档",
};

const STATUS_DOT: Record<string, string> = {
  in_progress: "bg-blue-500 shadow-sm shadow-blue-500/50",
  completed: "bg-emerald-500 shadow-sm shadow-emerald-500/50",
  archived: "bg-amber-500 shadow-sm shadow-amber-500/50",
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

/**
 * 判断预算数据是否有效且值得显示
 *
 * 显示规则：
 * 1. 预算总额必须是有效的正数
 * 2. 已使用预算必须是有效数字（可以为0）
 *
 * @param budgetTotal - 预算总额
 * @param budgetUsed - 已使用预算
 * @returns 是否应该显示预算信息
 */
const shouldDisplayBudget = (
  budgetTotal?: number | null,
  budgetUsed?: number | null
): boolean => {
  // 预算总额必须是有效的正数
  if (
    typeof budgetTotal !== 'number' ||
    budgetTotal <= 0 ||
    Number.isNaN(budgetTotal)
  ) {
    return false;
  }

  // 已使用预算必须是有效数字（允许为0，表示尚未使用）
  if (
    typeof budgetUsed !== 'number' ||
    Number.isNaN(budgetUsed)
  ) {
    return false;
  }

  return true;
};

interface SectionProps {
  children: React.ReactNode;
  className?: string;
}

const Section = ({ children, className }: SectionProps) => (
  <div
    className={cn(
      "rounded-xl bg-white/[0.03] px-4 py-3 backdrop-blur-sm",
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
    onViewNotebook,
    onViewSandbox,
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
        icon: <StickyNote className="h-4 w-4" />,
        label: "项目记事本",
        handler: onViewNotebook,
      },
    ].filter((item) => Boolean(item.handler)),
    [onAddTask, onViewDashboard, onViewNotebook]
  );

  return (
    <div className="space-y-4">
      {/* 第一行：标题居中 */}
      <div className="space-y-3">
        <Link
          href={data.href || "#"}
          onClick={(event) => {
            if (!data.href) {
              event.preventDefault();
              onClick?.();
            }
          }}
          className="group block text-center"
        >
          <h2 className="text-2xl font-bold text-white group-hover:text-sky-400">
            {data.name}
          </h2>
        </Link>

        {/* 渐变分割线 */}
        <div className="h-px bg-gradient-to-r from-transparent via-sky-400/30 to-transparent" />
      </div>

      {/* 第二行：标签左对齐，按钮右对齐 */}
      <div className="flex items-center justify-between gap-4">
        {/* 左侧：标签组 */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
          {data.owner ? (
            <Badge variant="outline" className="border-slate-400/40 bg-slate-500/10 text-slate-200">
              {data.owner.name}
            </Badge>
          ) : (
            <Badge variant="outline" className="border-slate-400/40 bg-slate-500/10 text-slate-400">
              未分配
            </Badge>
          )}
          {data.projectGroupName && (
            <Badge
              variant="outline"
              className="border-sky-400/40 bg-sky-500/10 text-sky-300 hover:border-sky-400/60 hover:bg-sky-500/15"
            >
              {data.projectGroupName}
            </Badge>
          )}
          <Badge
            variant="outline"
            className={cn("border bg-transparent", PRIORITY_COLOR[data.priority])}
          >
            {PRIORITY_TEXT[data.priority]}
          </Badge>
        </div>

        {/* 右侧：按钮组 */}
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

          {/* 闪电按钮：标记为工作台重点项目（全局最多10个） */}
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
            title={data.isFeatured ? "取消工作台重点项目" : "标记为工作台重点项目"}
          >
            {isTogglingFeatured ? (
              <div className="h-4 w-4 animate-spin rounded-full border border-slate-400 border-t-transparent" />
            ) : (
              <Zap className={cn("h-4 w-4", data.isFeatured ? "fill-current" : undefined)} />
            )}
          </Button>

          {onEdit && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-slate-400 transition hover:text-slate-100"
              onClick={(event) => {
                event.stopPropagation();
                onEdit();
              }}
              title="编辑项目"
            >
              <Edit className="h-4 w-4" />
            </Button>
          )}

          {(onViewSandbox || onArchive || onDelete) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-slate-400 transition hover:text-slate-100"
                  onClick={(event) => event.stopPropagation()}
                  title="更多操作"
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 bg-slate-900 text-slate-100">
                {onViewSandbox && (
                  <DropdownMenuItem
                    onClick={(event) => {
                      event.stopPropagation();
                      onViewSandbox();
                    }}
                  >
                    <Presentation className="mr-2 h-4 w-4" />项目详情
                  </DropdownMenuItem>
                )}
                {onViewSandbox && (onArchive || onDelete) && <DropdownMenuSeparator />}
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
                    {onArchive && <DropdownMenuSeparator />}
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
  onToggleAchieved,
}: {
  objective?: string | null;
  results: ProjectKeyResult[];
  onToggleAchieved?: (krId: string, isAchieved: boolean) => void;
}) {
  // 判断目标是否有效
  const hasObjective = Boolean(objective && objective.trim());

  // 判断关键结果是否有效（运行时类型检查）
  const hasKeyResults = Array.isArray(results) && results.length > 0;

  // 判断是否有任何 OKR 内容
  const hasAnyOKRContent = hasObjective || hasKeyResults;

  // 如果 OKR 内容完全为空，则不显示整个区域
  if (!hasAnyOKRContent) {
    return null;
  }

  // 键盘和鼠标事件处理函数
  const handleKeyResultToggle = (
    e: React.MouseEvent | React.KeyboardEvent,
    krId: string,
    currentAchieved: boolean
  ) => {
    if (!onToggleAchieved) return;

    // 如果是键盘事件，只响应 Enter 和 Space
    if ('key' in e && !['Enter', ' '].includes(e.key)) return;

    e.stopPropagation();
    e.preventDefault(); // 防止 Space 触发页面滚动
    onToggleAchieved(krId, !currentAchieved);
  };

  return (
    <Section className="space-y-2 bg-red-500/5">
      {/* 标题行：🎯 目标 */}
      <div className="flex items-center gap-2 text-red-300">
        <Target className="h-4 w-4 flex-shrink-0" />
        <span className="text-sm font-medium">目标</span>
      </div>

      {/* 目标内容 */}
      <p className="text-sm font-medium text-slate-100 leading-relaxed pl-6">
        {hasObjective ? objective : "暂无目标（请设置项目 OKR）"}
      </p>

      {/* 关键结果列表 */}
      <div className="space-y-1.5 pl-6">
        {hasKeyResults ? (
          results.slice(0, 3).map((kr, index) => {
            const isAchieved = kr.isAchieved || false;
            const krId = kr.id || `kr-${index}`;
            const hasValidId = Boolean(kr.id);

            return (
              <div
                key={krId}
                role={onToggleAchieved && hasValidId ? "button" : undefined}
                tabIndex={onToggleAchieved && hasValidId ? 0 : undefined}
                aria-label={
                  onToggleAchieved && hasValidId
                    ? `${kr.title}，${isAchieved ? '已达成' : '未达成'}，点击切换状态`
                    : undefined
                }
                aria-pressed={onToggleAchieved && hasValidId ? isAchieved : undefined}
                className={cn(
                  "group flex items-center gap-2 text-sm rounded-lg px-2 py-1.5 -mx-2 transition-all duration-300",
                  isAchieved
                    ? "bg-gradient-to-r from-amber-500/20 via-yellow-500/20 to-amber-500/20 shadow-[0_0_15px_rgba(251,191,36,0.3)]"
                    : "hover:bg-white/5",
                  onToggleAchieved && hasValidId && "cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:ring-offset-2 focus:ring-offset-slate-900"
                )}
                onClick={(e) => {
                  if (hasValidId) {
                    handleKeyResultToggle(e, kr.id!, isAchieved);
                  }
                }}
                onKeyDown={(e) => {
                  if (hasValidId) {
                    handleKeyResultToggle(e, kr.id!, isAchieved);
                  }
                }}
              >
                {/* 复选框图标 */}
                {isAchieved ? (
                  <Trophy className="h-4 w-4 flex-shrink-0 text-amber-400 animate-pulse" />
                ) : (
                  <Circle className="h-4 w-4 flex-shrink-0 text-slate-500 group-hover:text-slate-400 transition-colors" />
                )}

                {/* 关键结果文字 */}
                <span className={cn(
                  "leading-relaxed transition-colors",
                  isAchieved ? "text-amber-200 font-medium" : "text-slate-300"
                )}>
                  {kr.title}
                  {kr.metric && kr.target !== undefined && (
                    <span className={cn(
                      "ml-2 text-xs",
                      isAchieved ? "text-amber-300/80" : "text-slate-400"
                    )}>
                      {kr.current ?? 0}/{kr.target}
                    </span>
                  )}
                </span>
              </div>
            );
          })
        ) : (
          <p className="text-sm text-slate-500">尚未设置关键结果</p>
        )}
      </div>
    </Section>
  );
});

interface ProgressSectionProps {
  progress: ProjectCardSummary["progress"];
  inProgressTasks: ProjectCardSummary["inProgressTasks"];
  onTaskClick?: (taskId: string) => void;
}

const ProgressSection = memo(function ProgressSection({ progress, inProgressTasks, onTaskClick }: ProgressSectionProps) {
  const timeProgress = Math.min(Math.max(progress.timeProgress, 0), 100);
  const taskProgress = Math.min(Math.max(progress.taskProgress, 0), 100);

  // 🎨 智能颜色选择：时钟在绿色进度条上时使用白色，在灰色背景上时使用蓝色
  const isClockOnProgress = timeProgress <= taskProgress;
  const clockColor = isClockOnProgress ? 'text-white' : 'text-sky-400';
  const clockShadow = isClockOnProgress
    ? 'drop-shadow-[0_0_6px_rgba(255,255,255,0.9)]'
    : 'drop-shadow-[0_0_4px_rgba(56,189,248,0.6)]';

  // ✅ 判断是否显示预算信息：使用更严谨的判断逻辑
  const hasBudget = shouldDisplayBudget(progress.budgetTotal, progress.budgetUsed);

  return (
    <Section className="space-y-4 bg-emerald-500/5">
      <div className="flex items-center gap-2 mb-3 text-emerald-300">
        <TrendingUp className="h-4 w-4 flex-shrink-0" />
        <span className="text-sm font-medium">进度</span>
      </div>
      <div className="space-y-3">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>任务：{progress.taskCompleted}/{progress.taskTotal} 个</span>
          </div>
          <div className="relative">
            <Progress
              value={taskProgress}
              className="h-2 bg-slate-800"
              indicatorClassName="bg-emerald-500"
            />
            <div
              className="absolute top-1/2 -translate-y-1/2 z-20 pointer-events-none"
              style={{ left: `${timeProgress}%` }}
              role="img"
              aria-label={`时间进度：${Math.round(timeProgress)}%`}
            >
              <Clock className={`h-3.5 w-3.5 -translate-x-1/2 ${clockColor} ${clockShadow}`} />
            </div>
          </div>
        </div>

        {/* 💰 条件渲染预算信息：只有当项目设置了预算（budgetTotal > 0）时才显示 */}
        {hasBudget && (
          <div className="flex items-center justify-between rounded-lg bg-slate-900/40 px-3 py-2 text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <span>💰</span>
              <span>预算消耗</span>
            </span>
            <span className="text-sm text-slate-100">
              {formatBudget(progress.budgetUsed)} / {formatBudget(progress.budgetTotal)}
            </span>
          </div>
        )}
      </div>

      {inProgressTasks.length > 0 && (
        <div className="space-y-2">
          {inProgressTasks.map((task, index) => (
            <div
              key={task.id || index}
              className={cn(
                "flex items-center gap-3 rounded-lg px-2 py-1 -mx-2 transition-colors",
                onTaskClick && task.id && "cursor-pointer hover:bg-white/5"
              )}
              onClick={(e) => {
                if (onTaskClick && task.id) {
                  e.stopPropagation();
                  onTaskClick(task.id);
                }
              }}
            >
              <div className="h-6 w-1 rounded-full bg-sky-500" />
              <div className="text-sm text-slate-200">
                <div className="font-medium">{task.title}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
});

const RiskSection = memo(function RiskSection({ risks }: { risks: ProjectRiskEntry[] }) {
  if (!risks.length) {
    return null; // 无风险时不显示
  }

  const visibleRisks = risks.slice(0, MAX_RISKS_DISPLAY);

  return (
    <Section className="space-y-2 bg-amber-500/5">
      <div className="flex items-center gap-2 text-sm font-medium text-amber-300">
        <AlertTriangle className="h-4 w-4" />
        风险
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

const DocumentsSection = memo(function DocumentsSection({
  documents,
}: {
  documents: ProjectCardSummary["documents"];
}) {
  // 定义四个固定坑位
  const slots = [
    { id: 'background', label: '背景', icon: '📋' },
    { id: 'process', label: '进程', icon: '🔄' },
    { id: 'decision', label: '决策', icon: '🎯' },
    { id: 'value', label: '价值', icon: '💎' },
  ];

  // 🎯 性能优化：使用 useMemo 缓存文档映射，避免重复查找
  // 构建 document_type → document 的映射表（时间复杂度 O(n)）
  const documentMap = useMemo(() => {
    // 边界检查：确保 documents 是有效数组
    if (!Array.isArray(documents) || documents.length === 0) {
      return new Map();
    }

    const map = new Map<string, typeof documents[0]>();
    for (const doc of documents) {
      const docType = (doc as any).document_type;
      if (docType && !map.has(docType)) {
        map.set(docType, doc);
      }
    }
    return map;
  }, [documents]);

  // 如果没有任何文档，则隐藏整个文档区域
  if (documentMap.size === 0) {
    return null;
  }

  return (
    <Section className="space-y-3 bg-sky-500/5">
      <div className="flex items-center gap-2 text-sm font-medium text-sky-300">
        <BookOpen className="h-4 w-4" />
        文档
      </div>
      <div className="grid grid-cols-4 gap-2">
        {slots.map((slot) => {
          // 🎯 从 Map 中获取文档（时间复杂度 O(1)）
          const doc = documentMap.get(slot.id);

          if (doc) {
            // 有文档时：亮起状态，可点击跳转
            return (
              <Link
                key={slot.id}
                href={doc.url || "#"}
                className="group flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/60 bg-sky-500/10 px-2 py-2.5 text-xs cursor-pointer transition-all duration-200 hover:border-sky-400 hover:bg-sky-500/20 hover:scale-[1.02] hover:shadow-lg hover:shadow-sky-500/10"
              >
                <span className="text-sm">{slot.icon}</span>
                <span className="font-medium text-sky-300 group-hover:text-sky-200">{slot.label}</span>
              </Link>
            );
          }

          // 无文档时：暗淡状态，不可点击
          return (
            <div
              key={slot.id}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/10 bg-black/10 px-2 py-2.5 text-xs cursor-default opacity-50"
              aria-label={`${slot.label}文档未关联`}
              title={`${slot.label}文档未关联`}
            >
              <span className="text-sm">{slot.icon}</span>
              <span className="font-medium text-slate-500">{slot.label}</span>
            </div>
          );
        })}
      </div>
    </Section>
  );
});

export const ProjectCardNeo = memo(
  function ProjectCardNeo({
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
      >
        <Header data={data} actions={actions} isTogglingFeatured={isTogglingFeatured} onClick={onClick} />

        <div className="space-y-3">
          <OKRSection
            objective={data.okrObjective}
            results={data.okrKeyResults}
            onToggleAchieved={actions.onToggleKeyResultAchieved}
          />
          <ProgressSection progress={data.progress} inProgressTasks={data.inProgressTasks} onTaskClick={actions.onTaskClick} />
          <RiskSection risks={data.risks} />
          <DocumentsSection documents={data.documents} />
        </div>
      </Card>
    );
  },
  // 2.1 自定义比较函数
  (prevProps, nextProps) => {
    // 解构属性
    const {
      data: prevData,
      className: prevClassName,
      isTogglingFeatured: prevIsTogglingFeatured,
    } = prevProps;

    const {
      data: nextData,
      className: nextClassName,
      isTogglingFeatured: nextIsTogglingFeatured,
    } = nextProps;

    // 1. 比较 project 关键字段
    if (
      prevData.id !== nextData.id ||
      prevData.name !== nextData.name ||
      prevData.status !== nextData.status ||
      prevData.priority !== nextData.priority
    ) {
      return false; // 需要重新渲染
    }

    // 2. 比较 progress（重要）
    if (prevData.progress.taskProgress !== nextData.progress.taskProgress) {
      return false;
    }

    // 3. 比较 OKR 关键结果数量
    if (prevData.okrKeyResults.length !== nextData.okrKeyResults.length) {
      return false;
    }

    // 4. 比较风险数量
    if (prevData.risks.length !== nextData.risks.length) {
      return false;
    }

    // 5. 比较进行中的任务数量
    if (prevData.inProgressTasks.length !== nextData.inProgressTasks.length) {
      return false;
    }

    // 6. 比较 className
    if (prevClassName !== nextClassName) {
      return false;
    }

    // 7. 比较加载状态
    if (prevIsTogglingFeatured !== nextIsTogglingFeatured) {
      return false;
    }

    // 8. 回调函数数量验证（假设通过父组件的 useCallback 保持稳定）
    const prevActions = Object.keys(prevProps).filter(k => k.startsWith('on'));
    const nextActions = Object.keys(nextProps).filter(k => k.startsWith('on'));
    if (prevActions.length !== nextActions.length) {
      return false;
    }

    // 如果以上所有检查都通过，认为 props 没有变化
    if (process.env.NODE_ENV === 'development') {
      console.log(`[ProjectCardNeo Memo] Skipped render for project: ${prevData.name}`);
    }
    return true;
  }
);

ProjectCardNeo.displayName = "ProjectCardNeo";

export default ProjectCardNeo;
