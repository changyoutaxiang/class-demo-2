'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ProjectTree } from '@/components/notebook/three-column/ProjectTree';
import { NotebookEditor } from '@/components/notebook/three-column/NotebookEditor';
import { AIAssistant } from '@/components/notebook/AIAssistant';
import { ViewModeSwitcher } from '@/components/notebook/ViewModeSwitcher';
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
}

function NotebooksContent({ projectId, taskId }: NotebooksContentProps) {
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

  // 处理创建笔记：直接创建无需弹窗
  const handleCreateNotebook = async () => {
    try {
      // 确定分类（项目组）
      let categoryId = '';
      if (isRealProjectId(selectedProjectId)) {
        // 如果选中的是真实项目，获取其所属项目组
        const project = projects.find(p => p.id === selectedProjectId);
        categoryId = project?.project_group_id || '';
      }

      // 如果没有找到项目组，获取第一个可用的项目组
      if (!categoryId) {
        const { getNotebookCategoriesWithCache } = await import('@/lib/services/notebook-categories');
        const categories = await getNotebookCategoriesWithCache();
        if (categories.length > 0) {
          categoryId = categories[0].id;
        }
      }

      // 直接创建笔记（使用从 Hook 获取的 createNotebook）
      const notebook = await createNotebook({
        category: categoryId,
        title: '未命名笔记',
        type: 'project_overview',
        project_id: isRealProjectId(selectedProjectId) ? selectedProjectId! : undefined,
        task_id: taskId,
      });

      // 立即选中并跳转到编辑器
      setSelectedNotebookId(notebook.id);
      await fetchNotebook(notebook.id);
      refreshNotebooks();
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
    <div className="h-[calc(100vh-4rem)] flex flex-col relative">
      {/* 顶部工具栏 */}
      <div className="flex-shrink-0 h-12 border-b border-border flex items-center justify-between px-4">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-semibold">笔记本</h1>
          <ViewModeSwitcher />
        </div>
        <div className="flex items-center gap-2">
          <AIToggleButton hasSelectedNotebook={!!selectedNotebookId} />
        </div>
      </div>

      {/* 主布局容器 */}
      <div className="flex-1 flex min-h-0">
        {/* 画廊视图 */}
        {viewMode === 'browse' ? (
          <>
            {/* 左侧：项目树 */}
            <ProjectTreeSidebar state={sidebarState.projectTree}>
              <ProjectTree
                selectedId={selectedProjectId}
                onSelect={handleProjectSelect}
                isCollapsed={sidebarState.projectTree === 'collapsed'}
              />
            </ProjectTreeSidebar>

            {/* 画廊主区域 */}
            <div className="flex-1 min-w-0">
              <GalleryView
                selectedProjectOrGroupId={selectedProjectId}
                projects={projects}
                onSelectNotebook={handleNotebookSelect}
                onCreateNotebook={handleCreateNotebook}
              />
            </div>
          </>
        ) : (
          /* 专注视图 */
          <div className="flex-1 min-w-0 flex items-center justify-center">
            <div className="h-full w-full max-w-[1400px]">
              <NotebookEditor
                notebookId={selectedNotebookId}
                onNotebookDeleted={handleNotebookDeleted}
                onNotebookArchived={handleNotebookArchived}
                isFocusMode={true}
              />
            </div>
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

  return <NotebooksContent projectId={projectId} taskId={taskId} />;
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