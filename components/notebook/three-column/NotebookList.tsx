'use client';

import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { Plus, ArrowUpDown, Search, X } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NotebookCard } from './NotebookCard';
import { NotebookFilters } from '../NotebookFilters';
import { useNotebooks } from '@/hooks/useNotebooks';
import {
  applyFilters,
  sortNotebooks,
  getAllTags,
  getAllDocumentTypes,
  type NotebookFilters as FilterType,
} from '@/lib/filters/notebook-filters';
import { usePerformanceMonitor } from '@/hooks/usePerformanceMonitor';

// 定义明确的 Project 类型
interface ProjectForFiltering {
  id: string;
  project_group_id?: string | null;
}

interface NotebookListProps {
  selectedNotebookId: string | null;
  selectedProjectOrGroupId?: string | null;
  projects?: ProjectForFiltering[];
  onSelectNotebook: (id: string) => void;
  onCreateNotebook: () => void;
}

export function NotebookList({
  selectedNotebookId,
  selectedProjectOrGroupId,
  projects = [],
  onSelectNotebook,
  onCreateNotebook,
}: NotebookListProps) {
  // Week 3 Day 5: 性能监控集成
  usePerformanceMonitor('NotebookList');

  // 使用 TanStack Query 替代 Zustand - 添加错误处理
  const {
    data: notebooks = [],
    isLoading: isListLoading,
    isError,
    error,
    refetch
  } = useNotebooks();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'title' | 'quality'>('updated');

  // 高级筛选状态
  const [advancedFilters, setAdvancedFilters] = useState<FilterType>({});

  // 虚拟化滚动容器引用
  const parentRef = useRef<HTMLDivElement>(null);

  // 获取所有可用的标签和文档类型
  const availableTags = useMemo(() => getAllTags(notebooks), [notebooks]);
  const availableTypes = useMemo(() => getAllDocumentTypes(notebooks), [notebooks]);

  // 使用统一的筛选逻辑 - 避免每次渲染都重新计算
  const filteredAndSortedNotebooks = useMemo(() => {
    // 合并基础搜索和高级筛选
    const filters: FilterType = {
      ...advancedFilters,
      search: searchQuery || advancedFilters.search,
      projectOrGroupId: selectedProjectOrGroupId,
      projects,
    };

    // 应用筛选和排序
    const filtered = applyFilters(notebooks, filters);
    return sortNotebooks(filtered, sortBy);
  }, [notebooks, selectedProjectOrGroupId, projects, searchQuery, sortBy, advancedFilters]);

  // 虚拟化配置
  const virtualizer = useVirtualizer({
    count: filteredAndSortedNotebooks.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 96, // 估算每个笔记卡片高度为 96px
    overscan: 5, // 预渲染上下各 5 项
    measureElement:
      typeof window !== 'undefined' && navigator.userAgent.indexOf('Firefox') === -1
        ? (element) => element?.getBoundingClientRect().height
        : undefined, // Firefox 不支持动态测量
  });

  // Week 3 Day 3 优化: 清理虚拟滚动副作用，防止内存泄漏
  useEffect(() => {
    const currentParent = parentRef.current;
    return () => {
      // 组件卸载时重置滚动位置，确保清理虚拟滚动实例
      if (virtualizer && currentParent) {
        virtualizer.scrollToOffset(0);
      }
    };
  }, [virtualizer]);

  // Week 3 Day 3 优化: 使用 useCallback 避免不必要的函数重新创建
  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
  }, []);

  const toggleSort = useCallback(() => {
    setSortBy(prev => {
      if (prev === 'updated') return 'created';
      if (prev === 'created') return 'title';
      if (prev === 'title') return 'quality';
      return 'updated';
    });
  }, []);

  const getSortLabel = useCallback(() => {
    switch (sortBy) {
      case 'title': return '标题';
      case 'created': return '创建';
      case 'quality': return '质量';
      case 'updated': return '更新';
    }
  }, [sortBy]);

  // ✅ 修复无限循环: 创建稳定的事件处理器
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  }, []);

  const handleRefetchClick = useCallback(() => {
    refetch();
  }, [refetch]);

  // ✅ 为虚拟化列表中的每个笔记创建稳定的点击回调
  const notebookClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    filteredAndSortedNotebooks.forEach(notebook => {
      handlers.set(notebook.id, () => onSelectNotebook(notebook.id));
    });
    return handlers;
  }, [filteredAndSortedNotebooks, onSelectNotebook]);

  return (
    <div className="h-full flex flex-col bg-background border-r border-border">
      {/* 头部 */}
      <div className="px-4 py-3 border-b border-border space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm text-gray-300">
            全部笔记 ({filteredAndSortedNotebooks.length}/{notebooks.length})
          </h2>
        </div>

        {/* 搜索框 */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="搜索笔记..."
            value={searchQuery}
            onChange={handleSearchChange}
            className="pl-9 pr-9 h-9 bg-secondary/50 border-border"
          />
          {searchQuery && (
            <button
              onClick={handleClearSearch}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* 操作按钮 */}
        <div className="flex items-center gap-2">
          <Button
            onClick={onCreateNotebook}
            size="sm"
            className="flex-1 bg-primary hover:bg-primary/90 text-white"
          >
            <Plus className="h-4 w-4 mr-1" />
            新建笔记
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={toggleSort}
            title={`按${getSortLabel()}排序`}
          >
            <ArrowUpDown className="h-4 w-4" />
          </Button>
          <NotebookFilters
            filters={advancedFilters}
            onFiltersChange={setAdvancedFilters}
            availableTags={availableTags}
            availableTypes={availableTypes}
          />
        </div>
      </div>

      {/* 笔记列表 - 使用虚拟化滚动 */}
      <div
        ref={parentRef}
        className="flex-1 overflow-y-auto p-3"
      >
        {isError ? (
          <div className="text-center py-8">
            <p className="text-sm mb-3 text-red-400">加载失败</p>
            <p className="text-xs text-muted-foreground mb-4">
              {error?.message || '请检查网络连接后重试'}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={handleRefetchClick}
              className="mx-auto"
            >
              重试
            </Button>
          </div>
        ) : isListLoading ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            <div className="flex items-center justify-center gap-2">
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              加载中...
            </div>
          </div>
        ) : filteredAndSortedNotebooks.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            {searchQuery ? (
              <>
                <p className="text-sm mb-2">未找到匹配的笔记</p>
                <p className="text-xs">试试其他关键词</p>
              </>
            ) : (
              <>
                <p className="text-sm mb-2">暂无笔记</p>
                <p className="text-xs">点击"新建笔记"开始创建</p>
              </>
            )}
          </div>
        ) : (
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualizer.getVirtualItems().map((virtualItem) => {
              const notebook = filteredAndSortedNotebooks[virtualItem.index];

              // 🟢 边界检查：防止筛选/搜索导致的数组访问越界
              if (!notebook || !notebook.id) {
                console.warn(`[NotebookList] 虚拟滚动索引越界或数据无效: ${virtualItem.index} >= ${filteredAndSortedNotebooks.length}`);
                return null;
              }

              // 🟢 额外验证：确保 notebook 是有效对象
              if (typeof notebook !== 'object') {
                console.error(`[NotebookList] 数据类型错误: 索引 ${virtualItem.index} 不是对象`, notebook);
                return null;
              }

              return (
                <div
                  key={virtualItem.key}
                  data-index={virtualItem.index}
                  ref={virtualizer.measureElement}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${virtualItem.start}px)`,
                  }}
                  className="pb-2"
                >
                  <NotebookCard
                    id={notebook.id}
                    title={notebook.title || '未命名笔记'}
                    type={notebook.type || 'project_overview'}
                    content={notebook.content || ''}
                    updatedAt={notebook.updated_at}
                    isFavorite={notebook.is_favorite || false}
                    isSelected={selectedNotebookId === notebook.id}
                    onClick={notebookClickHandlers.get(notebook.id)!}
                    aiSummary={notebook.ai_summary}
                    aiKeywords={notebook.ai_keywords}
                    aiQualityScore={notebook.ai_quality_score}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
