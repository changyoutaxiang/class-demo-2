/**
 * 重点文档卡片组件
 *
 * 展示单个重点文档的概览信息
 */

import Link from 'next/link';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { FileText, Folder } from 'lucide-react';
import type { FeaturedDocument } from '@/types/workspace';

interface DocumentCardProps {
  document: FeaturedDocument;
}

/**
 * 根据文档分类返回对应的图标和颜色
 */
function getCategoryConfig(category: string | null | undefined) {
  const categoryMap: Record<string, { icon: string; color: string }> = {
    技术: { icon: '💻', color: 'text-blue-400' },
    设计: { icon: '🎨', color: 'text-purple-400' },
    产品: { icon: '📱', color: 'text-green-400' },
    管理: { icon: '📊', color: 'text-yellow-400' },
    笔记: { icon: '📝', color: 'text-gray-400' },
  };

  return categoryMap[category || ''] || { icon: '📄', color: 'text-gray-400' };
}

/**
 * 格式化相对时间（中文）
 */
function formatRelativeTime(dateString: string): string {
  try {
    const date = parseISO(dateString);
    return formatDistanceToNow(date, { locale: zhCN, addSuffix: true });
  } catch {
    return '未知时间';
  }
}

export function DocumentCard({ document }: DocumentCardProps) {
  const categoryConfig = getCategoryConfig(document.category);

  return (
    <Link
      href={`/notebooks/${document.id}`}
      className="block bg-[#0f172a] rounded-lg p-4 border border-[#475569] hover:border-blue-500/50 transition-all duration-200 hover:shadow-lg hover:shadow-blue-500/10"
    >
      {/* 卡片头部：图标和分类 */}
      <div className="flex items-start gap-3 mb-3">
        {/* 文档图标 */}
        <div
          className={`flex-shrink-0 w-10 h-10 rounded-lg bg-[#1e293b] border border-[#475569] flex items-center justify-center text-xl ${categoryConfig.color}`}
        >
          {categoryConfig.icon}
        </div>

        <div className="flex-1 min-w-0">
          {/* 文档标题 */}
          <h3 className="text-base font-semibold text-white truncate mb-1">
            {document.title}
          </h3>

          {/* 分类标签 */}
          {document.category && (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-gray-500/10 border border-gray-500/20 ${categoryConfig.color}`}
            >
              {document.category}
            </span>
          )}
        </div>
      </div>

      {/* 文档描述（截断） */}
      {document.description && (
        <p className="text-sm text-gray-400 line-clamp-2 mb-3 min-h-[2.5rem]">
          {document.description}
        </p>
      )}

      {/* 卡片底部：关联项目和更新时间 */}
      <div className="flex items-center justify-between text-xs">
        {/* 关联项目 */}
        {document.project ? (
          <div className="flex items-center gap-1.5 text-gray-400">
            <Folder className="w-3 h-3" />
            <span className="truncate max-w-[120px]" title={document.project.name}>
              {document.project.name}
            </span>
            {document.project.color && (
              <div
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{ backgroundColor: document.project.color }}
                aria-label="项目颜色标记"
              />
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-gray-500">
            <FileText className="w-3 h-3" />
            <span>独立文档</span>
          </div>
        )}

        {/* 更新时间 */}
        <div className="text-gray-500" title={document.updatedAt}>
          {formatRelativeTime(document.updatedAt)}
        </div>
      </div>
    </Link>
  );
}
