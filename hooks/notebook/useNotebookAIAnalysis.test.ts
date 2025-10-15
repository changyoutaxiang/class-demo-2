/**
 * useNotebookAIAnalysis Hook 单元测试
 *
 * 测试 AI 分析流程优化的核心功能：
 * 1. 局部增量更新（避免全局刷新）
 * 2. TanStack Query 缓存管理
 * 3. 乐观更新和错误处理
 * 4. 分析进度反馈
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useNotebookAIAnalysis } from './useNotebookAIAnalysis';
import type { NotebookWithRelations } from '@/types/notebook';
import React from 'react';

// Mock fetch
global.fetch = vi.fn();

// Mock toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// 创建测试用的 QueryClient
function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

// 创建 wrapper 组件
function createWrapper(queryClient: QueryClient) {
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
  Wrapper.displayName = 'TestWrapper';
  return Wrapper;
}

// Mock 笔记数据
const mockNotebook: NotebookWithRelations = {
  id: 'notebook-1',
  title: '测试笔记',
  content: '测试内容',
  content_type: 'markdown',
  tags: null,
  is_favorite: false,
  is_archived: false,
  project_id: null,
  category: null,
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-01T00:00:00Z',
  ai_summary: null,
  ai_keywords: null,
  ai_quality_score: null,
  ai_metadata: null,
  last_ai_analysis_at: null,
};

// Mock AI 分析结果
const mockAnalysisResult = {
  summary: 'AI 生成的摘要',
  keywords: ['关键词1', '关键词2'],
  quality_score: 85,
  metadata: {
    entities: {
      people: ['张三'],
      projects: ['项目A'],
      technologies: ['React'],
    },
    actionItems: ['完成任务1'],
    quality_suggestions: ['建议1'],
  },
  last_analysis_at: '2025-01-02T00:00:00Z',
};

describe('useNotebookAIAnalysis', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    vi.clearAllMocks();
    // 重新 mock fetch
    global.fetch = vi.fn();
  });

  afterEach(() => {
    queryClient.clear();
  });

  describe('基础功能', () => {
    it('应该初始化为非分析状态', () => {
      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      expect(result.current.isAnalyzing).toBe(false);
      expect(result.current.analysisProgress).toBe('');
    });

    it('应该在分析完成后重置状态', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockAnalysisResult,
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      // 执行分析
      await result.current.analyze({ action: 'full', force: true });

      // 分析完成后，状态应该重置
      expect(result.current.isAnalyzing).toBe(false);
      expect(result.current.analysisProgress).toBe('');
    });
  });

  describe('API 调用', () => {
    it('应该使用正确的参数调用 AI 分析 API', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockAnalysisResult,
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      await result.current.analyze({ action: 'quick', force: false });

      expect(global.fetch).toHaveBeenCalledWith(
        '/api/notebooks/notebook-1/ai-analyze',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'quick', force: false }),
        }
      );
    });

    it('应该使用默认参数（action=full, force=true）', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockAnalysisResult,
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      await result.current.analyze();

      expect(global.fetch).toHaveBeenCalledWith(
        '/api/notebooks/notebook-1/ai-analyze',
        expect.objectContaining({
          body: JSON.stringify({ action: 'full', force: true }),
        })
      );
    });
  });

  describe('缓存更新（核心功能）', () => {
    it('应该更新笔记列表缓存中的当前笔记', async () => {
      // 设置初始缓存
      const initialNotebooks: NotebookWithRelations[] = [
        { ...mockNotebook, id: 'notebook-1' },
        { ...mockNotebook, id: 'notebook-2' },
      ];
      queryClient.setQueryData(['notebooks'], initialNotebooks);

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockAnalysisResult,
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      await result.current.analyze();

      // 等待缓存更新
      await waitFor(() => {
        const updatedNotebooks = queryClient.getQueryData<NotebookWithRelations[]>(['notebooks']);
        expect(updatedNotebooks).toBeDefined();

        const updatedNotebook = updatedNotebooks!.find(n => n.id === 'notebook-1');
        expect(updatedNotebook).toBeDefined();
        expect(updatedNotebook!.ai_summary).toBe('AI 生成的摘要');
        expect(updatedNotebook!.ai_keywords).toEqual(['关键词1', '关键词2']);
        expect(updatedNotebook!.ai_quality_score).toBe(85);
        expect(updatedNotebook!.ai_metadata).toEqual(mockAnalysisResult.metadata);

        // 其他笔记不应受影响
        const otherNotebook = updatedNotebooks!.find(n => n.id === 'notebook-2');
        expect(otherNotebook).toBeDefined();
        expect(otherNotebook!.id).toBe('notebook-2');
        expect(otherNotebook!.ai_summary).toBeNull();
      });
    });

    it('应该更新单个笔记缓存', async () => {
      // 设置初始缓存
      queryClient.setQueryData(['notebook', 'notebook-1'], mockNotebook);

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockAnalysisResult,
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      await result.current.analyze();

      // 等待缓存更新
      await waitFor(() => {
        const updatedNotebook = queryClient.getQueryData<NotebookWithRelations>(['notebook', 'notebook-1']);
        expect(updatedNotebook).toBeDefined();
        expect(updatedNotebook!.ai_summary).toBe('AI 生成的摘要');
        expect(updatedNotebook!.ai_keywords).toEqual(['关键词1', '关键词2']);
      });
    });

    it('应该处理缓存不存在的情况', async () => {
      // 不设置任何缓存
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockAnalysisResult,
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      // 应该不抛出错误
      await expect(result.current.analyze()).resolves.not.toThrow();
    });

    it('应该只更新目标笔记，不影响其他笔记', async () => {
      const initialNotebooks: NotebookWithRelations[] = [
        { ...mockNotebook, id: 'notebook-1', ai_summary: '旧摘要1' },
        { ...mockNotebook, id: 'notebook-2', ai_summary: '旧摘要2' },
        { ...mockNotebook, id: 'notebook-3', ai_summary: '旧摘要3' },
      ];
      queryClient.setQueryData(['notebooks'], initialNotebooks);

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockAnalysisResult,
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-2'), {
        wrapper: createWrapper(queryClient),
      });

      await result.current.analyze();

      await waitFor(() => {
        const updatedNotebooks = queryClient.getQueryData<NotebookWithRelations[]>(['notebooks']);
        expect(updatedNotebooks![0].ai_summary).toBe('旧摘要1'); // 未变
        expect(updatedNotebooks![1].ai_summary).toBe('AI 生成的摘要'); // 已更新
        expect(updatedNotebooks![2].ai_summary).toBe('旧摘要3'); // 未变
      });
    });
  });

  describe('错误处理', () => {
    it('应该处理 API 错误', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'AI 服务不可用' }),
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      await expect(result.current.analyze()).rejects.toThrow('AI 服务不可用');

      // 应该重置状态
      expect(result.current.isAnalyzing).toBe(false);
      expect(result.current.analysisProgress).toBe('');
    });

    it('应该处理网络错误', async () => {
      (global.fetch as any).mockRejectedValueOnce(new Error('Network error'));

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      await expect(result.current.analyze()).rejects.toThrow('Network error');

      expect(result.current.isAnalyzing).toBe(false);
    });

    it('错误时不应该更新缓存', async () => {
      const initialNotebooks: NotebookWithRelations[] = [
        { ...mockNotebook, id: 'notebook-1', ai_summary: '原始摘要' },
      ];
      queryClient.setQueryData(['notebooks'], initialNotebooks);

      (global.fetch as any).mockRejectedValueOnce(new Error('API Error'));

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      await expect(result.current.analyze()).rejects.toThrow();

      // 缓存应该保持不变
      const notebooks = queryClient.getQueryData<NotebookWithRelations[]>(['notebooks']);
      expect(notebooks![0].ai_summary).toBe('原始摘要');
    });
  });

  describe('Toast 通知', () => {
    it('成功时应该显示成功 Toast', async () => {
      const { toast } = await import('sonner');

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockAnalysisResult,
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      await result.current.analyze();

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith(
          'AI 分析完成！',
          expect.objectContaining({
            description: expect.any(String),
          })
        );
      });
    });

    it('失败时应该显示错误 Toast', async () => {
      const { toast } = await import('sonner');

      (global.fetch as any).mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: '分析失败' }),
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      await expect(result.current.analyze()).rejects.toThrow();

      expect(toast.error).toHaveBeenCalledWith(
        'AI 分析失败',
        expect.objectContaining({
          description: expect.any(String),
        })
      );
    });
  });

  describe('分析类型', () => {
    it('应该支持快速分析（action=quick）', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockAnalysisResult, summary: '快速摘要' }),
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      await result.current.analyze({ action: 'quick' });

      expect(global.fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({ action: 'quick', force: true }),
        })
      );
    });

    it('应该支持质量分析（action=quality）', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockAnalysisResult, quality_score: 90 }),
      });

      const { result } = renderHook(() => useNotebookAIAnalysis('notebook-1'), {
        wrapper: createWrapper(queryClient),
      });

      await result.current.analyze({ action: 'quality' });

      expect(global.fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({ action: 'quality', force: true }),
        })
      );
    });
  });
});
