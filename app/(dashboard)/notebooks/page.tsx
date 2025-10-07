'use client';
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
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  DropdownMenu,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  DropdownMenuContent,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  DropdownMenuItem,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// 内部组件
interface NotebooksContentProps {
  projectId?: string;
  taskId?: string;
  projectTitle?: string;
  taskTitle?: string;
}

function NotebooksContent({ projectId, taskId, projectTitle, taskTitle }: NotebooksContentProps) {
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
                const responseData = await response.json();
                // 处理包装的API响应格式
                const newNotebook = responseData.data || responseData;
                console.log('自动创建记事本响应:', responseData);
                console.log('提取的记事本:', newNotebook);

                if (newNotebook.id) {
                  // 直接跳转到编辑页
                  router.push(`/notebooks/${newNotebook.id}`);
                } else {
                  console.error('创建的记事本没有ID:', newNotebook);
                }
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

  // ✅ 使用useCallback包装创建记事本回调,避免NotebookHierarchyView的memo失效
  const handleCreateNotebook = useCallback((categoryId?: string, projectId?: string, taskId?: string) => {
    setSelectedCategory(categoryId);
    setSelectedProjectId(projectId);
    setSelectedTaskId(taskId);
    setCreateDialogOpen(true);
  }, []); // 空依赖数组,因为都是setState函数

  // 调试信息组件
  const DebugInfo = () => {
    if (process.env.NODE_ENV !== 'development') return null;

    return (
      <div className="bg-yellow-900/20 border border-yellow-600/50 rounded-lg p-4 mb-4">
        <h3 className="text-yellow-400 font-semibold mb-2">🔍 调试信息</h3>
        <div className="text-xs text-gray-400 space-y-1">
          <p>记事本总数: {notebooks.length}</p>
          <p>正在加载: {isLoading ? '是' : '否'}</p>
          <p>当前过滤器: {JSON.stringify(filters)}</p>
          <p className="text-red-400">请检查浏览器控制台的网络请求和console.log输出</p>
          {notebooks.length > 0 ? (
            <details className="mt-2">
              <summary className="cursor-pointer text-yellow-400">查看记事本详情</summary>
              <pre className="mt-2 text-[10px] overflow-auto max-h-40">
                {JSON.stringify(notebooks.map(n => ({
                  id: n.id,
                  title: n.title,
                  category: n.category,
                  project_id: n.project_id,
                  task_id: n.task_id
                })), null, 2)}
              </pre>
            </details>
          ) : (
            <div className="mt-2 p-2 bg-red-900/20 border border-red-600/50 rounded">
              <p className="text-red-400">⚠️ notebooks 数组为空！</p>
              <p className="text-red-300 text-[10px] mt-1">
                可能原因：
                <br />1. API 返回的数据格式不正确
                <br />2. Store 中的数据处理有问题
                <br />3. 数据被过滤掉了
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="container mx-auto p-6">
      <DebugInfo />
      {/* 页面标题和操作栏 - 响应式优化 */}
      <div className="space-y-4 mb-6">
        {/* 标题区域 */}
        <div className="flex justify-between items-start gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <FileText className="h-6 w-6 md:h-8 md:w-8 text-primary hidden sm:block shrink-0" />
            <div className="min-w-0">
              <h1 className="text-2xl md:text-3xl font-bold truncate">记事本</h1>
              <p className="text-sm md:text-base text-muted-foreground hidden sm:block">
                {projectId && '项目记事本'}
                {taskId && '任务记事本'}
                {!projectId && !taskId && '所有记事本'}
              </p>
            </div>
          </div>
          {/* 移动端：只显示新建按钮 */}
          <div className="flex gap-2 sm:hidden shrink-0">
            <Button onClick={() => setCreateDialogOpen(true)} size="sm" className="h-9">
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* 操作按钮区域 - 桌面端显示 */}
        <div className="hidden sm:flex gap-2">
          <Button onClick={() => setCreateDialogOpen(true)} size="sm">
            <Plus className="h-4 w-4 mr-2" />
            新建记事本
          </Button>
          <Button onClick={() => setTemplateSelectorOpen(true)} variant="outline" size="sm">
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
            onCreateNotebook={handleCreateNotebook}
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

// 使用useSearchParams的包装组件
function NotebooksPageWrapper() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('project_id') || undefined;
  const taskId = searchParams.get('task_id') || undefined;
  const projectTitle = searchParams.get('project_title') || undefined;
  const taskTitle = searchParams.get('task_title') || undefined;

  return <NotebooksContent projectId={projectId} taskId={taskId} projectTitle={projectTitle} taskTitle={taskTitle} />;
}

// 主页面组件
export default function NotebooksPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-screen">
      <div className="text-muted-foreground flex items-center gap-2">
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        加载中...
      </div>
    </div>}>
      <NotebooksPageWrapper />
    </Suspense>
  );
}