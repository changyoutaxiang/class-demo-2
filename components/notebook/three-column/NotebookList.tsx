'use client';

import { Plus, Filter, ArrowUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NotebookCard } from './NotebookCard';
import { useNotebookStore } from '@/store/notebookStore';

interface NotebookListProps {
  selectedNotebookId: string | null;
  onSelectNotebook: (id: string) => void;
  onCreateNotebook: () => void;
}

export function NotebookList({
  selectedNotebookId,
  onSelectNotebook,
  onCreateNotebook,
}: NotebookListProps) {
  const { notebooks, isLoading } = useNotebookStore();

  return (
    <div className="h-full flex flex-col bg-background border-r border-border">
      {/* 头部 */}
      <div className="px-4 py-3 border-b border-border space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm text-gray-300">
            全部笔记 ({notebooks.length})
          </h2>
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
          <Button variant="outline" size="sm">
            <ArrowUpDown className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm">
            <Filter className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 笔记列表 */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            加载中...
          </div>
        ) : notebooks.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <p className="text-sm mb-2">暂无笔记</p>
            <p className="text-xs">点击"新建笔记"开始创建</p>
          </div>
        ) : (
          notebooks.map((notebook) => (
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
            />
          ))
        )}
      </div>
    </div>
  );
}
