'use client';

import { useState, useEffect, Suspense, useRef, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { ProjectTree, type NotebookDropTarget } from '@/components/notebook/three-column/ProjectTree';
import { AIAssistant } from '@/components/notebook/AIAssistant';
import { ErrorBoundary } from '@/components/ErrorBoundary';
// import { AIToggleButton } from '@/components/notebook/AIToggleButton'; // Unused

// ✅ 懒加载大型组件
const NotebookEditor = dynamic(
  () => import('@/components/notebook/three-column/NotebookEditor').then(mod => ({ default: mod.NotebookEditor })),
  {
    loading: () => (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    ),
    ssr: false
  }
);

const GalleryView = dynamic(
  () => import('@/components/notebook/GalleryView').then(mod => ({ default: mod.GalleryView })),
  {
    loading: () => (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    ),
    ssr: false
  }
);
import {
  ProjectTreeSidebar,
  AIAssistantSidebar,
} from '@/components/notebook/CollapsibleSidebar';
import { useNotebookStore } from '@/store/notebookStore';
import { useNotebooks, useNotebook, useNotebookMutations } from '@/hooks/useNotebooks';
import { useNotebookLayoutStore } from '@/lib/stores/notebookLayoutStore';
import { useProjectStore } from '@/lib/stores/projectStore';
import { useNotebookKeyboardShortcuts } from '@/hooks/useNotebookKeyboardShortcuts';
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors, type DragEndEvent, type DragStartEvent, type DragCancelEvent } from '@dnd-kit/core';
import type { NotebookWithRelations, UpdateNotebookInput } from '@/types/notebook';
import { toast } from 'sonner';
// import { cn } from '@/lib/utils'; // Unused

// 三栏布局内容组件
interface NotebooksContentProps {
  projectId?: string;
  taskId?: string;
  notebookId?: string;
}

/**
 * 笔记本主内容组件
 *
 * 🚀 数据流架构（性能优化）：
 * 1. NotebooksContent（顶层）：统一调用 useNotebooks() 获取数据
 * 2. ProjectTree（左侧栏）：接收 notebooks props，不再重复请求
 * 3. GalleryView（画廊视图）：接收 notebooks, isLoading, error 等 props
 * 4. NotebookEditor（编辑器）：通过 notebookId 使用独立的 useNotebook() hook
 *
 * 优化目标：避免子组件重复调用 useNotebooks()，减少网络请求和重复渲染
 */
