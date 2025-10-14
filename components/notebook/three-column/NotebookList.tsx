'use client';

import { useState, useMemo } from 'react';
import { Plus, Filter, ArrowUpDown, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NotebookCard } from './NotebookCard';
import { useNotebooks } from '@/hooks/useNotebooks';

// 定义特殊筛选器常量
const SPECIAL_FILTERS = {
  TRASH: 'trash',
  FAVORITES: 'favorites',
  INDEPENDENT: 'independent',
  ALL: 'all',
  GROUP_PREFIX: 'group-'
} as const;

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
  // 使用 TanStack Query 替代 Zustand - 添加错误处理
  const {
    data: notebooks = [],
    isLoading: isListLoading,
    isError,
    error,
    refetch
  } = useNotebooks();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'title'>('updated');

  // 使用 useMemo 优化性能 - 避免每次渲染都重新计算
  const filteredAndSortedNotebooks = useMemo(() => {
    return notebooks
      .filter(notebook => {
        // 特殊处理：最近删除只显示归档的笔记
        if (selectedProjectOrGroupId === SPECIAL_FILTERS.TRASH) {
          return notebook.is_archived;
        }

        // 特殊处理：收藏显示收藏的且未归档的笔记
        if (selectedProjectOrGroupId === SPECIAL_FILTERS.FAVORITES) {
          return notebook.is_favorite && !notebook.is_archived;
        }

        // 其他情况过滤掉已归档的笔记
        if (notebook.is_archived) return false;

        // 根据选中的项目组或项目过滤
        if (selectedProjectOrGroupId) {
          if (selectedProjectOrGroupId.startsWith(SPECIAL_FILTERS.GROUP_PREFIX)) {
            // 项目组：过滤出属于该项目组的所有项目的笔记
            const groupId = selectedProjectOrGroupId.replace(SPECIAL_FILTERS.GROUP_PREFIX, '');
            const groupProjectIds = projects
              .filter(p => p.project_group_id === groupId)
              .map(p => p.id);
            // 命中规则：笔记属于该项目组下的某个项目
            const inGroupByProject = !!notebook.project_id && groupProjectIds.includes(notebook.project_id);
            if (!inGroupByProject) {
              return false;
            }
          } else if (selectedProjectOrGroupId === SPECIAL_FILTERS.INDEPENDENT) {
            // 独立记事：没有 project_id
            if (notebook.project_id) return false;
          } else if (selectedProjectOrGroupId !== SPECIAL_FILTERS.ALL) {
            // 具体项目
            if (notebook.project_id !== selectedProjectOrGroupId) return false;
          }
        }

        // 搜索过滤
        if (!searchQuery.trim()) return true;
        const query = searchQuery.toLowerCase();
        return (
          notebook.title.toLowerCase().includes(query) ||
          (notebook.content || '').toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'title':
            return a.title.localeCompare(b.title);
          case 'created':
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          case 'updated':
          default:
            return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
        }
      });
  }, [notebooks, selectedProjectOrGroupId, projects, searchQuery, sortBy]);

  const handleClearSearch = () => {
    setSearchQuery('');
  };

  const toggleSort = () => {
    setSortBy(prev => {
      if (prev === 'updated') return 'created';
      if (prev === 'created') return 'title';
      return 'updated';
    });
  };

  const getSortLabel = () => {
    switch (sortBy) {
      case 'title': return '标题';
      case 'created': return '创建';
      case 'updated': return '更新';
    }
  };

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
            onChange={(e) => setSearchQuery(e.target.value)}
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
          <Button variant="outline" size="sm">
            <Filter className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 笔记列表 */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {isError ? (
          <div className="text-center py-8">
            <p className="text-sm mb-3 text-red-400">加载失败</p>
            <p className="text-xs text-muted-foreground mb-4">
              {error?.message || '请检查网络连接后重试'}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => refetch()}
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
          filteredAndSortedNotebooks.map((notebook) => (
            <NotebookCard
              key={notebook.id}
              id={notebook.id}
              title={notebook.title}
              type={notebook.type || 'project_overview'}
              content={notebook.content || ''}
              updatedAt={notebook.updated_at}
              isFavorite={notebook.is_favorite}
              isSelected={selectedNotebookId === notebook.id}
              onClick={() => onSelectNotebook(notebook.id)}
              aiSummary={notebook.ai_summary}
              aiKeywords={notebook.ai_keywords}
              aiQualityScore={notebook.ai_quality_score}
            />
          ))
        )}
      </div>
    </div>
  );
}
