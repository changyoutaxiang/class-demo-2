/**
 * 便利贴卡片组件
 * 类似 post-it note，可以随手记录任意内容
 * 支持自动保存到本地存储
 */

'use client';

import { memo, useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { StickyNote, Save } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface KeyInfoCardProps {
  projectId: string | null;
  className?: string;
}

// 便签纸样式
const STICKY_NOTE_STYLES = {
  base: 'bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-300/60 shadow-lg',
  textColor: 'text-slate-700 placeholder:text-slate-400',
} as const;

/**
 * 便利贴卡片
 */
export const KeyInfoCard = memo(function KeyInfoCard({
  projectId,
  className,
}: KeyInfoCardProps) {
  const [content, setContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // 从本地存储加载便利贴内容
  useEffect(() => {
    if (!projectId) return;

    const savedContent = localStorage.getItem(`kanban-sticky-note-${projectId}`);
    if (savedContent) {
      setContent(savedContent);
    }
  }, [projectId]);

  // 保存到本地存储
  const saveToLocalStorage = (text: string) => {
    if (!projectId) return;

    localStorage.setItem(`kanban-sticky-note-${projectId}`, text);
  };

  // 处理内容变化
  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContent = e.target.value;
    setContent(newContent);

    // 自动保存（延迟500ms，避免频繁保存）
    if (newContent.trim()) {
      saveToLocalStorage(newContent);
    }
  };

  // 手动保存
  const handleSave = () => {
    if (!projectId) {
      toast.error('请先选择项目');
      return;
    }

    setIsSaving(true);
    saveToLocalStorage(content);

    setTimeout(() => {
      setIsSaving(false);
      toast.success('便利贴已保存', {
        description: '内容已自动保存到本地',
      });
    }, 300);
  };

  // 清空便利贴
  const handleClear = () => {
    if (confirm('确定要清空便利贴内容吗？')) {
      setContent('');
      if (projectId) {
        localStorage.removeItem(`kanban-sticky-note-${projectId}`);
      }
      toast.info('便利贴已清空');
    }
  };

  // 未选择项目时的显示
  if (!projectId) {
    return (
      <Card
        className={cn(
          'bg-gradient-to-br from-card to-secondary/20 border-white/10',
          className
        )}
      >
        <CardContent className="p-6">
          <div className="flex flex-col items-center justify-center h-32 text-slate-500">
            <StickyNote className="h-8 w-8 mb-2 text-slate-400" />
            <p className="text-sm">选择项目后可使用便利贴</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      className={cn(
        STICKY_NOTE_STYLES.base,
        'transform rotate-[-0.5deg] transition-all duration-200 hover:rotate-0',
        className
      )}
    >
      <CardContent className="p-4">
        {/* 便利贴标题栏 */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <StickyNote className="h-5 w-5 text-yellow-600" />
            <span className={cn('font-semibold text-sm', STICKY_NOTE_STYLES.textColor)}>
              便利贴
            </span>
          </div>

          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSave}
              disabled={isSaving}
              className="h-7 px-2 text-xs text-yellow-700 hover:bg-yellow-200/50"
            >
              <Save className="h-3 w-3 mr-1" />
              {isSaving ? '保存中...' : '保存'}
            </Button>
            {content && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="h-7 px-2 text-xs text-slate-500 hover:bg-red-100 hover:text-red-600"
              >
                清空
              </Button>
            )}
          </div>
        </div>

        {/* 便利贴内容区 */}
        <Textarea
          value={content}
          onChange={handleContentChange}
          placeholder="在这里记录你的想法、待办事项或重要信息..."
          className={cn(
            'min-h-[200px] resize-none border-none shadow-inner bg-yellow-50/50',
            STICKY_NOTE_STYLES.textColor,
            'focus-visible:ring-1 focus-visible:ring-yellow-400',
            'text-sm leading-relaxed'
          )}
          style={{
            fontFamily: ' cursive, "Comic Sans MS", "Segoe Print", sans-serif',
          }}
        />

        {/* 便利贴底部提示 */}
        <div className="mt-3 text-xs text-slate-500 text-center">
          💡 内容会自动保存到本地
        </div>
      </CardContent>
    </Card>
  );
});

KeyInfoCard.displayName = 'KeyInfoCard';

export default KeyInfoCard;