function NotebooksContent({ projectId, taskId, notebookId }: NotebooksContentProps) {
  // 🚀 性能优化: 只在顶层调用 useNotebooks，避免子组件重复请求
  const { data: notebooks = [], isLoading: isLoadingNotebooks, isError: hasQueryError, error, refetch } = useNotebooks();
  const { data: currentNotebook } = useNotebook(notebookId || null);
  const { createMutation, updateMutation } = useNotebookMutations();

  // 🔍 性能监控: 跟踪组件渲染次数和数据加载状态
  const renderCount = useRef(0);
  useEffect(() => {
    renderCount.current += 1;
    if (process.env.NODE_ENV === 'development') {
      console.log(`[NotebooksContent] Render #${renderCount.current}`, {
        notebooksCount: notebooks.length,
        isLoading: isLoadingNotebooks,
        hasError: hasQueryError,
      });
    }
  }, [notebooks, isLoadingNotebooks, hasQueryError]);

  // 保留 Zustand 的 UI 状态
  const { setCurrentNotebook } = useNotebookStore();
  const { viewMode, sidebarState, setViewMode, toggleAIAssistant } = useNotebookLayoutStore();
  const { projects, fetchAll: fetchProjectsAndGroups } = useProjectStore();

  // 启用键盘快捷键
  useNotebookKeyboardShortcuts();

  // 状态管理
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    projectId || null
  );
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  // 工具函数：判断是否为真实项目 ID
  const isRealProjectId = (id: string | null): boolean => {
    return !!(id && 
      !['all', 'favorites', 'trash', 'independent', 'projects'].includes(id) &&
      !id.startsWith('group-'));
  };

  // 处理 URL 中的 notebookId 参数，自动打开对应笔记
  useEffect(() => {
    if (notebookId && notebookId !== selectedNotebookId) {
      console.log('[NotebooksPage] Opening notebook from URL:', notebookId);

      // 设置选中状态
      setSelectedNotebookId(notebookId);

      // 切换到专注视图
      if (viewMode === 'browse') {
        setViewMode('focus');
      }

      // TanStack Query 会自动加载笔记（useNotebook hook）
      // 加载成功后更新 Zustand 状态
      if (currentNotebook) {
        setCurrentNotebook(currentNotebook);
      }
    }
  }, [notebookId, selectedNotebookId, viewMode, currentNotebook, setViewMode, setCurrentNotebook]);

  // 🚀 性能优化: 延迟加载项目和项目组数据，避免并发请求竞争
  // 优先加载notebooks数据，项目数据延迟500ms加载
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProjectsAndGroups();
    }, 500);
    return () => clearTimeout(timer);
  }, [fetchProjectsAndGroups]);

  // TanStack Query 自动加载笔记（不需要手动 useEffect）

  // 处理项目选择：只更新状态，不调用 API（由前端过滤）
  // 🔧 修复: 添加可选的 type 参数，匹配 ProjectTree 的回调签名
  const handleProjectSelect = (id: string, _type?: string) => {
    setSelectedProjectId(id);
    setSelectedNotebookId(null); // 切换项目时清空选中的笔记

    // ✨ 优化：如果当前处于专注视图，点击项目组/项目时自动切回画廊视图
    if (viewMode === 'focus') {
      setViewMode('browse');
    }

    // 不再调用 fetchNotebooks，由 NotebookList 组件在前端过滤
  };

  // 处理笔记选择
  const handleNotebookSelect = (notebookId: string) => {
    setSelectedNotebookId(notebookId);
    // TanStack Query 会自动加载笔记（通过 useNotebook hook）
    // 从画廊视图点击笔记后，自动切换到专注视图
    if (viewMode === 'browse') {
      setViewMode('focus');
    }
  };

  // 处理创建笔记：使用 TanStack Query mutation
  const handleCreateNotebook = () => {
    try {
      // 🚀 极速优化：同步确定分类，避免异步等待
      let categoryId: string | undefined = undefined;
      if (isRealProjectId(selectedProjectId)) {
        const project = projects.find(p => p.id === selectedProjectId);
        categoryId = project?.project_group_id || undefined;
      }

      // 🚀 立即切换到专注视图（不等待 API）
      setViewMode('focus');

      // 使用 TanStack Query mutation 创建笔记（带乐观更新）
      createMutation.mutate(
        {
          category: categoryId,  // undefined 会被忽略，符合 Zod schema
          title: '未命名笔记',
          type: 'project_overview',
          project_id: isRealProjectId(selectedProjectId) ? selectedProjectId! : undefined,
          task_id: taskId,
        },
        {
          onSuccess: (notebook) => {
            // 创建成功后选中新笔记
            setSelectedNotebookId(notebook.id);
            setCurrentNotebook(notebook);
          },
          onError: (error) => {
            console.error('创建笔记失败:', error);
            // 失败时回退到画廊视图
            setViewMode('browse');
          }
        }
      );
    } catch (error) {
      console.error('创建笔记失败:', error);
    }
  };


  // 笔记删除后的回调
  const handleNotebookDeleted = () => {
    setSelectedNotebookId(null);
    // TanStack Query 会自动重新验证并更新列表
  };

  // 笔记归档后的回调（只清空选中）
  const handleNotebookArchived = () => {
    setSelectedNotebookId(null);
    // TanStack Query 的乐观更新已经处理了数据更新
  };

  // 获取当前笔记（从 TanStack Query 数据）
  const notebook = notebooks.find(nb => nb.id === selectedNotebookId) || currentNotebook;

  const activeNotebook = useMemo(() => {
    if (!activeNotebookId) return null;
    return notebooks.find(nb => nb.id === activeNotebookId) || null;
  }, [activeNotebookId, notebooks]);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    if (viewMode !== 'browse') return;
    setActiveNotebookId(event.active.id as string);
  }, [viewMode]);

  const handleDragCancel = useCallback((_event: DragCancelEvent) => {
    if (viewMode !== 'browse') return;
    setActiveNotebookId(null);
  }, [viewMode]);

  // setViewMode 来源于 Zustand store，引用稳定，忽略 lint 的重复依赖提示
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    if (viewMode !== 'browse') return;

    const { active, over } = event;
    setActiveNotebookId(null);

    if (!over) return;
    const dropTarget = over.data?.current as NotebookDropTarget | undefined;
    if (!dropTarget) return;

    const draggedNotebookId = active.id as string;
    const draggedNotebook = notebooks.find(nb => nb.id === draggedNotebookId);
    if (!draggedNotebook) return;

    const updates: UpdateNotebookInput = {};
    let hasChanges = false;

    switch (dropTarget.kind) {
      case 'project': {
        const nextCategory = dropTarget.projectGroupId ?? null;
        if (
          draggedNotebook.project_id !== dropTarget.projectId ||
          (draggedNotebook.category ?? null) !== nextCategory
        ) {
          updates.project_id = dropTarget.projectId;
          updates.category = nextCategory;
          hasChanges = true;
        }
        setSelectedProjectId(dropTarget.projectId);
        break;
      }
      case 'group': {
        if (draggedNotebook.project_id !== null || (draggedNotebook.category ?? null) !== dropTarget.groupId) {
          updates.project_id = null;
          updates.category = dropTarget.groupId;
          hasChanges = true;
        }
        setSelectedProjectId(`group-${dropTarget.groupId}`);
        break;
      }
      case 'independent': {
        if (draggedNotebook.project_id !== null || draggedNotebook.category) {
          updates.project_id = null;
          updates.category = null;
          hasChanges = true;
        }
        setSelectedProjectId('independent');
        break;
      }
      case 'trash': {
        if (!draggedNotebook.is_archived) {
          updates.is_archived = true;
          hasChanges = true;
        }
        setSelectedProjectId('trash');
        break;
      }
      default:
        return;
    }

    if (!hasChanges) return;

    updateMutation.mutate(
      {
        id: draggedNotebookId,
        data: updates,
      },
      {
        onSuccess: () => {
          toast.success('笔记已更新');
          if (dropTarget.kind === 'trash' && selectedNotebookId === draggedNotebookId) {
            setSelectedNotebookId(null);
          }
        },
        onError: () => {
          toast.error('移动笔记失败，请重试');
        },
      }
    );
  }, [
    notebooks,
    updateMutation,
    selectedNotebookId,
    viewMode,
    setSelectedProjectId,
    setSelectedNotebookId,
  ]);

  return (
    <div className="h-[calc(100vh-4rem)] flex relative">
      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="flex-1 flex min-h-0">
          <ProjectTreeSidebar state={sidebarState.projectTree}>
            <ProjectTree
              selectedId={selectedProjectId}
              onSelect={handleProjectSelect}
              isCollapsed={sidebarState.projectTree === 'collapsed'}
              enableDroppable={viewMode === 'browse'}
              notebooks={notebooks}
            />
          </ProjectTreeSidebar>

          {viewMode === 'browse' ? (
            <div className="flex-1 min-w-0">
              <GalleryView
                selectedProjectOrGroupId={selectedProjectId}
                projects={projects}
                onSelectNotebook={handleNotebookSelect}
                onCreateNotebook={handleCreateNotebook}
                notebooks={notebooks}
                isLoading={isLoadingNotebooks}
                isError={hasQueryError}
                error={error}
                refetch={refetch}
              />
            </div>
          ) : (
            <div className="flex-1 min-w-0">
              <NotebookEditor
                notebookId={selectedNotebookId}
                onNotebookDeleted={handleNotebookDeleted}
                onNotebookArchived={handleNotebookArchived}
                isFocusMode={false}
              />
            </div>
          )}

          <AIAssistantSidebar
            isVisible={sidebarState.aiAssistant === 'visible'}
            onClose={toggleAIAssistant}
          >
            {selectedNotebookId && notebook ? (
              <AIAssistant
                notebookId={selectedNotebookId}
                aiMetadata={notebook.ai_metadata}
                aiSummary={notebook.ai_summary}
                aiKeywords={notebook.ai_keywords}
                aiQualityScore={notebook.ai_quality_score}
                lastAnalysisAt={notebook.last_ai_analysis_at}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground px-4 text-center">
                <p className="text-sm">选择一个笔记后，点击右上角 &ldquo;AI 对话&rdquo; 按钮打开 AI 助手</p>
              </div>
            )}
          </AIAssistantSidebar>
        </div>

        {viewMode === 'browse' && (
          <DragOverlay>
            {activeNotebook ? <NotebookDragOverlay notebook={activeNotebook} /> : null}
          </DragOverlay>
        )}
      </DndContext>
    </div>
  );
}

