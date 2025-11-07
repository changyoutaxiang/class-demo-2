/**
 * 便利贴卡片组件 - Supabase版本
 * 支持1张便利贴 + 下方文档区域
 * 数据存储在Supabase数据库
 */

'use client';

import { memo, useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { FileText, TrendingUp, Target, Gem } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { DocumentItem } from '@/types';

// 便签纸样式 - 单色深灰渐变（方案B）
const STICKY_NOTE_STYLES = {
  base: 'bg-gradient-to-br from-slate-800/85 to-slate-900/85 border border-slate-500/30 shadow-2xl',
  textColor: 'text-slate-200 placeholder:text-slate-400',
} as const;

interface KeyInfoCardProps {
  projectId: string | null;
  documents?: DocumentItem[]; // 添加文档数据支持
  className?: string;
}

// 文档配置
const DOCUMENT_SLOTS = [
  {
    id: 'background' as const,
    label: '背景',
    icon: FileText,
  },
  {
    id: 'process' as const,
    label: '进程',
    icon: TrendingUp,
  },
  {
    id: 'decision' as const,
    label: '决策',
    icon: Target,
  },
  {
    id: 'value' as const,
    label: '价值',
    icon: Gem,
  },
] as const;

// 文档样式 - 极简设计
const DOC_STYLES = {
  active: 'bg-gradient-to-r from-sky-500 to-blue-500 hover:from-sky-600 hover:to-blue-600 text-white',
  inactive: 'bg-slate-800/50 border border-dashed border-slate-600 text-slate-400',
} as const;

/**
 * 便利贴卡片 - Supabase版本
 */
export const KeyInfoCard = memo(function KeyInfoCard({
  projectId,
  documents = [],
  className,
}: KeyInfoCardProps) {
  const router = useRouter();
  const [note1Content, setNote1Content] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // 构建文档映射
  const documentMap = new Map<string, DocumentItem>();
  if (Array.isArray(documents)) {
    for (const doc of documents) {
      if (doc.document_type && !documentMap.has(doc.document_type)) {
        documentMap.set(doc.document_type, doc);
      }
    }
  }

  // 从 Supabase 加载便利贴内容
  useEffect(() => {
    if (!projectId) {
      setIsLoading(false);
      return;
    }

    const fetchStickyNotes = async () => {
      try {
        console.log('【KEY-INFO-CARD】开始获取便利贴', { projectId, timestamp: new Date().toISOString() });
        const response = await fetch(`/api/sticky-notes?projectId=${projectId}`);
        console.log('【KEY-INFO-CARD】API响应', { status: response.status, ok: response.ok, url: response.url });

        const data = await response.json();
        console.log('【KEY-INFO-CARD】API数据', { data, hasNotes: !!data.notes });

        if (response.ok) {
          setNote1Content(data.notes?.[1] || '');
          console.log('【KEY-INFO-CARD】便利贴加载成功', { content: data.notes?.[1] || '' });
        } else {
          // 详细记录错误信息
          console.error('【KEY-INFO-CARD】API错误', {
            status: response.status,
            statusText: response.statusText,
            error: data.error,
            debug: data.debug
          });

          // 如果是表不存在或其他非关键错误，静默失败
          if (data.error && !data.error.includes('relation "sticky_notes" does not exist')) {
            console.warn('便利贴功能暂时不可用:', data.error);
          }
        }
      } catch (error) {
        // 网络错误或其他异常，记录详细错误
        console.error('【KEY-INFO-CARD】网络错误', {
          error: error,
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined
        });
        console.warn('便利贴功能暂时不可用:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStickyNotes();
  }, [projectId]);

  // 保存便利贴到 Supabase
  const saveToSupabase = async (noteNumber: 1, content: string) => {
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
  const debouncedSave = debounce(async (noteNumber: 1, content: string) => {
    try {
      await saveToSupabase(noteNumber, content);
    } catch (error) {
      toast.error('保存失败，请重试');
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

  // 处理文档点击
  const handleDocumentClick = (doc: DocumentItem) => {
    if (doc.url) {
      router.push(doc.url);
      toast.success('正在跳转到文档');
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
    <div className={cn('space-y-3 h-full flex flex-col', className)}>
      {/* 外框容器 */}
      <div className={cn(
        'rounded-lg border border-slate-500/40 bg-slate-900/50 p-4 shadow-2xl h-full flex flex-col'
      )}>
        {/* 布局：70% 便利贴 + 30% 文档区域 */}
        <div className="flex flex-col h-full">
          {/* 便利贴1 - 70% */}
          <Card className={cn(STICKY_NOTE_STYLES.base, 'mb-3 flex-[7]')}>
            <CardContent className="p-3 h-full">
              <Textarea
                value={note1Content}
                onChange={handleNote1Change}
                placeholder="在这里记录你的想法..."
                className={cn(
                  'min-h-0 h-full resize-none border-none bg-transparent shadow-none',
                  STICKY_NOTE_STYLES.textColor,
                  'focus-visible:ring-0 focus-visible:border-none',
                  'text-sm leading-relaxed'
                )}
              />
            </CardContent>
          </Card>

          {/* 文档区域 - 30% */}
          <div className="flex-[3] px-3">
            <div className="h-full flex items-center">
              <div className="flex flex-wrap gap-2 w-full justify-between">
                {DOCUMENT_SLOTS.map((slot, index) => {
                  const doc = documentMap.get(slot.id);
                  const Icon = slot.icon;

                  if (doc) {
                    // 有文档：显示蓝色标签，可点击
                    return (
                      <div
                        key={slot.id}
                        onClick={() => handleDocumentClick(doc)}
                        className={cn(
                          'flex items-center gap-2 rounded-full px-4 py-3 text-sm cursor-pointer transition-all duration-200',
                          DOC_STYLES.active
                        )}
                        title={doc.title}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="font-medium">{slot.label}</span>
                      </div>
                    );
                  }

                  // 无文档：显示灰色标签
                  return (
                    <div
                      key={slot.id}
                      className={cn(
                        'flex items-center gap-2 rounded-full px-4 py-3 text-sm',
                        DOC_STYLES.inactive
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="font-medium">{slot.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

KeyInfoCard.displayName = 'KeyInfoCard';

export default KeyInfoCard;
