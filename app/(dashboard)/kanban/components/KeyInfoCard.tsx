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

// 便签纸样式 - 暗灰系 + 微光效果
const STICKY_NOTE_STYLES = {
  base: 'bg-gradient-to-br from-slate-900/95 via-slate-800/95 to-slate-900/95 border border-cyan-400/40 shadow-[0_0_20px_rgba(34,211,238,0.15)] shadow-2xl',
  textColor: 'text-slate-200 placeholder:text-slate-500',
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
          STICKY_NOTE_STYLES.base,
          'transform rotate-[-0.5deg]',
          className
        )}
      >
        <CardContent className="p-6">
          <div className="flex flex-col items-center justify-center h-32 text-slate-400">
            <StickyNote className="h-8 w-8 mb-2 text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.6)]" />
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
            <StickyNote className="h-5 w-5 text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.6)]" />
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
              className="h-7 px-2 text-xs text-cyan-300 hover:bg-cyan-500/20 hover:shadow-[0_0_10px_rgba(34,211,238,0.3)] border border-cyan-400/30 transition-all duration-300"
            >
              <Save className="h-3 w-3 mr-1" />
              {isSaving ? '保存中...' : '保存'}
            </Button>
            {content && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="h-7 px-2 text-xs text-slate-400 hover:bg-red-500/20 hover:text-red-400 border border-red-500/30 hover:shadow-[0_0_10px_rgba(248,113,113,0.3)] transition-all duration-300"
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
            'min-h-[200px] resize-none border border-cyan-400/20 bg-slate-900/70 shadow-[inset_0_0_15px_rgba(34,211,238,0.1)]',
            STICKY_NOTE_STYLES.textColor,
            'focus-visible:ring-2 focus-visible:ring-cyan-400/60 focus-visible:border-cyan-400/60 focus-visible:shadow-[0_0_15px_rgba(34,211,238,0.4),inset_0_0_15px_rgba(34,211,238,0.2)]',
            'text-sm leading-relaxed transition-all duration-300'
          )}
          style={{
            fontFamily: ' cursive, "Comic Sans MS", "Segoe Print", sans-serif',
          }}
        />

        {/* 便利贴底部提示 */}
        <div className="mt-3 text-xs text-slate-400 text-center">
          💡 内容会自动保存到本地
        </div>
      </CardContent>
    </Card>
  );
});

KeyInfoCard.displayName = 'KeyInfoCard';

export default KeyInfoCard;
