'use client';

import { FileText, Star, Paperclip, User, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';

interface NotebookCardProps {
  id: string;
  title: string;
  type: string;
  content: string;
  updatedAt: string;
  isFavorite?: boolean;
  attachmentCount?: number;
  author?: string;
  isSelected: boolean;
  onClick: () => void;
}

export function NotebookCard({
  id,
  title,
  type,
  content,
  updatedAt,
  isFavorite = false,
  attachmentCount = 0,
  author,
  isSelected,
  onClick,
}: NotebookCardProps) {
  // 生成内容预览（去除 Markdown 标记）
  const getContentPreview = (text: string, maxLength: number = 100) => {
    // 简单移除 Markdown 语法
    const plainText = text
      .replace(/[#*`_~\[\]()]/g, '')
      .replace(/\n+/g, ' ')
      .trim();
    
    return plainText.length > maxLength
      ? plainText.substring(0, maxLength) + '...'
      : plainText;
  };

  // 格式化相对时间
  const getRelativeTime = (date: string) => {
    try {
      return formatDistanceToNow(new Date(date), {
        addSuffix: true,
        locale: zhCN,
      });
    } catch {
      return '刚刚';
    }
  };

  // 类型图标映射
  const getTypeLabel = (type: string) => {
    const types: Record<string, string> = {
      project_overview: '项目',
      meeting: '会议',
      decision: '决策',
      risk: '风险',
      lesson: '教训',
      task_detail: '任务',
      problem_solving: '问题',
      technical_spec: '技术',
      progress_report: '进度',
    };
    return types[type] || '笔记';
  };

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left p-4 rounded-lg border transition-all',
        'hover:border-blue-500/50 hover:bg-accent/50',
        isSelected
          ? 'border-blue-500 bg-accent shadow-md'
          : 'border-border bg-card'
      )}
    >
      {/* 标题 */}
      <div className="flex items-start gap-2 mb-2">
        <FileText className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
        <h3 className="flex-1 font-medium text-sm line-clamp-1 text-white">
          {title || '无标题'}
        </h3>
        {isFavorite && <Star className="h-4 w-4 text-yellow-500 fill-yellow-500 shrink-0" />}
      </div>

      {/* 元信息 */}
      <div className="flex items-center gap-2 mb-2 text-xs text-muted-foreground">
        <span className="px-2 py-0.5 bg-primary/10 text-primary rounded">
          {getTypeLabel(type)}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {getRelativeTime(updatedAt)}
        </span>
      </div>

      {/* 内容预览 */}
      {content && (
        <p className="text-xs text-gray-400 line-clamp-2 mb-2 leading-relaxed">
          {getContentPreview(content)}
        </p>
      )}

      {/* 底部信息 */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          {attachmentCount > 0 && (
            <span className="flex items-center gap-1">
              <Paperclip className="h-3 w-3" />
              {attachmentCount}
            </span>
          )}
          {author && (
            <span className="flex items-center gap-1">
              <User className="h-3 w-3" />
              {author}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
