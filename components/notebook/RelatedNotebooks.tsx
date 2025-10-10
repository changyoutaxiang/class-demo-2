'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, FileText, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { NotebookType } from '@/types/notebook';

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
          {relatedNotebooks.map((notebook) => (
            <Link
              key={notebook.id}
              href={`/notebooks/${notebook.id}`}
              className="block group"
            >
              <div className="p-3 rounded-lg border hover:border-primary hover:bg-accent/50 transition-all">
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
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
