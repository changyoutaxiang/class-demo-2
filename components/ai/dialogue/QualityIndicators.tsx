'use client';

import { ConversationQuality } from '@/types/ai-dialogue';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Info, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { memo } from 'react';

const QUALITY_TARGETS = {
  clarity: 75,
  depth: 70,
  readiness: 75,
  health: 50,
} as const;

interface QualityIndicatorsProps {
  quality: ConversationQuality;
  progressPercentage: number;
}

export const QualityIndicators = memo(function QualityIndicators({ quality, progressPercentage }: QualityIndicatorsProps) {
  const dimensions = [
    {
      key: 'clarity' as const,
      label: '清晰度',
      score: quality.clarity,
      target: QUALITY_TARGETS.clarity,
      color: 'from-blue-500 to-cyan-500',
      icon: '🎯',
    },
    {
      key: 'depth' as const,
      label: '深度',
      score: quality.depth,
      target: QUALITY_TARGETS.depth,
      color: 'from-purple-500 to-pink-500',
      icon: '🔍',
    },
    {
      key: 'readiness' as const,
      label: '准备度',
      score: quality.readiness,
      target: QUALITY_TARGETS.readiness,
      color: 'from-green-500 to-emerald-500',
      icon: '✅',
    },
    {
      key: 'health' as const,
      label: '健康度',
      score: quality.health,
      target: QUALITY_TARGETS.health,
      color: 'from-orange-500 to-red-500',
      icon: '❤️',
    },
  ];

  const getScoreStatus = (score: number, target: number) => {
    if (score >= target) return 'success';
    if (score >= target * 0.7) return 'warning';
    return 'danger';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'text-green-500';
      case 'warning':
        return 'text-yellow-500';
      case 'danger':
        return 'text-red-500';
      default:
        return 'text-gray-500';
    }
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <CardTitle className="text-lg text-white">对话质量</CardTitle>
            <p className="text-xs text-gray-500 mt-1">基于所有对话累积评估</p>
          </div>
          <Badge variant="outline" className="bg-blue-600/20 text-blue-400 border-blue-500">
            整体进度 {progressPercentage}%
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-400">完成进度</span>
            <span className="text-sm font-medium text-white">{progressPercentage}%</span>
          </div>
          <Progress value={progressPercentage} className="h-2" />
        </div>

        <div className="grid grid-cols-1 gap-3">
          {dimensions.map((dim) => {
            const detail = quality.detailedScores[dim.key as keyof typeof quality.detailedScores];
            const status = getScoreStatus(dim.score, dim.target);
            const percentage = (dim.score / 100) * 100;

            return (
              <div
                key={dim.key}
                className="bg-gray-900/50 rounded-lg p-3 border border-gray-700 hover:border-gray-600 transition-colors"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{dim.icon}</span>
                    <span className="text-sm font-medium text-white">{dim.label}</span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          <Info className="h-3 w-3 text-gray-500 hover:text-gray-400" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          <p className="text-xs">{detail.reasoning}</p>
                          {detail.improvements.length > 0 && (
                            <div className="mt-2">
                              <p className="text-xs font-semibold mb-1">改进建议：</p>
                              <ul className="text-xs space-y-1 list-disc list-inside">
                                {detail.improvements.map((imp, i) => (
                                  <li key={i}>{imp}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn('text-sm font-bold', getStatusColor(status))}>
                      {dim.score}
                    </span>
                    <span className="text-xs text-gray-500">/ {dim.target}</span>
                    {dim.score >= dim.target ? (
                      <TrendingUp className="h-4 w-4 text-green-500" />
                    ) : (
                      <TrendingDown className="h-4 w-4 text-gray-500" />
                    )}
                  </div>
                </div>
                <Progress
                  value={percentage}
                  className={cn('h-1.5', `bg-gradient-to-r ${dim.color}`)}
                />
              </div>
            );
          })}
        </div>

        <div className="mt-4 pt-4 border-t border-gray-700">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-400">整体置信度</span>
            <span className="text-lg font-bold text-white">{quality.confidence.toFixed(1)}%</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});