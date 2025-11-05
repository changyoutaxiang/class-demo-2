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

// Pill 标签样式常量（现代化紧凑设计）
const PILl_STYLES = {
  // 有文档时的样式：蓝色渐变 + 轻微阴影 + 悬停效果
  active: 'bg-gradient-to-r from-sky-500 to-blue-500 hover:from-sky-600 hover:to-blue-600 text-white shadow-[0_1px_3px_rgba(0,0,0,0.2)] hover:shadow-[0_3px_8px_rgba(0,0,0,0.3)] hover:-translate-y-0.5',
  // 无文档时的样式：灰色 + 虚线边框
  inactive: 'bg-slate-800/50 border border-dashed border-slate-600 text-slate-400 hover:border-slate-500 hover:text-slate-300',
  // 文字颜色（已整合到样式中）
  textColor: '', // 不需要，样式已内联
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
        <div className="flex flex-wrap gap-2">
          {DOCUMENT_SLOTS.map((slot) => {
            const doc = documentMap.get(slot.id);
            const Icon = slot.icon;

            if (doc) {
              // 有文档时：Pill 标签样式，可点击跳转
              return (
                <div
                  key={slot.id}
                  onClick={() => handleDocumentClick(doc, slot.id)}
                  className={cn(
                    'group flex items-center gap-2 rounded-full px-3 py-2 text-xs cursor-pointer transition-all duration-200 flex-shrink-0',
                    PILl_STYLES.active
                  )}
                  title={doc.title}
                >
                  <Icon className="h-4 w-4" />
                  <span className="font-medium">{slot.label.replace('文档', '')}</span>
                  <span className="opacity-75 truncate max-w-[120px]">{doc.title}</span>
                </div>
              );
            }

            // 无文档时：虚线 Pill 标签 + 添加按钮
            return (
              <div
                key={slot.id}
                className={cn(
                  'group flex items-center gap-2 rounded-full px-3 py-2 text-xs transition-all duration-200 flex-shrink-0',
                  PILl_STYLES.inactive
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="font-medium">{slot.label.replace('文档', '')}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-auto py-0 px-1 text-xs hover:bg-transparent"
                  onClick={() => handleAddDocument(slot.id)}
                >
                  <LinkIcon className="h-3 w-3 mr-1" />
                  添加
                </Button>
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
