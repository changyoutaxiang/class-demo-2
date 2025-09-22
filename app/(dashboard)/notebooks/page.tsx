'use client';

// 强制动态渲染，解决 useSearchParams Suspense 问题
export const dynamic = 'force-dynamic';

import { useSearchParams, useRouter } from 'next/navigation';
import { NotebookHierarchyView } from '@/components/notebook/NotebookHierarchyView';
import { NotebookFavoriteView } from '@/components/notebook/NotebookFavoriteView';
import { Button } from '@/components/ui/button';
import { Plus, FileText, Layout, Heart, FolderTree } from 'lucide-react';
import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { CreateNotebookDialog } from '@/components/notebook/CreateNotebookDialog';
import { SearchAndFilter } from '@/components/notebook/SearchAndFilter';
import { TemplateSelector } from '@/components/notebook/template-selector';
import { useNotebookStore } from '@/store/notebookStore';
import { NotebookFilters } from '@/types/notebook';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// 使用useSearchParams的内部组件
function NotebooksContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('project_id') || undefined;
  const taskId = searchParams.get('task_id') || undefined;
  const projectTitle = searchParams.get('project_title') || undefined;
  const taskTitle = searchParams.get('task_title') || undefined;
  const router = useRouter();

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [templateSelectorOpen, setTemplateSelectorOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'hierarchy' | 'favorite'>('hierarchy');
  const { notebooks, fetchNotebooks, isLoading } = useNotebookStore();
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>();
  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>();
  const [selectedTaskId, setSelectedTaskId] = useState<string | undefined>();
  const [filters, setFilters] = useState<NotebookFilters>({
    project_id: projectId,
    task_id: taskId,
  });

  // 使用 ref 存储最新的 filters 值，避免依赖循环
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  // 自动创建记事本的逻辑
  useEffect(() => {
    const checkAndCreateNotebook = async () => {
      // 如果是从项目或任务入口进入
      if (projectId || taskId) {
        await fetchNotebooks({ project_id: projectId, task_id: taskId });

        // 等待数据加载完成后检查
        setTimeout(async () => {
          const currentNotebooks = useNotebookStore.getState().notebooks;

          // 如果没有记事本，自动创建一个
          if (currentNotebooks.length === 0 && !isLoading) {
            const currentDate = new Date().toLocaleDateString('zh-CN');
            const defaultTitle = taskTitle
              ? `${taskTitle} - 记录`
              : projectTitle
              ? `${projectTitle} - 记录`
              : `记事本 - ${currentDate}`;

            const defaultType = taskId ? 'task_detail' : 'project_overview';

            try {
              const response = await fetch('/api/notebooks', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  title: defaultTitle,
                  type: defaultType,
                  project_id: projectId,
                  task_id: taskId,
                  content: '',
                }),
              });

              if (response.ok) {
                const newNotebook = await response.json();
                // 直接跳转到编辑页
                router.push(`/notebooks/${newNotebook.id}`);
              }
            } catch (error) {
              console.error('自动创建记事本失败:', error);
            }
          }
        }, 500);
      } else {
        // 如果没有指定项目或任务，只获取所有记事本
        fetchNotebooks({});
      }
    };

    checkAndCreateNotebook();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // 空依赖数组，只在挂载时运行一次

  const handleFiltersChange = useCallback((newFilters: NotebookFilters) => {
    setFilters(newFilters);
    fetchNotebooks(newFilters);
  }, [fetchNotebooks]);

  const handleSearch = useCallback((query: string) => {
    const updatedFilters = { ...filtersRef.current, search: query || undefined };
    setFilters(updatedFilters);
    // 使用智能搜索
    if (query.trim()) {
      useNotebookStore.getState().searchNotebooks(query, updatedFilters);
    } else {
      fetchNotebooks(updatedFilters);
    }
  }, [fetchNotebooks]); // 移除 filters 依赖

  const handleTemplateSelect = useCallback(() => {
    setTemplateSelectorOpen(false);
    // 刷新列表
    fetchNotebooks(filtersRef.current);
  }, [fetchNotebooks]); // 移除 filters 依赖

  return (
    <div className="container mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <FileText className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-3xl font-bold">记事本</h1>
            <p className="text-muted-foreground">
              {projectId && '项目记事本'}
              {taskId && '任务记事本'}
              {!projectId && !taskId && '所有记事本'}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            新建记事本
          </Button>
          <Button onClick={() => setTemplateSelectorOpen(true)} variant="outline">
            <Layout className="h-4 w-4 mr-2" />
            从模板创建
          </Button>
        </div>
      </div>

      <SearchAndFilter
        filters={filters}
        onFiltersChange={handleFiltersChange}
        onSearch={handleSearch}
        projectId={projectId}
        taskId={taskId}
      />

      <div className="mt-6">
        <div className="flex justify-end mb-4">
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-secondary/20 dark:bg-secondary/10 rounded-lg border border-border/50">
            <Button
              variant={viewMode === 'hierarchy' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('hierarchy')}
              className={`
                gap-1.5 h-8 px-3 rounded-md transition-all font-medium
                ${viewMode === 'hierarchy'
                  ? 'bg-background text-foreground shadow-sm border border-border/50'
                  : 'hover:bg-secondary/50 text-muted-foreground hover:text-foreground'
                }
              `}
            >
              <FolderTree className="h-3.5 w-3.5" />
              <span className="text-xs">层级视图</span>
            </Button>
            <Button
              variant={viewMode === 'favorite' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('favorite')}
              className={`
                gap-1.5 h-8 px-3 rounded-md transition-all font-medium
                ${viewMode === 'favorite'
                  ? 'bg-background text-foreground shadow-sm border border-border/50'
                  : 'hover:bg-secondary/50 text-muted-foreground hover:text-foreground'
                }
              `}
            >
              <Heart className="h-3.5 w-3.5" />
              <span className="text-xs">收藏视图</span>
            </Button>
          </div>
        </div>
        {viewMode === 'hierarchy' ? (
          <NotebookHierarchyView
            notebooks={notebooks}
            onCreateNotebook={(categoryId, projectId, taskId) => {
              setSelectedCategory(categoryId);
              setSelectedProjectId(projectId);
              setSelectedTaskId(taskId);
              setCreateDialogOpen(true);
            }}
          />
        ) : (
          <NotebookFavoriteView notebooks={notebooks} />
        )}
      </div>

      <CreateNotebookDialog
        open={createDialogOpen}
        onOpenChange={(open) => {
          setCreateDialogOpen(open);
          if (!open) {
            // 关闭时清理选中状态
            setSelectedCategory(undefined);
            setSelectedProjectId(undefined);
            setSelectedTaskId(undefined);
          }
        }}
        projectId={selectedProjectId || projectId}
        taskId={selectedTaskId || taskId}
        categoryId={selectedCategory}
      />

      <TemplateSelector
        open={templateSelectorOpen}
        onClose={() => setTemplateSelectorOpen(false)}
        onSelect={handleTemplateSelect}
        projectId={projectId}
        taskId={taskId}
      />
    </div>
  );
}

// 主页面组件，使用Suspense包装
export default function NotebooksPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-screen">
      <div className="text-muted-foreground flex items-center gap-2">
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        加载中...
      </div>
    </div>}>
      <NotebooksContent />
    </Suspense>
  );
}