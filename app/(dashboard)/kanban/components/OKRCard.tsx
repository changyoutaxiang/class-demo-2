/**
 * OKR卡片组件（项目看板专用）
 *
 * 从 project-card-neo 提取的 OKRSection，
 * 保留完整的交互逻辑和奖杯动画效果
 */

'use client';

import { memo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Trophy, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProjectKeyResult } from '@/types';

// 格式化预算
const formatBudget = (value: number | null) => {
  if (value === null || value === undefined) return '—';
  if (value >= 10000) {
    return `¥${(value / 10000).toFixed(1)}万`;
  }
  if (value >= 1000) {
    return `¥${(value / 1000).toFixed(1)}k`;
  }
  return `¥${value.toFixed(0)}`;
};

interface OKRCardProps {
  objective?: string | null;
  keyResults: ProjectKeyResult[];
  onToggleKeyResultAchieved?: (krId: string, isAchieved: boolean) => void; // 切换关键结果达成状态
  budget?: {
    total: number | null;
    actual: number | null;
  };
  className?: string;
}

/**
 * OKR卡片组件
 */
export const OKRCard = memo(function OKRCard({
  objective,
  keyResults,
  onToggleKeyResultAchieved,
  budget,
  className,
}: OKRCardProps) {
  // 判断目标是否有效
  const hasObjective = Boolean(objective && objective.trim());

  // 判断关键结果是否有效
  const hasKeyResults = Array.isArray(keyResults) && keyResults.length > 0;

  // 判断是否有预算数据
  const hasBudget = budget?.total !== null && budget?.total !== undefined && budget.total > 0;

  // 键盘和鼠标事件处理函数（复制自 project-card-neo）
  const handleKeyResultToggle = (
    e: React.MouseEvent | React.KeyboardEvent,
    krId: string,
    currentAchieved: boolean
  ) => {
    if (!onToggleKeyResultAchieved) return;

    // 如果是键盘事件，只响应 Enter 和 Space
    if ('key' in e && !['Enter', ' '].includes(e.key)) return;

    e.stopPropagation();
    e.preventDefault(); // 防止 Space 触发页面滚动
    onToggleKeyResultAchieved(krId, !currentAchieved);
  };

  // 如果 OKR 内容完全为空，则不显示整个区域
  if (!hasObjective && !hasKeyResults) {
    return (
      <Card className={cn('bg-gradient-to-br from-card to-accent/5 border-red-400/20', className)}>
        <CardContent className="p-6">
          <p className="text-sm text-slate-400">暂无目标和关键结果，请在项目编辑页面设置</p>
        </CardContent>
      </Card>
    );
  }


  return (
    <Card className={cn('bg-gradient-to-br from-card to-accent/5 border-red-400/20 h-full flex flex-col', className)}>
      <CardContent className="space-y-4 p-4 pb-2 flex-1 flex flex-col justify-start">
        {/* 目标区域 */}
        <div className="space-y-2">
          <div className="text-sm font-medium text-red-300">🎯 目标 (Objective)</div>
          <p className="text-sm font-medium text-slate-100 leading-relaxed pl-2">
            {hasObjective ? objective : '暂无目标（请设置项目 OKR）'}
          </p>
        </div>

        {/* 关键结果列表（复制自 project-card-neo 的交互式设计） */}
        {hasKeyResults && (
          <div className="space-y-2">
            <div className="text-sm font-medium text-red-300">🏆 关键结果 (Key Results)</div>
            <div className="space-y-1.5 pl-2">
              {keyResults.slice(0, 3).map((kr, index) => {
                const isAchieved = kr.isAchieved || false;
                const krId = kr.id || `kr-${index}`;
                const hasValidId = Boolean(kr.id);

                return (
                  <div
                    key={krId}
                    role={onToggleKeyResultAchieved && hasValidId ? "button" : undefined}
                    tabIndex={onToggleKeyResultAchieved && hasValidId ? 0 : undefined}
                    aria-label={
                      onToggleKeyResultAchieved && hasValidId
                        ? `${kr.title}，${isAchieved ? '已达成' : '未达成'}，点击切换状态`
                        : undefined
                    }
                    aria-pressed={onToggleKeyResultAchieved && hasValidId ? isAchieved : undefined}
                    className={cn(
                      "group flex items-center gap-2 text-sm rounded-lg px-2 py-1.5 -mx-2 transition-all duration-300",
                      isAchieved
                        ? "bg-gradient-to-r from-amber-500/20 via-yellow-500/20 to-amber-500/20 shadow-[0_0_15px_rgba(251,191,36,0.3)]"
                        : "hover:bg-white/5",
                      onToggleKeyResultAchieved && hasValidId && "cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:ring-offset-2 focus:ring-offset-slate-900"
                    )}
                    onClick={(e) => {
                      if (kr.id) {
                        handleKeyResultToggle(e, kr.id, isAchieved);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (kr.id) {
                        handleKeyResultToggle(e, kr.id, isAchieved);
                      }
                    }}
                  >
                    {/* 复选框图标：Trophy（已达成）或 Circle（未达成） */}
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
              })}
            </div>
          </div>
        )}

        {/* 无关键结果提示 */}
        {!hasKeyResults && (
          <p className="text-sm text-slate-500 pl-2">尚未设置关键结果</p>
        )}

        {/* 预算区域 */}
        <div className="space-y-2">
          <div className="text-sm font-medium text-red-300">💰 预算</div>
          {hasBudget ? (
            <div className="space-y-1 pl-2">
              <div className="text-sm text-slate-300">
                计划：{budget?.total !== null && budget?.total !== undefined ? formatBudget(budget.total) : '—'}
              </div>
              <div className="text-sm text-slate-300">
                实际：{budget?.actual !== null && budget?.actual !== undefined ? formatBudget(budget.actual) : '—'}
              </div>
            </div>
          ) : (
            <div className="text-sm text-slate-500 pl-2">
              未设置
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
});

OKRCard.displayName = 'OKRCard';

export default OKRCard;
