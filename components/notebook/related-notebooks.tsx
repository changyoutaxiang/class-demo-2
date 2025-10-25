'use client';

/**
 * 相关笔记推荐组件
 * 
 * 功能：
 * - 基于向量相似度显示相关笔记
 * - 可视化相似度分数
 * - 支持点击跳转
 * - 自动刷新和加载状态
 */

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { RefreshCw, FileText, TrendingUp, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';

interface RecommendedNotebook {
  id: string;
  title: string;
  similarity: number;
  snippet: string;
  tags: string[];
  project_id?: string;
  created_at: string;
}

interface RelatedNotebooksProps {
  notebookId: string;
  limit?: number;
  threshold?: number;
  className?: string;
  onNotebookClick?: (id: string) => void;
}

export function RelatedNotebooks({
  notebookId,
  limit = 5,
  threshold = 0.7,
  className = '',
  onNotebookClick,
}: RelatedNotebooksProps) {
  const router = useRouter();
  const [recommendations, setRecommendations] = useState<RecommendedNotebook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<{
    total: number;
    threshold: number;
    avgSimilarity: number;
  } | null>(null);

  const fetchRecommendations = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(
        `/api/ai/recommendations/notebooks/${notebookId}?limit=${limit}&threshold=${threshold}`
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || '获取推荐失败');
      }

      const data = await response.json();
      setRecommendations(data.recommendations || []);
      setMeta(data.meta || null);
    } catch (err) {
      console.error('获取相关笔记失败:', err);
      setError(err instanceof Error ? err.message : '未知错误');
    } finally {
      setLoading(false);
    }
  }, [notebookId, limit, threshold]);

  useEffect(() => {
    if (notebookId) {
      fetchRecommendations();
    }
  }, [notebookId, fetchRecommendations]);

  const handleNotebookClick = (id: string) => {
    if (onNotebookClick) {
      onNotebookClick(id);
    } else {
      router.push(`/notebooks/${id}`);
    }
  };

  const getSimilarityColor = (similarity: number): string => {
    if (similarity >= 0.9) return 'text-green-600 dark:text-green-400';
    if (similarity >= 0.8) return 'text-blue-600 dark:text-blue-400';
    if (similarity >= 0.7) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-gray-600 dark:text-gray-400';
  };

  const getSimilarityLabel = (similarity: number): string => {
    if (similarity >= 0.9) return '非常相关';
    if (similarity >= 0.8) return '高度相关';
    if (similarity >= 0.7) return '相关';
    return '可能相关';
  };

  if (loading) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4" />
            相关笔记
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-1/4" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4" />
            相关笔记
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
          <Button
            variant="outline"
            size="sm"
            className="mt-3 w-full"
            onClick={fetchRecommendations}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            重试
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (recommendations.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4" />
            相关笔记
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <FileText className="mb-3 h-12 w-12 text-muted-foreground opacity-50" />
            <p className="text-sm text-muted-foreground">
              暂无相似度足够高的笔记
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              创建更多内容相关的笔记后，这里会显示推荐
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="mt-4"
              onClick={fetchRecommendations}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              刷新
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4" />
            相关笔记
            <Badge variant="secondary" className="text-xs">
              {recommendations.length}
            </Badge>
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchRecommendations}
            className="h-8 w-8 p-0"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
        {meta && (
          <p className="text-xs text-muted-foreground">
            平均相似度: {Math.round(meta.avgSimilarity * 100)}%
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {recommendations.map((notebook) => (
          <div
            key={notebook.id}
            className="group cursor-pointer rounded-lg border border-transparent p-3 transition-all hover:border-border hover:bg-accent/50"
            onClick={() => handleNotebookClick(notebook.id)}
          >
            {/* 标题和相似度 */}
            <div className="mb-2 flex items-start justify-between gap-2">
              <h4 className="flex-1 text-sm font-medium leading-tight line-clamp-2 group-hover:text-primary">
                {notebook.title}
              </h4>
              <div className="flex flex-col items-end gap-1">
                <span
                  className={`text-xs font-semibold ${getSimilarityColor(notebook.similarity)}`}
                >
                  {Math.round(notebook.similarity * 100)}%
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {getSimilarityLabel(notebook.similarity)}
                </span>
              </div>
            </div>

            {/* 相似度进度条 */}
            <Progress
              value={notebook.similarity * 100}
              className="mb-2 h-1"
            />

            {/* 摘要 */}
            {notebook.snippet && (
              <p className="mb-2 text-xs text-muted-foreground line-clamp-2">
                {notebook.snippet}
              </p>
            )}

            {/* 标签 */}
            {notebook.tags && notebook.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {notebook.tags.slice(0, 3).map((tag, index) => (
                  <Badge
                    key={index}
                    variant="outline"
                    className="text-[10px] px-1.5 py-0"
                  >
                    {tag}
                  </Badge>
                ))}
                {notebook.tags.length > 3 && (
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0"
                  >
                    +{notebook.tags.length - 3}
                  </Badge>
                )}
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
