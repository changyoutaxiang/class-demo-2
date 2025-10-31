/**
 * OKR卡片组件（项目看板专用）
 *
 * 从 project-card-neo 提取的 OKRSection，
 * 保留完整的交互逻辑和奖杯动画效果
 */

'use client';

import { memo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Target, Trophy, Circle, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProjectKeyResult } from '@/types';

interface OKRCardProps {
  objective?: string | null;
  keyResults: ProjectKeyResult[];
  riskWarning?: string | null;  // 风险提示（可选）
  onToggleAchieved?: (krId: string, isAchieved: boolean) => void;
  className?: string;
}

/**
 * OKR卡片组件
 */
export const OKRCard = memo(function OKRCard({
  objective,
  keyResults,
  riskWarning,
  onToggleAchieved,
  className,
}: OKRCardProps) {
  // 判断目标是否有效
  const hasObjective = Boolean(objective && objective.trim());

  // 判断关键结果是否有效
  const hasKeyResults = Array.isArray(keyResults) && keyResults.length > 0;

  // 如果 OKR 内容完全为空，则不显示整个区域
  if (!hasObjective && !hasKeyResults) {
    return (
      <Card className={cn('bg-gradient-to-br from-card to-accent/5 border-red-400/20', className)}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-300">
            <Target className="h-5 w-5" />
            项目 OKR
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-400">暂无目标和关键结果，请在项目编辑页面设置</p>
        </CardContent>
      </Card>
    );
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
    <Card className={cn('bg-gradient-to-br from-card to-accent/5 border-red-400/20', className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-red-300">
          <Target className="h-5 w-5" />
          项目 OKR
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* 目标区域 */}
        <div className="space-y-2">
          <div className="text-sm font-medium text-red-300">目标 (Objective)</div>
          <p className="text-base font-medium text-slate-100 leading-relaxed pl-2">
            {hasObjective ? objective : '暂无目标（请设置项目 OKR）'}
          </p>
        </div>

        {/* 关键结果列表 */}
        {hasKeyResults && (
          <div className="space-y-2">
            <div className="text-sm font-medium text-red-300">关键结果 (Key Results)</div>
            <div className="space-y-1.5 pl-2">
              {keyResults.slice(0, 3).map((kr, index) => {
                const isAchieved = kr.isAchieved || false;
                const krId = kr.id || `kr-${index}`;
                const hasValidId = Boolean(kr.id);

                return (
                  <div
                    key={krId}
                    role={onToggleAchieved && hasValidId ? 'button' : undefined}
                    tabIndex={onToggleAchieved && hasValidId ? 0 : undefined}
                    aria-label={
                      onToggleAchieved && hasValidId
                        ? `${kr.title}，${isAchieved ? '已达成' : '未达成'}，点击切换状态`
                        : undefined
                    }
                    aria-pressed={onToggleAchieved && hasValidId ? isAchieved : undefined}
                    className={cn(
                      'group flex items-center gap-2 text-sm rounded-lg px-2 py-1.5 -mx-2 transition-all duration-300',
                      isAchieved
                        ? 'bg-gradient-to-r from-amber-500/20 via-yellow-500/20 to-amber-500/20 shadow-[0_0_15px_rgba(251,191,36,0.3)]'
                        : 'hover:bg-white/5',
                      onToggleAchieved &&
                        hasValidId &&
                        'cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:ring-offset-2 focus:ring-offset-slate-900'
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
                    <span
                      className={cn(
                        'leading-relaxed transition-colors',
                        isAchieved ? 'text-amber-200 font-medium' : 'text-slate-300'
                      )}
                    >
                      {kr.title}
                      {kr.metric && kr.target !== undefined && (
                        <span
                          className={cn(
                            'ml-2 text-xs',
                            isAchieved ? 'text-amber-300/80' : 'text-slate-400'
                          )}
                        >
                          {kr.current ?? 0}/{kr.target} {kr.unit || ''}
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

        {/* 风险提示警告框 */}
        {riskWarning && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/30 px-3 py-2.5 text-sm mt-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 flex-shrink-0" />
              <div className="text-destructive leading-relaxed">{riskWarning}</div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

OKRCard.displayName = 'OKRCard';

export default OKRCard;
