/**
 * 便利贴卡片组件 - Supabase版本
 * 支持2张便利贴并排显示
 * 数据存储在Supabase数据库
 */

'use client';

import { memo, useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// 便签纸样式 - 单色深灰渐变（方案B）
const STICKY_NOTE_STYLES = {
  base: 'bg-gradient-to-br from-slate-800/85 to-slate-900/85 border border-slate-500/30 shadow-2xl',
  textColor: 'text-slate-200 placeholder:text-slate-400',
} as const;

interface KeyInfoCardProps {
  projectId: string | null;
  className?: string;
}

/**
 * 便利贴卡片 - Supabase版本
 */
export const KeyInfoCard = memo(function KeyInfoCard({
  projectId,
  className,
}: KeyInfoCardProps) {
  const [note1Content, setNote1Content] = useState('');
  const [note2Content, setNote2Content] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // 从 Supabase 加载便利贴内容
  useEffect(() => {
    if (!projectId) {
      setIsLoading(false);
      return;
    }

    const fetchStickyNotes = async () => {
      try {
        const response = await fetch(`/api/sticky-notes?projectId=${projectId}`);
        const data = await response.json();

        if (response.ok) {
          setNote1Content(data.notes[1] || '');
          setNote2Content(data.notes[2] || '');
        } else {
          console.error('Failed to fetch sticky notes:', data.error);
          toast.error('加载便利贴失败');
        }
      } catch (error) {
        console.error('Error fetching sticky notes:', error);
        toast.error('加载便利贴失败');
      } finally {
        setIsLoading(false);
      }
    };

    fetchStickyNotes();
  }, [projectId]);

  // 保存便利贴到 Supabase
  const saveToSupabase = async (noteNumber: 1 | 2, content: string) => {
    if (!projectId) return;

    try {
      const response = await fetch('/api/sticky-notes', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId,
          noteNumber,
          content,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to save');
      }

      return data;
    } catch (error) {
      console.error('Error saving sticky note:', error);
      throw error;
    }
  };

  // 防抖函数
  const debounce = <T extends (...args: any[]) => any>(
    func: T,
    delay: number
  ): ((...args: Parameters<T>) => void) => {
    let timeoutId: NodeJS.Timeout;
    return (...args: Parameters<T>) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func(...args), delay);
    };
  };

  // 使用防抖优化保存操作
  const debouncedSave = debounce(async (noteNumber: 1 | 2, content: string) => {
    try {
      setIsSaving(true);
      await saveToSupabase(noteNumber, content);
    } catch (error) {
      toast.error('保存失败，请重试');
    } finally {
      setIsSaving(false);
    }
  }, 500);

  // 处理内容变化
  const handleNote1Change = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContent = e.target.value;
    setNote1Content(newContent);
    if (newContent.trim() || newContent === '') {
      debouncedSave(1, newContent);
    }
  };

  const handleNote2Change = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContent = e.target.value;
    setNote2Content(newContent);
    if (newContent.trim() || newContent === '') {
      debouncedSave(2, newContent);
    }
  };

  // 未选择项目时的显示
  if (!projectId) {
    return (
      <Card
        className={cn(
          STICKY_NOTE_STYLES.base,
          'transform rotate-[-0.5deg]',
          className
        )}
      >
        <CardContent className="p-6">
          <div className="flex flex-col items-center justify-center h-32 text-slate-400">
            <p className="text-sm">选择项目后可使用便利贴</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 加载中状态
  if (isLoading) {
    return (
      <Card
        className={cn(
          STICKY_NOTE_STYLES.base,
          'transform rotate-[-0.5deg]',
          className
        )}
      >
        <CardContent className="p-6">
          <div className="flex flex-col items-center justify-center h-32 text-slate-400">
            <div className="animate-spin h-6 w-6 border-2 border-slate-400 border-t-transparent rounded-full mb-2"></div>
            <p className="text-sm">加载便利贴中...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      {/* 外框容器 */}
      <div className={cn(
        'rounded-lg border border-slate-500/40 bg-slate-900/50 p-4 shadow-2xl'
      )}>
        {/* 2张便利贴垂直排列，输入区域最大化 */}
        <div className="space-y-3">
          {/* 便利贴1 */}
          <Card
            className={cn(
              STICKY_NOTE_STYLES.base,
              'transform rotate-[-0.5deg] transition-all duration-200 hover:rotate-0'
            )}
          >
            <CardContent className="p-2">
              <Textarea
                value={note1Content}
                onChange={handleNote1Change}
                placeholder="在这里记录你的想法..."
                className={cn(
                  'min-h-[120px] h-[120px] resize-none border-none bg-transparent shadow-none',
                  STICKY_NOTE_STYLES.textColor,
                  'focus-visible:ring-0 focus-visible:border-none',
                  'text-sm leading-relaxed'
                )}
                style={{
                  fontFamily: ' cursive, "Comic Sans MS", "Segoe Print", sans-serif',
                }}
              />
            </CardContent>
          </Card>

          {/* 便利贴2 */}
          <Card
            className={cn(
              STICKY_NOTE_STYLES.base,
              'transform rotate-[0.5deg] transition-all duration-200 hover:rotate-0'
            )}
          >
            <CardContent className="p-2">
              <Textarea
                value={note2Content}
                onChange={handleNote2Change}
                placeholder="在这里记录你的想法..."
                className={cn(
                  'min-h-[120px] h-[120px] resize-none border-none bg-transparent shadow-none',
                  STICKY_NOTE_STYLES.textColor,
                  'focus-visible:ring-0 focus-visible:border-none',
                  'text-sm leading-relaxed'
                )}
                style={{
                  fontFamily: ' cursive, "Comic Sans MS", "Segoe Print", sans-serif',
                }}
              />
            </CardContent>
          </Card>
        </div>

        {/* 保存状态提示 */}
        {isSaving && (
          <div className="mt-2 text-xs text-slate-400 text-center">
            正在保存...
          </div>
        )}
      </div>
    </div>
  );
});

KeyInfoCard.displayName = 'KeyInfoCard';

export default KeyInfoCard;
