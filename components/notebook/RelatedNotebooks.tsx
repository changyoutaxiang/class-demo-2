'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, FileText, ExternalLink, ThumbsUp, BookOpen, X } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { NotebookType } from '@/types/notebook';
import { toast } from 'sonner';

interface RelatedNotebook {
  id: string;
  title: string;
  type: NotebookType;
  snippet: string;
  similarity_score: number;
  created_at: string;
  updated_at: string;
}

interface RelatedNotebooksProps {
  notebookId: string;
  limit?: number;
  similarityThreshold?: number;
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

export function RelatedNotebooks({
  notebookId,
  limit = 5,
  similarityThreshold = 0.7,
  className,
}: RelatedNotebooksProps) {
  const [relatedNotebooks, setRelatedNotebooks] = useState<RelatedNotebook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedbackStates, setFeedbackStates] = useState<Record<string, string | null>>({});

  useEffect(() => {
    async function fetchRelatedNotebooks() {
      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          limit: limit.toString(),
          threshold: similarityThreshold.toString(),
          excludeArchived: 'true',
        });

        const response = await fetch(
          `/api/ai/recommendations/notebooks/${notebookId}?${params}`
        );

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || '获取相关笔记失败');
        }

        const data = await response.json();
        setRelatedNotebooks(data.relatedNotebooks || []);
      } catch (err) {
        console.error('Failed to fetch related notebooks:', err);
        setError(err instanceof Error ? err.message : '获取相关笔记失败');
      } finally {
        setIsLoading(false);
      }
    }

    if (notebookId) {
      fetchRelatedNotebooks();
    }
  }, [notebookId, limit, similarityThreshold]);

  // 处理反馈
  const handleFeedback = async (
    recommendedId: string,
    feedbackType: 'accepted' | 'referenced' | 'rejected',
    similarityScore: number
  ) => {
    try {
      const response = await fetch('/api/recommendations/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recommendation_type: 'notebook',
          source_entity_type: 'notebook',
          source_entity_id: notebookId,
          recommended_entity_id: recommendedId,
          similarity_score: similarityScore,
          feedback_type: feedbackType,
          feedback_context: {
            position: relatedNotebooks.findIndex((n) => n.id === recommendedId) + 1,
            page: 'notebook_detail',
            action: 'feedback_button',
          },
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '反馈提交失败');
      }

      const data = await response.json();

      // 更新反馈状态
      setFeedbackStates((prev) => ({
        ...prev,
        [recommendedId]: feedbackType,
      }));

      // 显示反馈消息
      const messages = {
        accepted: '已标记为采纳 👍',
        referenced: '已标记为参考 📖',
        rejected: '已标记为无关 ❌',
      };
      toast.success(messages[feedbackType]);
    } catch (err) {
      console.error('Failed to submit feedback:', err);
      toast.error(err instanceof Error ? err.message : '反馈提交失败');
    }
  };

  // ✅ 修复无限循环: 为每个笔记的反馈按钮创建稳定的点击处理器 Map
  // ⚠️ CRITICAL: 必须在所有条件返回之前调用 useMemo (React Hooks 规则)
  const feedbackHandlers = useMemo(() => {
    const handlers = new Map<string, Map<'accepted' | 'referenced' | 'rejected', (e: React.MouseEvent) => void>>();

    relatedNotebooks.forEach((notebook) => {
      const notebookHandlers = new Map<'accepted' | 'referenced' | 'rejected', (e: React.MouseEvent) => void>();

      notebookHandlers.set('accepted', (e: React.MouseEvent) => {
        e.preventDefault();
        handleFeedback(notebook.id, 'accepted', notebook.similarity_score);
      });

      notebookHandlers.set('referenced', (e: React.MouseEvent) => {
        e.preventDefault();
        handleFeedback(notebook.id, 'referenced', notebook.similarity_score);
      });

      notebookHandlers.set('rejected', (e: React.MouseEvent) => {
        e.preventDefault();
        handleFeedback(notebook.id, 'rejected', notebook.similarity_score);
      });

      handlers.set(notebook.id, notebookHandlers);
    });

    return handlers;
  }, [relatedNotebooks, handleFeedback]);

  if (isLoading) {
    return (
      <Card className={cn('w-full', className)}>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <FileText className="h-5 w-5" />
            相关笔记
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className={cn('w-full', className)}>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <FileText className="h-5 w-5" />
            相关笔记
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground text-center py-4">
            {error}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (relatedNotebooks.length === 0) {
    return (
      <Card className={cn('w-full', className)}>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <FileText className="h-5 w-5" />
            相关笔记
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground text-center py-4">
            暂无相关笔记
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('w-full', className)}>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <FileText className="h-5 w-5" />
          相关笔记
          <span className="text-sm font-normal text-muted-foreground ml-auto">
            基于AI相似度推荐
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {relatedNotebooks.map((notebook) => {
            const currentFeedback = feedbackStates[notebook.id];
            return (
              <div
                key={notebook.id}
                className="p-3 rounded-lg border hover:border-primary hover:bg-accent/50 transition-all"
              >
                <Link
                  href={`/notebooks/${notebook.id}`}
                  className="block group"
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-medium text-sm group-hover:text-primary transition-colors line-clamp-1">
                      {notebook.title}
                    </h3>
                    <ExternalLink className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                  </div>

                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                      {typeLabels[notebook.type] || notebook.type}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      相似度: {(notebook.similarity_score * 100).toFixed(0)}%
                    </span>
                  </div>

                  {notebook.snippet && (
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {notebook.snippet}
                    </p>
                  )}
                </Link>

                {/* 反馈按钮 */}
                <div className="flex items-center gap-1 mt-3 pt-3 border-t">
                  <span className="text-xs text-muted-foreground mr-2">
                    这个推荐对你有帮助吗？
                  </span>
                  <Button
                    variant={currentFeedback === 'accepted' ? 'default' : 'ghost'}
                    size="sm"
                    className={cn(
                      'h-7 px-2 text-xs',
                      currentFeedback === 'accepted' && 'bg-green-600 hover:bg-green-700'
                    )}
                    onClick={feedbackHandlers.get(notebook.id)?.get('accepted')}
                    disabled={!!currentFeedback}
                  >
                    <ThumbsUp className="h-3 w-3 mr-1" />
                    采纳
                  </Button>
                  <Button
                    variant={currentFeedback === 'referenced' ? 'default' : 'ghost'}
                    size="sm"
                    className={cn(
                      'h-7 px-2 text-xs',
                      currentFeedback === 'referenced' && 'bg-blue-600 hover:bg-blue-700'
                    )}
                    onClick={feedbackHandlers.get(notebook.id)?.get('referenced')}
                    disabled={!!currentFeedback}
                  >
                    <BookOpen className="h-3 w-3 mr-1" />
                    参考
                  </Button>
                  <Button
                    variant={currentFeedback === 'rejected' ? 'default' : 'ghost'}
                    size="sm"
                    className={cn(
                      'h-7 px-2 text-xs',
                      currentFeedback === 'rejected' && 'bg-red-600 hover:bg-red-700'
                    )}
                    onClick={feedbackHandlers.get(notebook.id)?.get('rejected')}
                    disabled={!!currentFeedback}
                  >
                    <X className="h-3 w-3 mr-1" />
                    无关
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
