'use client';

import { useState, useEffect, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Search,
  Loader2,
  Sparkles,
  FileText,
  Clock,
  TrendingUp,
  X,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { toast } from 'sonner';
import { NotebookType } from '@/types/notebook';
import { useTimezone } from '@/lib/hooks/useTimezone';

interface SearchResult {
  id: string;
  title: string;
  content: string;
  contentPreview: string;
  type: NotebookType;
  tags: string[];
  projectId?: string;
  createdAt: string;
  updatedAt: string;
  similarityScore: number;
  keywordScore?: number;
  combinedScore: number;
  matchType: 'semantic' | 'keyword' | 'both';
}

interface SearchMetadata {
  total: number;
  threshold: number;
  limit: number;
  embeddingDimensions: number;
  tokensUsed: number;
  searchTime: number;
  embeddingTime: number;
}

interface SemanticSearchProps {
  placeholder?: string;
  defaultMode?: 'semantic' | 'hybrid';
  showAdvancedOptions?: boolean;
  onResultClick?: (result: SearchResult) => void;
  className?: string;
}

const typeLabels: Record<NotebookType, string> = {
  project_overview: '项目概览',
  meeting: '会议纪要',
  decision: '决策记录',
  risk: '风险记录',
  lesson: '经验教训',
  task_detail: '任务详情',
  problem_solving: '问题解决',
  technical_spec: '技术方案',
  progress_report: '进度报告',
};

export function SemanticSearch({
  placeholder = '搜索笔记...',
  defaultMode = 'hybrid',
  showAdvancedOptions = false,
  onResultClick,
  className,
}: SemanticSearchProps) {
  const { formatters } = useTimezone();
  const [query, setQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'semantic' | 'hybrid'>(defaultMode);
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [metadata, setMetadata] = useState<SearchMetadata | null>(null);
  const [showResults, setShowResults] = useState(false);

  // 防抖搜索
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);

  const performSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery || searchQuery.trim().length < 2) {
      setResults([]);
      setMetadata(null);
      setShowResults(false);
      return;
    }

    setIsSearching(true);
    setShowResults(true);

    try {
      const response = await fetch('/api/search/semantic', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: searchQuery,
          searchMode,
          threshold: 0.5,
          limit: 10,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '搜索失败');
      }

      setResults(data.results || []);
      setMetadata(data.metadata);

      if (data.results.length === 0) {
        toast.info('未找到相关笔记');
      }
    } catch (error) {
      console.error('Search error:', error);
      toast.error('搜索失败，请稍后重试');
      setResults([]);
      setMetadata(null);
    } finally {
      setIsSearching(false);
    }
  }, [searchMode]);

  // 处理输入变化（带防抖）
  const handleInputChange = (value: string) => {
    setQuery(value);

    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    if (value.trim().length >= 2) {
      const timeout = setTimeout(() => {
        performSearch(value);
      }, 500); // 500ms 防抖

      setSearchTimeout(timeout);
    } else {
      setResults([]);
      setMetadata(null);
      setShowResults(false);
    }
  };

  // 清除搜索
  const handleClear = () => {
    setQuery('');
    setResults([]);
    setMetadata(null);
    setShowResults(false);
  };

  // 高亮关键词
  const highlightText = (text: string, query: string) => {
    if (!query || query.trim().length === 0) return text;

    const words = query.trim().split(/\s+/);
    let highlightedText = text;

    words.forEach(word => {
      const regex = new RegExp(`(${word})`, 'gi');
      highlightedText = highlightedText.replace(
        regex,
        '<mark class="bg-yellow-200 dark:bg-yellow-800 px-0.5 rounded">$1</mark>'
      );
    });

    return highlightedText;
  };

  return (
    <div className={cn('relative w-full', className)}>
      {/* 搜索框 */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder={placeholder}
          className="pl-10 pr-24 h-11 text-base"
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {query && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClear}
              className="h-7 w-7 p-0"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
          {isSearching && (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          )}
          <Badge variant="outline" className="text-xs">
            {searchMode === 'hybrid' ? '混合' : '语义'}
          </Badge>
        </div>
      </div>

      {/* 搜索结果 */}
      {showResults && (
        <Card className="absolute top-full mt-2 w-full max-h-[600px] overflow-y-auto z-50 shadow-lg">
          <CardContent className="p-0">
            {results.length === 0 && !isSearching && (
              <div className="p-8 text-center text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>未找到相关笔记</p>
                <p className="text-sm mt-1">尝试使用不同的关键词</p>
              </div>
            )}

            {results.map((result, index) => (
              <Link
                key={result.id}
                href={`/notebooks/${result.id}`}
                onClick={() => {
                  onResultClick?.(result);
                  setShowResults(false);
                }}
                className="block"
              >
                <div
                  className={cn(
                    'p-4 hover:bg-accent transition-colors border-b last:border-b-0',
                    index === 0 && 'border-t-0'
                  )}
                >
                  {/* 标题和评分 */}
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex-1">
                      <h3
                        className="font-medium text-sm mb-1 line-clamp-1"
                        dangerouslySetInnerHTML={{
                          __html: highlightText(result.title, query),
                        }}
                      />
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-xs">
                          {typeLabels[result.type] || result.type}
                        </Badge>
                        {result.tags.slice(0, 2).map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                        {result.tags.length > 2 && (
                          <span className="text-xs text-muted-foreground">
                            +{result.tags.length - 2}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {result.matchType === 'both' && (
                        <Sparkles className="h-3.5 w-3.5 text-purple-500" />
                      )}
                      <div className="text-right">
                        <div className="text-xs font-medium text-green-600">
                          {(result.combinedScore * 100).toFixed(0)}%
                        </div>
                        <div className="text-xs text-muted-foreground">
                          相关度
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 内容预览 */}
                  <p
                    className="text-sm text-muted-foreground line-clamp-2"
                    dangerouslySetInnerHTML={{
                      __html: highlightText(result.contentPreview, query),
                    }}
                  />

                  {/* 时间 */}
                  <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatters.formatDate(result.updatedAt)}
                    </div>
                  </div>
                </div>
              </Link>
            ))}

            {/* 搜索元数据 */}
            {metadata && results.length > 0 && (
              <div className="p-3 bg-muted/30 border-t text-xs text-muted-foreground">
                <div className="flex items-center justify-between">
                  <span>
                    找到 {metadata.total} 条结果 · 耗时 {metadata.searchTime}ms
                  </span>
                  <span className="flex items-center gap-1">
                    <TrendingUp className="h-3 w-3" />
                    {searchMode === 'hybrid' ? '混合搜索' : '语义搜索'}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
