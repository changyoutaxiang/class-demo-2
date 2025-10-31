/**
 * 关键信息卡片组件
 *
 * 显示项目最关键的1个任务和1个最高优先级风险
 * 位于看板页面右上角的第三列
 */

'use client';

import { memo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Pin, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProjectRiskEntry } from '@/types';

interface KeyInfoCardProps {
  keyTask?: string | null;        // 关键任务
  risks?: ProjectRiskEntry[];     // 风险列表（只显示最高优先级的1个）
  className?: string;
}

/**
 * 关键信息卡片
 *
 * 特点：
 * - 上半部分：1个关键任务
 * - 下半部分：1个最高优先级风险
 * - 简洁明了，突出最关键信息
 */
export const KeyInfoCard = memo(function KeyInfoCard({
  keyTask,
  risks = [],
  className,
}: KeyInfoCardProps) {
  // 获取最高优先级的风险（按 impact: critical > high > medium > low 排序）
  const topRisk = risks.length > 0
    ? risks.sort((a, b) => {
        const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
        const aScore = severityOrder[a.impact || 'low'] || 0;
        const bScore = severityOrder[b.impact || 'low'] || 0;
        return bScore - aScore;
      })[0]
    : null;

  return (
    <Card
      className={cn(
        'bg-gradient-to-br from-card to-secondary/20 border-white/10',
        className
      )}
    >
      <CardContent className="space-y-4 pt-6">
        {/* 关键任务区域 */}
        <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 px-3 py-2.5">
          <div className="flex items-start gap-2">
            <Pin className="h-4 w-4 text-blue-400 mt-0.5 flex-shrink-0" />
            <div className="space-y-1 flex-1">
              <div className="font-medium text-blue-400 text-sm">关键任务</div>
              <div className="text-slate-300 text-sm leading-relaxed">
                {keyTask || '暂无关键任务'}
              </div>
            </div>
          </div>
        </div>

        {/* 项目风险区域 */}
        <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2.5">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400 mt-0.5 flex-shrink-0" />
            <div className="space-y-1 flex-1">
              <div className="font-medium text-amber-400 text-sm">项目风险</div>
              {topRisk ? (
                <div className="space-y-1">
                  <div className="text-amber-100 text-sm font-medium">
                    {topRisk.title}
                  </div>
                  {topRisk.description && (
                    <div className="text-amber-200/80 text-xs leading-relaxed">
                      {topRisk.description}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-slate-400 text-sm">暂无风险</div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

KeyInfoCard.displayName = 'KeyInfoCard';

export default KeyInfoCard;
