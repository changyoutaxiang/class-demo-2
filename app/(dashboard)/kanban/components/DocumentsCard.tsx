/**
 * 文档区域卡片组件（项目看板专用）
 *
 * 从 project-card-neo 提取的 DocumentsSection
 * 四个固定坑位：背景、进程、决策、价值
 */

'use client';

import { memo, useMemo } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BookOpen, FileText, TrendingUp, Target, Gem } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DocumentItem {
  id: string;
  title: string;
  document_type: 'background' | 'process' | 'decision' | 'value';
  url: string;
}

interface DocumentsCardProps {
  documents: DocumentItem[];
  className?: string;
}

// 四个固定坑位配置
const DOCUMENT_SLOTS = [
  {
    id: 'background' as const,
    label: '背景',
    icon: FileText,
    color: 'text-blue-400',
    bgActive: 'bg-blue-500/10 border-blue-400/60 hover:border-blue-400',
    bgInactive: 'bg-black/10 border-white/10',
  },
  {
    id: 'process' as const,
    label: '进程',
    icon: TrendingUp,
    color: 'text-green-400',
    bgActive: 'bg-green-500/10 border-green-400/60 hover:border-green-400',
    bgInactive: 'bg-black/10 border-white/10',
  },
  {
    id: 'decision' as const,
    label: '决策',
    icon: Target,
    color: 'text-amber-400',
    bgActive: 'bg-amber-500/10 border-amber-400/60 hover:border-amber-400',
    bgInactive: 'bg-black/10 border-white/10',
  },
  {
    id: 'value' as const,
    label: '价值',
    icon: Gem,
    color: 'text-purple-400',
    bgActive: 'bg-purple-500/10 border-purple-400/60 hover:border-purple-400',
    bgInactive: 'bg-black/10 border-white/10',
  },
];

/**
 * 文档区域卡片组件
 */
export const DocumentsCard = memo(function DocumentsCard({
  documents,
  className,
}: DocumentsCardProps) {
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

  // 如果没有任何文档，显示空状态提示
  if (documentMap.size === 0) {
    return (
      <Card className={cn('bg-gradient-to-br from-card to-sky-500/5', className)}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sky-300">
            <BookOpen className="h-5 w-5" />
            重点文档
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-400">
            暂无项目文档。您可以在「知识库」中创建笔记，并标记为项目文档类型。
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('bg-gradient-to-br from-card to-sky-500/5', className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sky-300">
          <BookOpen className="h-5 w-5" />
          重点文档
        </CardTitle>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {DOCUMENT_SLOTS.map((slot) => {
            const doc = documentMap.get(slot.id);
            const Icon = slot.icon;

            if (doc) {
              // 有文档时：亮起状态，可点击跳转
              return (
                <Link
                  key={slot.id}
                  href={doc.url}
                  className={cn(
                    'group flex flex-col items-center justify-center gap-2 rounded-lg border px-3 py-4 text-xs cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-lg',
                    slot.bgActive
                  )}
                >
                  <Icon className={cn('h-5 w-5', slot.color)} />
                  <span className={cn('font-medium', slot.color)}>{slot.label}</span>
                  <span className="text-xs text-slate-400 text-center line-clamp-1">
                    {doc.title}
                  </span>
                </Link>
              );
            }

            // 无文档时：暗淡状态，不可点击
            return (
              <div
                key={slot.id}
                className={cn(
                  'flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-4 text-xs cursor-default opacity-50',
                  slot.bgInactive
                )}
                aria-label={`${slot.label}文档未关联`}
                title={`${slot.label}文档未关联`}
              >
                <Icon className="h-5 w-5 text-slate-500" />
                <span className="font-medium text-slate-500">{slot.label}</span>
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
