/**
 * 快速完成按钮组件
 *
 * 功能:
 * - 一键标记任务完成
 * - 乐观更新UI
 * - 显示加载状态
 * - 悬停时显示
 */

'use client';

import { useState } from 'react';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface QuickCompleteButtonProps {
  taskId: string;
  taskName: string;
  onComplete: () => void;
  className?: string;
}

export function QuickCompleteButton({
  taskId,
  taskName,
  onComplete,
  className,
}: QuickCompleteButtonProps) {
  const [isCompleting, setIsCompleting] = useState(false);

  const handleComplete = async (e: React.MouseEvent) => {
    // 阻止事件冒泡,避免触发卡片点击
    e.stopPropagation();
    e.preventDefault();

    if (isCompleting) return;

    setIsCompleting(true);

    try {
      // 调用API标记任务完成
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'done' }),
      });

      if (!response.ok) {
        throw new Error('更新失败');
      }

      // 显示成功提示
      toast.success(`🎉 任务已完成!`, {
        description: `"${taskName}" 已从本周任务矩阵中移除`,
        duration: 3000,
      });

      // 通知父组件刷新数据
      onComplete();
    } catch (error) {
      console.error('完成任务失败:', error);
      toast.error('完成任务失败', {
        description: '请重试或检查网络连接',
      });
    } finally {
      // 无论成功或失败，都重置 loading 状态
      setIsCompleting(false);
    }
  };

  return (
    <Button
      size="sm"
      variant="ghost"
      className={cn(
        'h-6 w-6 p-0 text-green-400 hover:bg-green-400/20 transition-all',
        'opacity-0 group-hover:opacity-100',
        isCompleting && 'opacity-100',
        className
      )}
      onClick={handleComplete}
      disabled={isCompleting}
      title="标记为完成"
      aria-label="标记任务为完成"
    >
      {isCompleting ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : (
        <Check className="h-3 w-3" />
      )}
    </Button>
  );
}
