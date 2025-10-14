'use client';

import { memo, useMemo } from 'react';
import {
  FileText,
  Star,
  Paperclip,
  User,
  Clock,
  Calendar,
  CheckSquare,
  AlertTriangle,
  Lightbulb,
  AlertCircle,
  Code,
  TrendingUp,
  Sparkles,
  Tag,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { usePerformanceMonitor } from '@/hooks/usePerformanceMonitor';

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
  // AI 相关字段
  aiSummary?: string | null;
  aiKeywords?: string[] | null;
  aiQualityScore?: number | null;
}

/**
 * Week 3 Day 3 优化:
 * - 使用 React.memo 避免不必要的重渲染
 * - 使用 useMemo 缓存计算结果
 *
 * Week 3 Day 5 优化:
 * - 添加性能监控
 */
export const NotebookCard = memo(function NotebookCard({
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
  aiSummary,
  aiKeywords,
  aiQualityScore,
}: NotebookCardProps) {
  // Week 3 Day 5: 性能监控集成
  usePerformanceMonitor('NotebookCard');
  // Week 3 Day 3 优化: 使用 useMemo 缓存内容预览
  const contentPreview = useMemo(() => {
    if (!content) return '';

    // 简单移除 Markdown 语法
    const plainText = content
      .replace(/[#*`_~\[\]()]/g, '')
      .replace(/\n+/g, ' ')
      .trim();

    const maxLength = 100;
    return plainText.length > maxLength
      ? plainText.substring(0, maxLength) + '...'
      : plainText;
  }, [content]);

  // Week 3 Day 3 优化: 使用 useMemo 缓存相对时间
  const relativeTime = useMemo(() => {
    try {
      return formatDistanceToNow(new Date(updatedAt), {
        addSuffix: true,
        locale: zhCN,
      });
    } catch {
      return '刚刚';
    }
  }, [updatedAt]);

  // 类型图标和样式映射
  const getTypeInfo = (type: string) => {
    const types: Record<string, { label: string; icon: React.ReactNode; color: string; bg: string }> = {
      project_overview: { 
        label: '概览', 
        icon: <FileText className="h-3 w-3" />, 
        color: 'text-gray-400', 
        bg: 'bg-gray-400/10' 
      },
      meeting: { 
        label: '会议', 
        icon: <Calendar className="h-3 w-3" />, 
        color: 'text-blue-400', 
        bg: 'bg-blue-400/10' 
      },
      decision: { 
        label: '决策', 
        icon: <CheckSquare className="h-3 w-3" />, 
        color: 'text-green-400', 
        bg: 'bg-green-400/10' 
      },
      risk: { 
        label: '风险', 
        icon: <AlertTriangle className="h-3 w-3" />, 
        color: 'text-red-400', 
        bg: 'bg-red-400/10' 
      },
      lesson: { 
        label: '教训', 
        icon: <Lightbulb className="h-3 w-3" />, 
        color: 'text-yellow-400', 
        bg: 'bg-yellow-400/10' 
      },
      task_detail: { 
        label: '任务', 
        icon: <CheckSquare className="h-3 w-3" />, 
        color: 'text-cyan-400', 
        bg: 'bg-cyan-400/10' 
      },
      problem_solving: { 
        label: '问题', 
        icon: <AlertCircle className="h-3 w-3" />, 
        color: 'text-orange-400', 
        bg: 'bg-orange-400/10' 
      },
      technical_spec: { 
        label: '技术', 
        icon: <Code className="h-3 w-3" />, 
        color: 'text-purple-400', 
        bg: 'bg-purple-400/10' 
      },
      progress_report: { 
        label: '进度', 
        icon: <TrendingUp className="h-3 w-3" />, 
        color: 'text-indigo-400', 
        bg: 'bg-indigo-400/10' 
      },
    };
    return types[type] || { 
      label: '笔记', 
      icon: <FileText className="h-3 w-3" />, 
      color: 'text-gray-400', 
      bg: 'bg-gray-400/10' 
    };
  };

  // Week 3 Day 3 优化: 使用 useMemo 缓存类型信息
  const typeInfo = useMemo(() => getTypeInfo(type), [type]);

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
        <span className={cn(
          "flex items-center gap-1 px-2 py-0.5 rounded font-medium",
          typeInfo.color,
          typeInfo.bg
        )}>
          {typeInfo.icon}
          {typeInfo.label}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {relativeTime}
        </span>
      </div>

      {/* AI 摘要或内容预览 */}
      {aiSummary ? (
        <div className="mb-2">
          <div className="flex items-center gap-1 mb-1">
            <Sparkles className="h-3 w-3 text-purple-400" />
            <span className="text-xs text-purple-400 font-medium">AI 摘要</span>
          </div>
          <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">
            {aiSummary}
          </p>
        </div>
      ) : contentPreview ? (
        <p className="text-xs text-gray-400 line-clamp-2 mb-2 leading-relaxed">
          {contentPreview}
        </p>
      ) : null}

      {/* AI 关键词 */}
      {aiKeywords && aiKeywords.length > 0 && (
        <div className="flex items-center gap-1 mb-2 flex-wrap">
          <Tag className="h-3 w-3 text-muted-foreground" />
          {aiKeywords.slice(0, 3).map((keyword, index) => (
            <span
              key={index}
              className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400"
            >
              {keyword}
            </span>
          ))}
          {aiKeywords.length > 3 && (
            <span className="text-xs text-muted-foreground">+{aiKeywords.length - 3}</span>
          )}
        </div>
      )}

      {/* 底部信息 */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          {aiQualityScore !== null && aiQualityScore !== undefined && (
            <span className={cn(
              "flex items-center gap-1 font-medium",
              aiQualityScore >= 90 ? 'text-green-400' :
              aiQualityScore >= 70 ? 'text-blue-400' :
              aiQualityScore >= 50 ? 'text-yellow-400' : 'text-red-400'
            )}>
              <Sparkles className="h-3 w-3" />
              {aiQualityScore}
            </span>
          )}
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
});

// Week 3 Day 3 优化: 自定义比较函数，只在关键 props 变化时才重新渲染
NotebookCard.displayName = 'NotebookCard';
