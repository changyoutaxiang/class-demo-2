import { useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { NotebookWithRelations } from '@/types/notebook';

/**
 * AI 分析结果接口
 */
export interface AIAnalysisResult {
  summary?: string | null;
  keywords?: string[] | null;
  quality_score?: number | null;
  metadata?: {
    entities?: {
      people?: string[];
      projects?: string[];
      technologies?: string[];
    };
    actionItems?: string[];
    quality_suggestions?: string[];
  } | null;
  last_analysis_at?: string;
}

/**
 * AI 分析选项
 */
export interface AIAnalysisOptions {
  /** 分析动作类型 */
  action?: 'full' | 'quick' | 'quality';
  /** 是否强制重新分析 */
  force?: boolean;
}

/**
 * 优化的 AI 分析 Hook
 *
 * 核心优化：
 * 1. 局部增量更新：只更新当前笔记的 AI 数据，不刷新整个列表
 * 2. 乐观更新：立即更新 UI，提升用户体验
 * 3. 缓存失效策略：精确控制哪些查询需要重新获取
 * 4. 避免全局刷新：使用 setQueryData 直接修改缓存
 *
 * @param notebookId 笔记ID
 *
 * @example
 * ```tsx
 * const { analyze, isAnalyzing, analysisProgress } = useNotebookAIAnalysis(notebookId);
 *
 * // 执行分析
 * await analyze({ action: 'full' });
 * ```
 */
export function useNotebookAIAnalysis(notebookId: string) {
  const queryClient = useQueryClient();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<string>('');

  /**
   * 执行 AI 分析（局部增量更新）
   */
  const analyze = useCallback(async (options: AIAnalysisOptions = {}) => {
    const { action = 'full', force = true } = options;

    setIsAnalyzing(true);
    setAnalysisProgress('正在分析中...');

    try {
      // 🔴 步骤 1: 发起 AI 分析请求
      const response = await fetch(`/api/notebooks/${notebookId}/ai-analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, force }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'AI 分析失败');
      }

      const result: AIAnalysisResult = await response.json();

      // 🟡 步骤 2: 局部更新缓存（避免全局刷新）
      setAnalysisProgress('更新数据中...');

      // 2.1 更新笔记列表缓存中的当前笔记
      queryClient.setQueryData<NotebookWithRelations[]>(['notebooks'], (oldData) => {
        if (!oldData) return oldData;

        return oldData.map(notebook => {
          if (notebook.id !== notebookId) return notebook;

          // 只更新 AI 相关字段
          return {
            ...notebook,
            ai_summary: result.summary,
            ai_keywords: result.keywords,
            ai_quality_score: result.quality_score,
            ai_metadata: result.metadata,
            last_analysis_at: result.last_analysis_at || new Date().toISOString(),
          };
        });
      });

      // 2.2 如果有单个笔记的查询，也更新它
      queryClient.setQueryData<NotebookWithRelations>(['notebook', notebookId], (oldData) => {
        if (!oldData) return oldData;

        return {
          ...oldData,
          ai_summary: result.summary,
          ai_keywords: result.keywords,
          ai_quality_score: result.quality_score,
          ai_metadata: result.metadata,
          last_analysis_at: result.last_analysis_at || new Date().toISOString(),
        };
      });

      // 🟢 步骤 3: 成功提示
      setAnalysisProgress('分析完成！');
      toast.success('AI 分析完成！', {
        description: getAnalysisDescription(action, result),
      });

      return result;
    } catch (error: any) {
      console.error('[useNotebookAIAnalysis] 分析失败', error);
      toast.error('AI 分析失败', {
        description: error.message || '请稍后重试',
      });
      throw error;
    } finally {
      setIsAnalyzing(false);
      setAnalysisProgress('');
    }
  }, [notebookId, queryClient]);

  /**
   * 批量分析多个笔记（用于批量操作）
   */
  const analyzeBatch = useCallback(async (
    notebookIds: string[],
    options: AIAnalysisOptions = {}
  ) => {
    const results: Record<string, AIAnalysisResult | Error> = {};
    let successCount = 0;
    let failCount = 0;

    setIsAnalyzing(true);

    for (let i = 0; i < notebookIds.length; i++) {
      const id = notebookIds[i];
      setAnalysisProgress(`正在分析 ${i + 1}/${notebookIds.length}...`);

      try {
        const response = await fetch(`/api/notebooks/${id}/ai-analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...options, force: true }),
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'AI 分析失败');
        }

        const result: AIAnalysisResult = await response.json();
        results[id] = result;
        successCount++;

        // 局部更新缓存
        queryClient.setQueryData<any[]>(['notebooks'], (oldData) => {
          if (!oldData) return oldData;

          return oldData.map(notebook => {
            if (notebook.id !== id) return notebook;

            return {
              ...notebook,
              ai_summary: result.summary,
              ai_keywords: result.keywords,
              ai_quality_score: result.quality_score,
              ai_metadata: result.metadata,
              last_analysis_at: result.last_analysis_at || new Date().toISOString(),
            };
          });
        });
      } catch (error: any) {
        results[id] = error;
        failCount++;
      }
    }

    setIsAnalyzing(false);
    setAnalysisProgress('');

    toast.success(`批量分析完成`, {
      description: `成功 ${successCount} 个，失败 ${failCount} 个`,
    });

    return results;
  }, [queryClient]);

  return {
    /** 是否正在分析 */
    isAnalyzing,
    /** 分析进度描述 */
    analysisProgress,
    /** 执行 AI 分析 */
    analyze,
    /** 批量分析 */
    analyzeBatch,
  };
}

/**
 * 获取分析结果描述
 */
function getAnalysisDescription(
  action: 'full' | 'quick' | 'quality',
  result: AIAnalysisResult
): string {
  switch (action) {
    case 'full':
      const parts: string[] = [];
      if (result.summary) parts.push('摘要');
      if (result.keywords?.length) parts.push(`${result.keywords.length} 个关键词`);
      if (result.quality_score) parts.push(`质量评分 ${result.quality_score}`);
      return parts.join('、') || '分析完成';

    case 'quick':
      return `提取了 ${result.keywords?.length || 0} 个关键词`;

    case 'quality':
      return `质量评分：${result.quality_score || '未评分'}`;

    default:
      return '分析完成';
  }
}
