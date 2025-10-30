/**
 * 甘特图占位符组件
 *
 * 暂时显示"功能开发中"，预留接口供后续实现
 */

'use client';

import { memo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar, Construction, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';

interface GanttPlaceholderProps {
  projectId: string | null;
  className?: string;
}

/**
 * 甘特图占位符
 */
export const GanttPlaceholder = memo(function GanttPlaceholder({
  projectId,
  className,
}: GanttPlaceholderProps) {
  return (
    <Card className={cn('bg-gradient-to-br from-card to-indigo-500/5', className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-indigo-300">
          <Calendar className="h-5 w-5" />
          项目甘特图
        </CardTitle>
      </CardHeader>

      <CardContent>
        <div className="flex flex-col items-center justify-center py-12 space-y-4">
          <Construction className="h-16 w-16 text-indigo-400/50" />

          <div className="text-center space-y-2">
            <p className="text-lg font-medium text-slate-200">功能开发中</p>
            <p className="text-sm text-slate-400">
              甘特图功能即将上线，敬请期待
            </p>
          </div>

          {projectId && (
            <Button
              variant="outline"
              size="sm"
              className="border-indigo-400/40 text-indigo-300 hover:bg-indigo-500/10"
              onClick={() => {
                // TODO: 跳转到独立的甘特图页面
                window.location.href = `/projects/${projectId}/gantt`;
              }}
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              查看独立甘特图
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
});

GanttPlaceholder.displayName = 'GanttPlaceholder';

export default GanttPlaceholder;
