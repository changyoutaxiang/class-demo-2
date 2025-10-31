/**
 * OKR卡片组件（项目看板专用）
 *
 * 从 project-card-neo 提取的 OKRSection，
 * 保留完整的交互逻辑和奖杯动画效果
 */

'use client';

import { memo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Target, TrendingUp, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProjectKeyResult, ProjectRiskEntry } from '@/types';

interface OKRCardProps {
  objective?: string | null;
  keyResults: ProjectKeyResult[];
  riskWarning?: string | null;  // 风险提示（可选，向后兼容）
  risks?: ProjectRiskEntry[];   // 完整风险列表（新增）
  className?: string;
}

/**
 * OKR卡片组件
 */
export const OKRCard = memo(function OKRCard({
  objective,
  keyResults,
  riskWarning,
  risks = [],
  className,
}: OKRCardProps) {
  // 判断目标是否有效
  const hasObjective = Boolean(objective && objective.trim());

  // 判断关键结果是否有效
  const hasKeyResults = Array.isArray(keyResults) && keyResults.length > 0;

  // 判断是否有风险数据
  const hasRisks = Array.isArray(risks) && risks.length > 0;
  const MAX_RISKS_DISPLAY = 3;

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
            <div className="space-y-2 pl-2">
              {keyResults.slice(0, 3).map((kr, index) => {
                const krId = kr.id || `kr-${index}`;

                return (
                  <div
                    key={krId}
                    className="flex items-center gap-3 text-sm rounded-lg px-3 py-2.5 bg-secondary/50"
                  >
                    {/* 编号圆形徽章 */}
                    <div className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-500/20 border border-blue-500/30 flex items-center justify-center">
                      <span className="text-xs font-semibold text-blue-400">{index + 1}</span>
                    </div>

                    {/* 关键结果文字 */}
                    <span className="flex-1 leading-relaxed text-slate-300">
                      {kr.title}
                      {kr.metric && kr.target !== undefined && (
                        <span className="ml-2 text-xs text-slate-400">
                          {kr.current ?? 0}/{kr.target} {kr.unit || ''}
                        </span>
                      )}
                    </span>

                    {/* TrendingUp 图标 */}
                    <TrendingUp className="flex-shrink-0 h-4 w-4 text-emerald-400" />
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

        {/* 项目风险区域（参考 project-card-neo 的 RiskSection） */}
        {hasRisks && (
          <div className="space-y-2 rounded-xl bg-amber-500/5 px-4 py-3 backdrop-blur-sm mt-4">
            <div className="flex items-center gap-2 text-sm font-medium text-amber-300">
              <AlertTriangle className="h-4 w-4" />
              风险
            </div>
            <div className="space-y-2">
              {risks.slice(0, MAX_RISKS_DISPLAY).map((risk, index) => (
                <div key={risk.id || index} className="text-sm text-amber-100">
                  <div className="font-medium">{risk.title}</div>
                  {risk.description && (
                    <div className="text-xs text-amber-200/80">{risk.description}</div>
                  )}
                </div>
              ))}
              {risks.length > MAX_RISKS_DISPLAY && (
                <div className="text-xs text-amber-200/80">
                  还有 {risks.length - MAX_RISKS_DISPLAY} 条风险待查看…
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

OKRCard.displayName = 'OKRCard';

export default OKRCard;
