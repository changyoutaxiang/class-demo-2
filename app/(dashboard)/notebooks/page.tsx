'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ProjectTree } from '@/components/notebook/three-column/ProjectTree';
import { NotebookList } from '@/components/notebook/three-column/NotebookList';
import { NotebookEditor } from '@/components/notebook/three-column/NotebookEditor';
import { CreateNotebookDialog } from '@/components/notebook/CreateNotebookDialog';
import { useNotebookStore } from '@/store/notebookStore';

// 三栏布局内容组件
interface NotebooksContentProps {
  projectId?: string;
  taskId?: string;
}

function NotebooksContent({ projectId, taskId }: NotebooksContentProps) {
  const router = useRouter();
  const { fetchNotebooks, fetchNotebook } = useNotebookStore();

  // 状态管理
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    projectId || null
  );
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [projects, setProjects] = useState<any[]>([]);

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

  // 初始化数据
  useEffect(() => {
    refreshNotebooks();
  }, [selectedProjectId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 处理项目选择
  const handleProjectSelect = (id: string, type: string) => {
    setSelectedProjectId(id);
    setSelectedNotebookId(null); // 切换项目时清空选中的笔记
    
    // 根据类型获取笔记
    if (type === 'favorites') {
      fetchNotebooks({ is_favorite: true });
    } else if (type === 'trash') {
      fetchNotebooks({ is_archived: true });
    } else if (type === 'all') {
      fetchNotebooks({});
    } else if (type === 'folder') {
      // 项目组或独立记事，不筛选
      if (id === 'projects') {
        fetchNotebooks({});
      } else if (id === 'independent') {
        // 独立记事：需要前端筛选，暂时获取所有
        fetchNotebooks({});
      } else if (id.startsWith('group-')) {
        // 项目组，不筛选（需要点击具体项目）
        fetchNotebooks({});
      } else {
        fetchNotebooks({});
      }
    } else if (type === 'project') {
      // 具体项目
      fetchNotebooks({ project_id: id });
    } else {
      fetchNotebooks({});
    }
  };

  // 处理笔记选择
  const handleNotebookSelect = async (notebookId: string) => {
    setSelectedNotebookId(notebookId);
    // 确保获取最新的笔记数据
    await fetchNotebook(notebookId);
  };

  // 处理创建笔记
  const handleCreateNotebook = async () => {
    setCreateDialogOpen(true);
  };

  // 创建成功后的回调
  const handleNotebookCreated = (notebookId: string) => {
    setCreateDialogOpen(false);
    setSelectedNotebookId(notebookId);
    refreshNotebooks();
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

  return (
    <>
      {/* 三栏布局容器 */}
      <div className="h-[calc(100vh-4rem)] flex">
        {/* 左侧：项目树 */}
        <div className="w-64 border-r border-border">
          <ProjectTree
            selectedId={selectedProjectId}
            onSelect={handleProjectSelect}
          />
        </div>

        {/* 中间：笔记列表 */}
        <div className="w-80 border-r border-border">
          <NotebookList
            selectedNotebookId={selectedNotebookId}
            selectedProjectOrGroupId={selectedProjectId}
            projects={projects}
            onSelectNotebook={handleNotebookSelect}
            onCreateNotebook={handleCreateNotebook}
          />
        </div>

        {/* 右侧：编辑器 */}
        <div className="flex-1">
          <NotebookEditor 
            notebookId={selectedNotebookId}
            onNotebookDeleted={handleNotebookDeleted}
            onNotebookArchived={handleNotebookArchived}
          />
        </div>
      </div>

      {/* 创建笔记对话框 */}
      <CreateNotebookDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        projectId={selectedProjectId || undefined}
        taskId={taskId}
        onSuccess={handleNotebookCreated}
      />
    </>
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