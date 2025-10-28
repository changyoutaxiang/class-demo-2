'use client';

import { useState, useMemo, useRef, useEffect, useCallback, memo, type CSSProperties } from 'react';
// 🔴 临时禁用拖拽导入
// import { useDraggable } from '@dnd-kit/core';
// import { CSS } from '@dnd-kit/utilities';
// import { useNotebooks, useNotebookMutations } from '@/hooks/useNotebooks'; // 🚀 性能优化: useNotebooks 移除，改用 props
import { useNotebookMutations } from '@/hooks/useNotebooks';
import type { NotebookWithRelations } from '@/types/notebook';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Search,
  Plus,
  Star,
  Tag,
  FileText,
  Trash2,
  AlertCircle,
  Loader2,
  MoreVertical,
  FolderInput,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// 类型定义
interface Project {
  id: string;
  name: string;
  project_group_id?: string;  // 🔴 添加项目组关联字段
}

interface GalleryViewProps {
  selectedProjectOrGroupId: string | null;
  projects: Project[];
  isLoadingProjects?: boolean; // 🔧 P0修复：项目数据加载状态
  onSelectNotebook: (id: string) => void;
  onCreateNotebook: () => void;
  /** 🚀 性能优化: 从父组件传入，避免重复请求 */
  notebooks?: NotebookWithRelations[];
  isLoading?: boolean;
  isError?: boolean;
  error?: Error | null;
  refetch?: () => void;
}

// 虚拟化配置
const CARD_HEIGHT = 280; // 卡片高度（包括 gap）
const CARDS_PER_ROW_LG = 3; // 大屏幕每行卡片数
const CARDS_PER_ROW_MD = 2; // 中等屏幕每行卡片数
const CARDS_PER_ROW_SM = 1; // 小屏幕每行卡片数
const BUFFER_ROWS = 2; // 缓冲行数（上下各保留的行数）

