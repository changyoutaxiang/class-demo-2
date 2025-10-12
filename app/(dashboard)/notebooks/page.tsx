'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ProjectTree } from '@/components/notebook/three-column/ProjectTree';
import { NotebookEditor } from '@/components/notebook/three-column/NotebookEditor';
import { AIAssistant } from '@/components/notebook/AIAssistant';
import { AIToggleButton } from '@/components/notebook/AIToggleButton';
import { GalleryView } from '@/components/notebook/GalleryView';
import {
  ProjectTreeSidebar,
  AIAssistantSidebar,
} from '@/components/notebook/CollapsibleSidebar';
import { useNotebookStore } from '@/store/notebookStore';
import { useNotebookLayoutStore } from '@/lib/stores/notebookLayoutStore';
import { useNotebookKeyboardShortcuts } from '@/hooks/useNotebookKeyboardShortcuts';
import { cn } from '@/lib/utils';

// 三栏布局内容组件
interface NotebooksContentProps {
  projectId?: string;
  taskId?: string;
  notebookId?: string;
}

function NotebooksContent({ projectId, taskId, notebookId }: NotebooksContentProps) {
  const { fetchNotebooks, fetchNotebook, createNotebook } = useNotebookStore();
  const { viewMode, sidebarState, setViewMode, toggleAIAssistant } = useNotebookLayoutStore();

  // 启用键盘快捷键
  useNotebookKeyboardShortcuts();

  // 状态管理
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    projectId || null
  );
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [projects, setProjects] = useState<Array<{ id: string; name: string; project_group_id?: string }>>([]);

  // 工具函数：判断是否为真实项目 ID
  const isRealProjectId = (id: string | null): boolean => {
    return !!(id && 
      !['all', 'favorites', 'trash', 'independent', 'projects'].includes(id) &&
      !id.startsWith('group-'));
  };

  // 刷新笔记列表
  const refreshNotebooks = () => {
    fetchNotebooks(isRealProjectId(selectedProjectId) ? { project_id: selectedProjectId! } : {});
  };

  // 处理 URL 中的 notebookId 参数，自动打开对应笔记
  useEffect(() => {
    // 关键条件：
    // 1. URL 有 notebookId
    // 2. notebookId 与当前选中的不同（避免重复触发）
    if (notebookId && notebookId !== selectedNotebookId) {
      console.log('[NotebooksPage] Opening notebook from URL:', notebookId);

      // 设置选中状态
      setSelectedNotebookId(notebookId);

      // 切换到专注视图（直接调用，不依赖函数引用）
      if (viewMode === 'browse') {
        setViewMode('focus');
      }

      // 直接加载笔记（不依赖 notebooks 数组，通过 API 直接加载）
      fetchNotebook(notebookId).catch(error => {
        console.error('[NotebooksPage] Failed to load notebook:', error);
        // 加载失败时清空选中状态
        setSelectedNotebookId(null);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // 注意：故意不包含 fetchNotebook 和 setViewMode 依赖，因为它们来自 Zustand store
    // 每次 store 更新都会创建新引用，导致无限循环。这里直接调用函数是安全的。
  }, [notebookId, selectedNotebookId, viewMode]);

  // 加载项目数据
  useEffect(() => {
    async function loadProjects() {
      try {
        const response = await fetch('/api/projects');
        if (response.ok) {
          const data = await response.json();
          setProjects(data.data?.projects || data.projects || []);
        }
      } catch (error) {
        console.error('加载项目失败:', error);
      }
    }
    loadProjects();
  }, []);

  // 初始化数据：一次性加载所有笔记
  useEffect(() => {
    fetchNotebooks({});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 处理项目选择：只更新状态，不调用 API（由前端过滤）
  const handleProjectSelect = (id: string) => {
    setSelectedProjectId(id);
    setSelectedNotebookId(null); // 切换项目时清空选中的笔记

    // ✨ 优化：如果当前处于专注视图，点击项目组/项目时自动切回画廊视图
    if (viewMode === 'focus') {
      setViewMode('browse');
    }

    // 不再调用 fetchNotebooks，由 NotebookList 组件在前端过滤
  };

  // 处理笔记选择
  const handleNotebookSelect = async (notebookId: string) => {
    setSelectedNotebookId(notebookId);
    // 确保获取最新的笔记数据
    await fetchNotebook(notebookId);
    // 从画廊视图点击笔记后，自动切换到专注视图
    if (viewMode === 'browse') {
      setViewMode('focus');
    }
  };

  // 处理创建笔记：极速响应策略
  const handleCreateNotebook = async () => {
    try {
      // 🚀 极速优化：同步确定分类，避免异步等待
      let categoryId: string | undefined = undefined;
      if (isRealProjectId(selectedProjectId)) {
        const project = projects.find(p => p.id === selectedProjectId);
        categoryId = project?.project_group_id || undefined;
      }

      // 🚀 立即切换到专注视图（不等待 API）
      setViewMode('focus');

      // 后台创建笔记（createNotebook 内部已使用乐观更新）
      createNotebook({
        category: categoryId,  // undefined 会被忽略，符合 Zod schema
        title: '未命名笔记',
        type: 'project_overview',
        project_id: isRealProjectId(selectedProjectId) ? selectedProjectId! : undefined,
        task_id: taskId,
      }).then(notebook => {
        // 创建成功后选中新笔记
        setSelectedNotebookId(notebook.id);
      }).catch(error => {
        console.error('创建笔记失败:', error);
        // 失败时回退到画廊视图
        setViewMode('browse');
      });

    } catch (error) {
      console.error('创建笔记失败:', error);
    }
  };


  // 笔记删除后的回调
  const handleNotebookDeleted = () => {
    setSelectedNotebookId(null);
    refreshNotebooks();
  };

  // 笔记归档后的回调（只清空选中，不刷新列表）
  const handleNotebookArchived = () => {
    setSelectedNotebookId(null);
    // 不调用 refreshNotebooks()，因为乐观更新已经更新了 store 中的数据
  };

  // 获取当前笔记的 AI 数据
  const { notebooks, currentNotebook } = useNotebookStore();
  const notebook = currentNotebook?.id === selectedNotebookId 
    ? currentNotebook 
    : notebooks.find(nb => nb.id === selectedNotebookId);

  // AI 分析回调：刷新当前笔记
  const handleAIAnalyze = async () => {
    if (selectedNotebookId) {
      console.log('[NotebooksPage] AI 分析完成，刷新笔记', selectedNotebookId);
      try {
        await fetchNotebook(selectedNotebookId);
        // 也刷新列表，以便列表中显示 AI 摘要
        refreshNotebooks();
        console.log('[NotebooksPage] 刷新成功');
      } catch (error) {
        console.error('[NotebooksPage] 刷新失败', error);
      }
    }
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex relative">
      {/* 主布局容器 */}
      <div className="flex-1 flex min-h-0">
        {/* 左侧：项目树（两个视图共用） */}
        <ProjectTreeSidebar state={sidebarState.projectTree}>
          <ProjectTree
            selectedId={selectedProjectId}
            onSelect={handleProjectSelect}
            isCollapsed={sidebarState.projectTree === 'collapsed'}
          />
        </ProjectTreeSidebar>

        {/* 画廊视图 */}
        {viewMode === 'browse' ? (
          <div className="flex-1 min-w-0">
            <GalleryView
              selectedProjectOrGroupId={selectedProjectId}
              projects={projects}
              onSelectNotebook={handleNotebookSelect}
              onCreateNotebook={handleCreateNotebook}
            />
          </div>
        ) : (
          /* 专注视图 */
          <div className="flex-1 min-w-0">
            <NotebookEditor
              notebookId={selectedNotebookId}
              onNotebookDeleted={handleNotebookDeleted}
              onNotebookArchived={handleNotebookArchived}
              isFocusMode={false}
            />
          </div>
        )}

        {/* 右侧 AI 协作侧边栏 (仿 Notion,可折叠) */}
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
              onAnalyze={handleAIAnalyze}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-muted-foreground px-4 text-center">
              <p className="text-sm">选择一个笔记后，点击右上角 "AI 对话" 按钮打开 AI 助手</p>
            </div>
          )}
        </AIAssistantSidebar>
      </div>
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