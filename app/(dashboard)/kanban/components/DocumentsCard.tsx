/**
 * 文档区域卡片组件（项目看板专用）
 *
 * 从 project-card-neo 提取的 DocumentsSection
 * 四个固定坑位：背景、进程、决策、价值
 * 设计风格：黄色便签纸效果
 */

'use client';

import { memo, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BookOpen, FileText, TrendingUp, Target, Gem, Link as LinkIcon } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { DocumentItem, DocumentType } from '@/types';

interface DocumentsCardProps {
  documents: DocumentItem[];
  className?: string;
}

// 便签纸样式常量（统一管理，避免重复）
const STICKY_NOTE_STYLES = {
  // 有文档时的样式：亮黄色 + 阴影 + 悬停效果
  active: 'bg-gradient-to-br from-yellow-100 to-yellow-200 border-yellow-300 shadow-[0_2px_8px_rgba(234,179,8,0.2)] hover:shadow-[0_4px_12px_rgba(234,179,8,0.3)] hover:-translate-y-0.5',
  // 无文档时的样式：淡黄色 + 虚线边框
  inactive: 'bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200/40 border-dashed',
  // 文字颜色（深色主题下使用）
  textColor: 'text-slate-700',
} as const;

// 四个固定坑位配置 - 便签纸风格
const DOCUMENT_SLOTS = [
  {
    id: 'background' as const,
    label: '背景文档',
    icon: FileText,
  },
  {
    id: 'process' as const,
    label: '进程文档',
    icon: TrendingUp,
  },
  {
    id: 'decision' as const,
    label: '决策文档',
    icon: Target,
  },
  {
    id: 'value' as const,
    label: '价值文档',
    icon: Gem,
  },
] as const;

/**
 * 文档区域卡片组件
 */
export const DocumentsCard = memo(function DocumentsCard({
  documents,
  className,
}: DocumentsCardProps) {
  const router = useRouter();

  // 🎯 性能优化：使用 useMemo 缓存文档映射
  const documentMap = useMemo(() => {
    if (!Array.isArray(documents) || documents.length === 0) {
      return new Map();
    }

    const map = new Map<string, DocumentItem>();
    for (const doc of documents) {
      if (doc.document_type && !map.has(doc.document_type)) {
        map.set(doc.document_type, doc);
      }
    }
    return map;
  }, [documents]);

  // 处理文档链接点击（带调试信息）
  const handleDocumentClick = (doc: DocumentItem, docType: string) => {
    console.log('【文档点击】', {
      docType,
      docId: doc.id,
      docTitle: doc.title,
      url: doc.url,
    });

    // 跳转到记事本页面
    if (doc.url) {
      router.push(doc.url);
      toast.success(`正在跳转到${DOCUMENT_SLOTS.find(s => s.id === docType)?.label || '文档'}`);
    }
  };

  // 处理添加文档链接
  const handleAddDocument = (docType: DocumentType) => {
    const slot = DOCUMENT_SLOTS.find((s) => s.id === docType);
    const docLabel = slot?.label || '文档';

    // TODO: 未来实现完整的文档添加对话框
    // 当前提供友好的提示信息，避免用户困惑
    toast.info('功能开发中', {
      description: `"${docLabel}"的添加功能正在开发中，敬请期待！`,
      duration: 3000,
    });

    // 开发环境调试日志
    if (process.env.NODE_ENV === 'development') {
      console.warn('[DocumentsCard] 添加文档:', docType);
    }
  };

  return (
    <Card className={cn('bg-gradient-to-br from-card to-sky-500/5', className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sky-300">
          <BookOpen className="h-5 w-5" />
          重点文档
        </CardTitle>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {DOCUMENT_SLOTS.map((slot) => {
            const doc = documentMap.get(slot.id);
            const Icon = slot.icon;

            if (doc) {
              // 有文档时：便签纸样式，可点击跳转
              return (
                <div key={slot.id} className="relative group">
                  <div
                    onClick={() => handleDocumentClick(doc, slot.id)}
                    aria-label={`查看${slot.label}: ${doc.title}`}
                    className={cn(
                      'flex flex-col gap-3 rounded-md border-2 px-4 py-6 text-xs cursor-pointer transition-all duration-200',
                      STICKY_NOTE_STYLES.active
                    )}
                  >
                    {/* 便签纸顶部图标 */}
                    <div className="flex items-center justify-center">
                      <Icon className={cn('h-6 w-6', STICKY_NOTE_STYLES.textColor)} />
                    </div>

                    {/* 便签纸标题 */}
                    <div className="text-center">
                      <div className={cn('font-semibold text-sm mb-1', STICKY_NOTE_STYLES.textColor)}>
                        {slot.label}
                      </div>
                      <div className="text-xs text-slate-600 line-clamp-2 min-h-[2.5rem]">
                        {doc.title}
                      </div>
                    </div>

                    {/* 跳转提示 */}
                    <div className="text-center text-[10px] text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
                      点击查看 →
                    </div>
                  </div>
                </div>
              );
            }

            // 无文档时：空便签纸样式 + 添加按钮
            return (
              <div key={slot.id} className="relative group">
                <div
                  className={cn(
                    'flex flex-col items-center justify-center gap-3 rounded-md border-2 px-4 py-6 text-xs transition-all duration-200',
                    STICKY_NOTE_STYLES.inactive
                  )}
                >
                  {/* 空便签纸图标 */}
                  <Icon className="h-6 w-6 text-slate-400" />

                  {/* 空便签纸标题 */}
                  <div className="text-center">
                    <div className="font-semibold text-sm text-slate-500 mb-3">
                      {slot.label}
                    </div>

                    {/* 添加文档链接按钮 */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-auto py-1 px-2 text-xs text-slate-600 hover:text-slate-800 hover:bg-yellow-200/50"
                      onClick={() => handleAddDocument(slot.id)}
                    >
                      <LinkIcon className="h-3 w-3 mr-1" />
                      添加文档链接
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
});

DocumentsCard.displayName = 'DocumentsCard';

export default DocumentsCard;