export function GalleryView({
  selectedProjectOrGroupId,
  projects,
  isLoadingProjects = false,
  onSelectNotebook,
  onCreateNotebook,
  notebooks = [],
  isLoading = false,
  isError = false,
  error = null,
  refetch = () => {},
}: GalleryViewProps) {
  // 🚀 性能优化: 移除重复的 useNotebooks 调用，使用传入的 notebooks
  // const { data: notebooks = [], isLoading, isError, error, refetch } = useNotebooks();
  const { deleteMutation, updateMutation } = useNotebookMutations();

  const [searchQuery, setSearchQuery] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [notebookToDelete, setNotebookToDelete] = useState<string | null>(null);

  // 虚拟化状态
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: 20 });
  const [cardsPerRow, setCardsPerRow] = useState(CARDS_PER_ROW_LG);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 🔴 构建项目映射（用于项目组筛选）
  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    projects.forEach((p) => map.set(p.id, p));
    return map;
  }, [projects]);

  // 1. 先按项目/分组过滤（优化：拆分 useMemo）
  const projectFilteredNotebooks = useMemo(() => {
    // 🔴 修复：'trash' 需要显示归档笔记，其他情况过滤归档笔记
    const showArchived = selectedProjectOrGroupId === 'trash';
    let filtered = showArchived
      ? notebooks.filter((nb) => nb.is_archived)
      : notebooks.filter((nb) => !nb.is_archived);

    if (selectedProjectOrGroupId) {
      if (selectedProjectOrGroupId === 'all') {
        // 显示所有笔记
      } else if (selectedProjectOrGroupId === 'favorites') {
        filtered = filtered.filter((nb) => nb.is_favorite);
      } else if (selectedProjectOrGroupId === 'independent') {
        filtered = filtered.filter((nb) => !nb.project_id);
      } else if (selectedProjectOrGroupId === 'trash') {
        // 🟢 已在上面过滤，这里不需要额外处理
      } else if (selectedProjectOrGroupId.startsWith('group-')) {
        // 🔴 修复：正确处理项目组筛选
        const groupId = selectedProjectOrGroupId.replace('group-', '');
        filtered = filtered.filter((nb) => {
          // 情况 1：笔记属于该项目组下的项目
          const project = projectMap.get(nb.project_id || '');
          if (project?.project_group_id === groupId) return true;

          // 情况 2：孤儿笔记（项目不存在但 category 指向该项目组）
          if (!project && nb.category === groupId) return true;

          return false;
        });
      } else {
        // 真实项目 ID
        filtered = filtered.filter((nb) => nb.project_id === selectedProjectOrGroupId);
      }
    }

    return filtered;
  }, [notebooks, selectedProjectOrGroupId, projectMap]);

  // 2. 再进行搜索过滤和排序
  const filteredNotebooks = useMemo(() => {
    let filtered = projectFilteredNotebooks;

    // 搜索过滤
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (nb) =>
          nb.title.toLowerCase().includes(query) ||
          nb.content?.toLowerCase().includes(query) ||
          nb.tags?.some((tag) => tag.toLowerCase().includes(query))
      );
    }

    // 默认按更新时间排序（使用展开运算符避免原地修改）
    return [...filtered].sort((a, b) => {
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  }, [projectFilteredNotebooks, searchQuery]);

  // 🔴 修复：正确计算虚拟滚动索引（增加边界检查）
  const { visibleNotebooks, containerHeight, startIndex } = useMemo(() => {
    const total = filteredNotebooks.length;

    // 🟢 边界检查：空数据或无效 cardsPerRow
    if (total === 0 || cardsPerRow <= 0) {
      return {
        visibleNotebooks: [],
        containerHeight: 0,
        startIndex: 0,
      };
    }

    const rows = Math.ceil(total / cardsPerRow);

    // 计算可见范围（行号）
    const startRow = Math.max(0, visibleRange.start - BUFFER_ROWS);
    const endRow = Math.min(rows, visibleRange.end + BUFFER_ROWS);

    // 转换为笔记索引
    const startIdx = startRow * cardsPerRow;
    const endIdx = Math.min(total, endRow * cardsPerRow);

    // 🟢 确保索引有效
    const safeStartIdx = Math.max(0, Math.min(startIdx, total - 1));
    const safeEndIdx = Math.max(0, Math.min(endIdx, total));

    const visible = filteredNotebooks.slice(safeStartIdx, safeEndIdx);

    // 🟢 限制最大容器高度防止溢出（1,000,000px ≈ 3571 行）
    const maxHeight = 1000000;

    return {
      visibleNotebooks: visible,
      containerHeight: Math.min(rows * CARD_HEIGHT, maxHeight),
      startIndex: safeStartIdx,
    };
  }, [filteredNotebooks, cardsPerRow, visibleRange]);

  // 🟡 优化：使用 useCallback 稳定 resize 处理函数
  const updateCardsPerRow = useCallback(() => {
    const width = window.innerWidth;
    if (width >= 1024) {
      setCardsPerRow(CARDS_PER_ROW_LG);
    } else if (width >= 768) {
      setCardsPerRow(CARDS_PER_ROW_MD);
    } else {
      setCardsPerRow(CARDS_PER_ROW_SM);
    }
  }, []);

  // 🟡 优化：响应式计算每行卡片数（添加防抖）
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    let rafId: number;

    const debouncedUpdate = () => {
      clearTimeout(timeoutId);
      if (rafId) cancelAnimationFrame(rafId);

      rafId = requestAnimationFrame(() => {
        timeoutId = setTimeout(updateCardsPerRow, 150);
      });
    };

    updateCardsPerRow(); // 初始化
    window.addEventListener('resize', debouncedUpdate);

    return () => {
      window.removeEventListener('resize', debouncedUpdate);
      clearTimeout(timeoutId);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [updateCardsPerRow]);

  // 🟡 优化：虚拟滚动处理（使用 RAF + 状态比较）
  const handleScroll = useCallback(() => {
    if (!scrollRef.current) return;

    requestAnimationFrame(() => {
      if (!scrollRef.current) return;

      const scrollTop = scrollRef.current.scrollTop;
      const viewportHeight = scrollRef.current.clientHeight;

      const startRow = Math.floor(scrollTop / CARD_HEIGHT);
      const endRow = Math.ceil((scrollTop + viewportHeight) / CARD_HEIGHT);

      // 只在范围真正改变时才更新状态
      setVisibleRange(prev => {
        if (prev.start === startRow && prev.end === endRow) {
          return prev;
        }
        return { start: startRow, end: endRow };
      });
    });
  }, []);

  useEffect(() => {
    const scrollElement = scrollRef.current;
    if (!scrollElement) return;

    // 使用 passive: true 提升滚动性能
    scrollElement.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll(); // 初始化

    return () => scrollElement.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  // 🟡 优化：缓存内容预览
  // 🚀 性能优化: content字段已默认不返回，使用ai_summary或空提示
  const notebookPreviews = useMemo(() => {
    const previewMap = new Map<string, string>();

    visibleNotebooks.forEach((notebook) => {
      // 🚀 优先使用 AI 摘要，然后尝试 content（如果有），最后显示提示
      let preview = '暂无内容';

      if (notebook.ai_summary) {
        // 使用 AI 摘要作为预览
        preview = notebook.ai_summary.length > 200
          ? notebook.ai_summary.slice(0, 200) + '...'
          : notebook.ai_summary;
      } else if (notebook.content) {
        // 如果有 content（搜索时会返回），则处理 Markdown
        const plain = notebook.content
          .replace(/#{1,6}\s/g, '')
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
          .replace(/`/g, '');
        preview = plain.length > 200 ? plain.slice(0, 200) + '...' : plain || '暂无内容';
      }

      previewMap.set(notebook.id, preview);
    });

    return previewMap;
  }, [visibleNotebooks]);

  // 处理删除笔记
  const handleDeleteClick = useCallback((e: React.MouseEvent, notebookId: string) => {
    e.stopPropagation();
    setNotebookToDelete(notebookId);
    setDeleteDialogOpen(true);
  }, []);

  // 取消删除笔记
  const handleCancelDelete = useCallback(() => {
    setDeleteDialogOpen(false);
    setNotebookToDelete(null);
  }, []);

  // 确认删除笔记
  const handleConfirmDelete = useCallback(async () => {
    if (!notebookToDelete) return;

    deleteMutation.mutate(notebookToDelete, {
      onSuccess: () => {
        toast.success('笔记删除成功');
        setDeleteDialogOpen(false);
        setNotebookToDelete(null);
      },
      onError: (error) => {
        console.error('删除失败:', error);
        toast.error('删除失败，请重试');
      }
    });
  }, [notebookToDelete, deleteMutation]);

  // 处理收藏切换
  const handleToggleFavorite = useCallback(async (e: React.MouseEvent, notebookId: string) => {
    e.stopPropagation();

    const notebook = notebooks.find(n => n.id === notebookId);
    if (!notebook) return;

    const newStatus = !notebook.is_favorite;

    updateMutation.mutate(
      { id: notebookId, data: { is_favorite: newStatus } },
      {
        onSuccess: () => {
          toast.success(newStatus ? '已添加到收藏' : '已取消收藏');
        },
        onError: (error) => {
          console.error('操作失败:', error);
          toast.error('操作失败，请重试');
        }
      }
    );
  }, [notebooks, updateMutation]);

  // 🆕 处理移动到项目（替代拖拽）
  const handleMoveToProject = useCallback((notebookId: string, targetProjectId: string | null) => {
    const notebook = notebooks.find(n => n.id === notebookId);
    if (!notebook) {
      toast.error('笔记不存在，请刷新页面后重试');
      return;
    }

    // 🔧 添加归档状态检查
    if (notebook.is_archived) {
      toast.warning('已归档的笔记无法移动');
      return;
    }

    // 🔧 修复P0问题：检查项目数据加载状态（避免竞态条件）
    if (targetProjectId && isLoadingProjects) {
      toast.warning('项目数据加载中，请稍后重试');
      return;
    }

    // 查找目标项目的项目组ID
    const targetProject = targetProjectId ? projects.find(p => p.id === targetProjectId) : null;
    const categoryId = targetProject?.project_group_id || null;

    // 🔧 验证目标项目是否存在（区分"加载中"和"真的无项目"）
    if (targetProjectId && !targetProject) {
      const message = projects.length === 0
        ? '没有可用的项目，请先创建项目'
        : '目标项目不存在，请刷新页面后重试';
      toast.error(message);
      return;
    }

    updateMutation.mutate(
      {
        id: notebookId,
        data: {
          project_id: targetProjectId,
          category: categoryId,
        }
      },
      {
        onSuccess: () => {
          const projectName = targetProject?.name || '独立笔记';
          toast.success(`已移动到「${projectName}」`);
        },
        onError: (error) => {
          console.error('移动失败:', error);
          toast.error('移动失败，请重试');
        }
      }
    );
  }, [notebooks, projects, isLoadingProjects, updateMutation]);

  // 🟡 优化：提取位置计算逻辑
  const getCardPosition = useCallback((index: number) => {
    const rowIndex = Math.floor(index / cardsPerRow);
    const colIndex = index % cardsPerRow;

    return {
      top: `${rowIndex * CARD_HEIGHT}px`,
      left: `${(colIndex * 100) / cardsPerRow}%`,
      width: `calc(${100 / cardsPerRow}% - 1rem)`,
      height: `${CARD_HEIGHT - 16}px`,
    };
  }, [cardsPerRow]);


  return (
    <div className="h-full flex flex-col bg-background">
      {/* 顶部工具栏 */}
      <div className="flex-shrink-0 border-b border-border px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          {/* 左侧：新建按钮和搜索 */}
          <div className="flex items-center gap-4 flex-1">
            {/* 新建按钮 */}
            <Button
              onClick={onCreateNotebook}
              size="sm"
              variant="outline"
              className="h-9 border-primary/50 hover:border-primary text-primary hover:text-primary-foreground hover:bg-primary"
            >
              <Plus className="h-4 w-4 mr-1" />
              新建
            </Button>

            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="搜索笔记..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
          </div>

          {/* 右侧：笔记统计 */}
          <div className="text-sm text-muted-foreground">
            共 {filteredNotebooks.length} 条笔记
          </div>
        </div>
      </div>

      {/* 笔记卡片网格（虚拟化） */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto"
        style={{
          WebkitOverflowScrolling: 'touch', // iOS 平滑滚动
        }}
      >
        <div className="p-6">
          {isError ? (
            // 🟢 添加错误状态处理
            <div className="flex flex-col items-center justify-center h-64">
              <AlertCircle className="h-16 w-16 mb-4 text-red-400 opacity-50" />
              <p className="text-lg text-red-400 mb-2">加载失败</p>
              <p className="text-sm text-muted-foreground mb-4">
                {error?.message || '请检查网络连接后重试'}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => refetch()}
                className="border-primary/50 hover:border-primary text-primary"
              >
                重试
              </Button>
            </div>
          ) : isLoading ? (
            // 🔵 优化：添加 Loading 骨架屏
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={`skeleton-${idx}`}
                  className="bg-card border border-border rounded-lg p-5 h-64 animate-pulse"
                >
                  <div className="h-6 bg-muted rounded mb-3 w-3/4"></div>
                  <div className="h-4 bg-muted rounded mb-2 w-full"></div>
                  <div className="h-4 bg-muted rounded mb-2 w-5/6"></div>
                  <div className="h-4 bg-muted rounded w-4/6"></div>
                </div>
              ))}
            </div>
          ) : filteredNotebooks.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <FileText className="h-16 w-16 mb-4 opacity-20" />
              <p className="text-lg">暂无笔记</p>
              <p className="text-sm mt-2">点击&ldquo;新建&rdquo;按钮创建第一个笔记</p>
            </div>
          ) : (
            <div
              ref={containerRef}
              className="relative"
              style={{ height: `${containerHeight}px` }}
            >
              {/* 🔴 修复：使用 startIndex 计算正确的绝对索引 */}
              {visibleNotebooks.map((notebook, idx) => {
                const actualIndex = startIndex + idx;
                return (
                  <NotebookCard
                    key={notebook.id}
                    notebook={notebook}
                    position={getCardPosition(actualIndex)}
                    preview={notebookPreviews.get(notebook.id) || '暂无内容'}
                    projects={projects}
                    isLoadingProjects={isLoadingProjects}
                    onSelectNotebook={onSelectNotebook}
                    onToggleFavorite={handleToggleFavorite}
                    onDeleteNotebook={handleDeleteClick}
                    onMoveToProject={handleMoveToProject}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 删除确认对话框 */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除笔记</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将永久删除该笔记，删除后无法恢复。确定要继续吗？
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={handleCancelDelete}
              disabled={deleteMutation.isPending}
            >
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
              className="bg-red-500 hover:bg-red-600"
            >
              {deleteMutation.isPending ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  删除中...
                </div>
              ) : (
                '确认删除'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

interface NotebookCardProps {
  notebook: NotebookWithRelations;
  position: CSSProperties;
  preview: string;
  projects: Project[];
  isLoadingProjects: boolean; // 🔧 P0修复：项目数据加载状态
  onSelectNotebook: (id: string) => void;
  onToggleFavorite: (event: React.MouseEvent, id: string) => void;
  onDeleteNotebook: (event: React.MouseEvent, id: string) => void;
  onMoveToProject: (notebookId: string, projectId: string | null) => void;
}

const NotebookCard = memo(function NotebookCard({
  notebook,
  position,
  preview,
  projects,
  isLoadingProjects,
  onSelectNotebook,
  onToggleFavorite,
  onDeleteNotebook,
  onMoveToProject,
}: NotebookCardProps) {
  // 🔴 临时禁用拖拽：拖拽事件监听器与点击事件冲突导致崩溃
  // const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
  //   id: notebook.id,
  //   data: { notebookId: notebook.id },
  // });

  // const translate = transform ? CSS.Translate.toString(transform) : undefined;
  const style: CSSProperties = {
    ...position,
    // transform: translate,
    // zIndex: isDragging ? 20 : undefined,
  };

  // 使用 useCallback 包裹所有事件处理器，避免无限循环
  const handleClick = useCallback(() => {
    onSelectNotebook(notebook.id);
  }, [onSelectNotebook, notebook.id]);

  const handleFavoriteClick = useCallback((e: React.MouseEvent) => {
    onToggleFavorite(e, notebook.id);
  }, [onToggleFavorite, notebook.id]);

  const handleMenuClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
  }, []);

  const handleMoveToNull = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onMoveToProject(notebook.id, null);
  }, [onMoveToProject, notebook.id]);

  const handleDeleteClick = useCallback((e: React.MouseEvent) => {
    onDeleteNotebook(e, notebook.id);
  }, [onDeleteNotebook, notebook.id]);

  // 为每个项目创建稳定的回调函数映射
  const projectHandlers = useMemo(() => {
    const handlers = new Map<string, (e: React.MouseEvent) => void>();
    projects.forEach(project => {
      handlers.set(project.id, (e: React.MouseEvent) => {
        e.stopPropagation();
        onMoveToProject(notebook.id, project.id);
      });
    });
    return handlers;
  }, [projects, onMoveToProject, notebook.id]);

  const normalizedTags = Array.isArray(notebook.tags)
    ? notebook.tags.filter(tag => tag && typeof tag === 'string')
    : [];
  const extraTagCount = Math.max(0, normalizedTags.length - 3);
  const visibleTags = normalizedTags.slice(0, 3) as string[];

  return (
    <div
      // ref={setNodeRef}
      style={style}
      // {...listeners}
      // {...attributes}
      onClick={handleClick}
      className={cn(
        'group absolute bg-card border border-border rounded-lg p-5 cursor-pointer transition-all duration-200',
        'hover:shadow-lg hover:border-primary/50 hover:-translate-y-1',
        'will-change-transform',
        // isDragging && 'ring-2 ring-primary/60 shadow-xl cursor-grabbing'
      )}
    >
      <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 hover:bg-background/80"
          onClick={handleFavoriteClick}
          title={notebook.is_favorite ? '取消收藏' : '添加收藏'}
        >
          <Star
            className={cn(
              'h-4 w-4 transition-colors',
              notebook.is_favorite
                ? 'text-yellow-500 fill-yellow-500'
                : 'text-muted-foreground hover:text-yellow-500'
            )}
          />
        </Button>

        {/* 🆕 更多菜单按钮（替代拖拽） */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 hover:bg-background/80"
              onClick={handleMenuClick}
              title="更多操作"
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {/* 移动到项目子菜单 */}
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <FolderInput className="mr-2 h-4 w-4" />
                移动到项目
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="max-h-[300px] overflow-y-auto">
                {/* 独立笔记选项 */}
                <DropdownMenuItem
                  onClick={handleMoveToNull}
                >
                  <FileText className="mr-2 h-4 w-4" />
                  独立笔记
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {/* 🔧 P0修复：项目列表loading状态 */}
                {isLoadingProjects ? (
                  <DropdownMenuItem disabled>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    加载项目中...
                  </DropdownMenuItem>
                ) : projects.length === 0 ? (
                  <DropdownMenuItem disabled>
                    暂无项目
                  </DropdownMenuItem>
                ) : (
                  projects.map((project) => (
                    <DropdownMenuItem
                      key={project.id}
                      onClick={projectHandlers.get(project.id)}
                      className={cn(
                        notebook.project_id === project.id && 'bg-accent'
                      )}
                    >
                      {project.name}
                      {notebook.project_id === project.id && (
                        <span className="ml-auto text-xs text-muted-foreground">当前</span>
                      )}
                    </DropdownMenuItem>
                  ))
                )}
              </DropdownMenuSubContent>
            </DropdownMenuSub>

            <DropdownMenuSeparator />

            {/* 删除按钮 */}
            <DropdownMenuItem
              onClick={handleDeleteClick}
              className="text-red-600 focus:text-red-600"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              删除笔记
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <h3 className="font-semibold text-lg mb-3 line-clamp-2 group-hover:text-primary transition-colors pr-20">
        {notebook.title || '未命名笔记'}
      </h3>

      {visibleTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {visibleTags.map((tag, idx) => (
            <span
              key={`${notebook.id}-tag-${idx}-${tag}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary text-xs font-medium"
            >
              <Tag className="h-3 w-3" />
              {tag}
            </span>
          ))}
          {extraTagCount > 0 && (
            <span className="text-xs text-muted-foreground px-2 py-0.5">
              +{extraTagCount}
            </span>
          )}
        </div>
      )}

      <p className="text-sm text-muted-foreground line-clamp-4">{preview}</p>
    </div>
  );
});