// 使用useSearchParams的包装组件
function NotebooksPageWrapper() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('project_id') || undefined;
  const taskId = searchParams.get('task_id') || undefined;
  const notebookId = searchParams.get('notebookId') || undefined;

  return <NotebooksContent projectId={projectId} taskId={taskId} notebookId={notebookId} />;
}

// 主页面组件
export default function NotebooksPage() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<div className="flex items-center justify-center h-screen">
        <div className="text-muted-foreground flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          加载中...
        </div>
      </div>}>
        <NotebooksPageWrapper />
      </Suspense>
    </ErrorBoundary>
  );
}

function NotebookDragOverlay({ notebook }: { notebook: NotebookWithRelations }) {
  // 🚀 性能优化: content字段已默认不返回，使用ai_summary或空提示
  const preview = useMemo(() => {
    // 优先使用 AI 摘要
    if (notebook.ai_summary) {
      return notebook.ai_summary.length > 120
        ? `${notebook.ai_summary.slice(0, 120)}...`
        : notebook.ai_summary;
    }

    // 如果有 content，则处理 Markdown
    if (notebook.content) {
      const plain = notebook.content
        .replace(/#{1,6}\s/g, '')
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/`/g, '');
      if (!plain) return '暂无内容';
      return plain.length > 120 ? `${plain.slice(0, 120)}...` : plain;
    }

    return '暂无内容';
  }, [notebook.ai_summary, notebook.content]);

  return (
    <div className="w-72 rounded-xl border border-border bg-card p-4 shadow-2xl">
      <p className="text-xs text-muted-foreground mb-1">拖动到左侧的项目或项目组</p>
      <h3 className="font-semibold text-base line-clamp-2">
        {notebook.title || '未命名笔记'}
      </h3>
      <p className="mt-2 text-sm text-muted-foreground line-clamp-3">{preview}</p>
    </div>
  );
}
