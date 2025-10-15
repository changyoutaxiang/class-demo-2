'use client';

import { usePlannerStore } from '@/lib/stores/ai-planner-store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Lightbulb, AlertTriangle } from 'lucide-react';

/**
 * 关键假设面板组件
 *
 * 功能:
 * - 展示AI生成项目计划时做出的关键假设
 * - 提醒用户验证这些假设
 * - 突出显示重要性
 */
export function AssumptionsPanel() {
  const { result } = usePlannerStore();

  if (!result || result.assumptions.length === 0) {
    return null;
  }

  return (
    <Card className="bg-yellow-950/20 border-yellow-800/30">
      <CardHeader>
        <CardTitle className="text-white text-base flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-yellow-400" />
          关键假设
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Alert className="bg-yellow-950/30 border-yellow-800/50 mb-4">
          <AlertTriangle className="h-4 w-4 text-yellow-400" />
          <AlertDescription className="text-yellow-200 text-sm">
            以下是AI在生成项目计划时做出的关键假设。请仔细验证这些假设是否符合实际情况,
            如有偏差请及时调整项目计划。
          </AlertDescription>
        </Alert>

        <ul className="space-y-3">
          {result.assumptions.map((assumption, index) => (
            <li
              key={index}
              className="flex items-start gap-3 p-3 bg-[#0f172a] rounded-lg border border-yellow-900/30"
            >
              <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-yellow-900/30 text-yellow-400 text-xs font-semibold mt-0.5">
                {index + 1}
              </span>
              <span className="text-gray-300 text-sm">{assumption}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 text-xs text-gray-500 flex items-center gap-2">
          <Lightbulb className="h-3 w-3" />
          <span>
            建议: 与团队成员或利益相关方讨论这些假设,确保大家对项目前提有共同理解
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
