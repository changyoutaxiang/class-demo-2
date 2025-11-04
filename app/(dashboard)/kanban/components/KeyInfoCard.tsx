/**
 * 便利贴卡片组件 - 极简版
 * 支持2张便利贴并排显示
 * 自动保存到本地存储
 */

'use client';

import { memo, useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

// 便签纸样式 - 深蓝紫渐变（方案B）
const STICKY_NOTE_STYLES = {
  base: 'bg-gradient-to-br from-indigo-900/80 via-purple-900/80 to-slate-900/80 border border-indigo-500/30 backdrop-blur-md shadow-2xl',
  textColor: 'text-slate-200 placeholder:text-slate-400',
} as const;

interface KeyInfoCardProps {
  projectId: string | null;
  className?: string;
}

/**
 * 便利贴卡片 - 极简版
 */
export const KeyInfoCard = memo(function KeyInfoCard({
  projectId,
  className,
}: KeyInfoCardProps) {
  const [note1Content, setNote1Content] = useState('');
  const [note2Content, setNote2Content] = useState('');

  // 从本地存储加载便利贴内容
  useEffect(() => {
    if (!projectId) return;

    const savedNote1 = localStorage.getItem(`kanban-sticky-note-${projectId}-1`);
    const savedNote2 = localStorage.getItem(`kanban-sticky-note-${projectId}-2`);

    if (savedNote1) setNote1Content(savedNote1);
    if (savedNote2) setNote2Content(savedNote2);
  }, [projectId]);

  // 保存到本地存储
  const saveToLocalStorage = (noteNum: 1 | 2, text: string) => {
    if (!projectId) return;
    localStorage.setItem(`kanban-sticky-note-${projectId}-${noteNum}`, text);
  };

  // 处理内容变化
  const handleNote1Change = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContent = e.target.value;
    setNote1Content(newContent);
    if (newContent.trim()) {
      saveToLocalStorage(1, newContent);
    }
  };

  const handleNote2Change = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContent = e.target.value;
    setNote2Content(newContent);
    if (newContent.trim()) {
      saveToLocalStorage(2, newContent);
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

  return (
    <div className={cn('space-y-3', className)}>
      {/* 外框容器 */}
      <div className={cn(
        'rounded-lg border border-indigo-500/40 bg-slate-900/50 p-4 shadow-2xl',
        'backdrop-blur-sm'
      )}>
        {/* 2张便利贴垂直排列，总面积与原来单张便利贴相当 */}
        <div className="space-y-3">
          {/* 便利贴1 */}
          <Card
            className={cn(
              STICKY_NOTE_STYLES.base,
              'transform rotate-[-0.5deg] transition-all duration-200 hover:rotate-0'
            )}
          >
            <CardContent className="p-3">
              <Textarea
                value={note1Content}
                onChange={handleNote1Change}
                placeholder="在这里记录你的想法..."
                className={cn(
                  'min-h-[110px] resize-none border-none bg-transparent shadow-none',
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
            <CardContent className="p-3">
              <Textarea
                value={note2Content}
                onChange={handleNote2Change}
                placeholder="在这里记录你的想法..."
                className={cn(
                  'min-h-[110px] resize-none border-none bg-transparent shadow-none',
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
      </div>
    </div>
  );
});

KeyInfoCard.displayName = 'KeyInfoCard';

export default KeyInfoCard;
