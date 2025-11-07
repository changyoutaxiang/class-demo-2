'use client';

import { useState, useEffect, Suspense, useRef, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { ProjectTree, type NotebookDropTarget } from '@/components/notebook/three-column/ProjectTree';
import { ErrorBoundary } from '@/components/ErrorBoundary';

// ✅ P1优化: AIAssistant 改为动态导入，减少首包体积
const AIAssistant = dynamic(
  () => import('@/components/notebook/AIAssistant').then(mod => ({ default: mod.AIAssistant })),
  {
    loading: () => (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    ),
    ssr: false
  }
);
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
// 🔴 完全移除拖拽功能，改用菜单方案
// import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors, type DragEndEvent, type DragStartEvent, type DragCancelEvent } from '@dnd-kit/core';
import type { NotebookWithRelations } from '@/types/notebook';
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
  const { projects, isLoading: isLoadingProjects, fetchAll: fetchProjectsAndGroups } = useProjectStore();

  // 启用键盘快捷键
  useNotebookKeyboardShortcuts();

  // 状态管理
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    projectId || null
  );
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  // 🔴 移除拖拽相关状态
  // const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null);
  // const sensors = useSensors(...);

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

  // 🔧 修复P0问题：优先使用完整的currentNotebook（包含content）
  // 列表中的notebooks没有content字段，只用于显示基本信息
  const notebook = currentNotebook || notebooks.find(nb => nb.id === selectedNotebookId);

  // 🔴 完全移除拖拽相关代码（activeNotebook, handleDragStart, handleDragEnd等）
  // 改用菜单方案：在NotebookCard上添加"移动到项目"按钮

  return (
    <div className="h-[calc(100vh-4rem)] flex relative">
      {/* 🔴 移除DndContext包装，改用菜单方案 */}
      <div className="flex-1 flex min-h-0">
        <ProjectTreeSidebar state={sidebarState.projectTree}>
          <ProjectTree
            selectedId={selectedProjectId}
            onSelect={handleProjectSelect}
            isCollapsed={sidebarState.projectTree === 'collapsed'}
            enableDroppable={false}
            notebooks={notebooks}
          />
        </ProjectTreeSidebar>

        {viewMode === 'browse' ? (
          <div className="flex-1 min-w-0">
            <GalleryView
              selectedProjectOrGroupId={selectedProjectId}
              projects={projects}
              isLoadingProjects={isLoadingProjects}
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
      {/* 🔴 移除DragOverlay */}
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
// 🔴 移除NotebookDragOverlay函数，已不需要
