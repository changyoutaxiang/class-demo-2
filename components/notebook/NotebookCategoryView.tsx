'use client';

import { useState } from 'react';
import { NOTEBOOK_CATEGORIES } from '@/lib/constants/notebook-categories';
import { NotebookWithRelations, NotebookCategory } from '@/types/notebook';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChevronRight, ChevronDown, Plus, FileText, FolderOpen, GripVertical, Trash2, MoreHorizontal, Heart } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
  DragOverEvent,
} from '@dnd-kit/core';
import {
  useSortable,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useNotebookStore } from '@/store/notebookStore';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

interface NotebookCategoryViewProps {
  notebooks: NotebookWithRelations[];
  onCreateNotebook?: (categoryId: string) => void;
}

// 可拖拽的记事本卡片组件
function DraggableNotebookCard({
  notebook,
  isDragging = false,
  onDelete
}: {
  notebook: NotebookWithRelations;
  isDragging?: boolean;
  onDelete?: () => void;
}) {
  const router = useRouter();
  const { deleteNotebook, toggleFavorite } = useNotebookStore();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({ id: notebook.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const handleClick = (e: React.MouseEvent) => {
    // 防止拖拽手柄、操作菜单和收藏按钮触发导航
    if ((e.target as HTMLElement).closest('.drag-handle') ||
        (e.target as HTMLElement).closest('.action-menu') ||
        (e.target as HTMLElement).closest('.favorite-button')) {
      e.preventDefault();
      return;
    }
    router.push(`/notebooks/${notebook.id}`);
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (confirm(`确定要删除记事本"${notebook.title}"吗？此操作不可撤销。`)) {
      try {
        await deleteNotebook(notebook.id);
        toast.success('记事本已删除');
        onDelete?.();
      } catch (error) {
        console.error('删除记事本失败:', error);
        toast.error('删除记事本失败');
      }
    }
  };

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await toggleFavorite(notebook.id);
      toast.success(notebook.is_favorite ? '已取消收藏' : '已添加收藏');
    } catch (error) {
      console.error('切换收藏状态失败:', error);
      toast.error('操作失败');
    }
  };

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={cn(
        "bg-[#0f172a] border-[#475569] hover:border-[#3b82f6] transition-colors cursor-pointer relative group",
        (isSortableDragging || isDragging) && "opacity-50 shadow-lg scale-105"
      )}
      onClick={handleClick}
    >
      <div
        className="drag-handle absolute left-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4 text-gray-400" />
      </div>
      <CardHeader className="pb-3 pl-10">
        <div className="flex items-start justify-between">
          <div className="space-y-1 flex-1">
            <CardTitle className="text-white hover:text-[#3b82f6] text-base">
              {notebook.title}
            </CardTitle>
            {notebook.project && (
              <Badge variant="outline" className="text-xs">
                {notebook.project.name}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="favorite-button h-6 w-6 p-0 hover:bg-gray-700"
              onClick={handleToggleFavorite}
            >
              <Heart
                className={cn(
                  "h-4 w-4 transition-colors",
                  notebook.is_favorite ? "fill-red-500 text-red-500" : "text-gray-400 hover:text-red-500"
                )}
              />
            </Button>
            <FileText className="h-4 w-4 text-gray-400" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="action-menu h-6 w-6 p-0 hover:bg-gray-700 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontal className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(`/notebooks/${notebook.id}`);
                  }}
                  className="cursor-pointer"
                >
                  <FileText className="h-3 w-3 mr-2" />
                  打开记事本
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleDelete}
                  className="cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-950"
                >
                  <Trash2 className="h-3 w-3 mr-2" />
                  删除记事本
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0 pl-10">
        <div className="flex items-center gap-4 text-xs text-gray-400">
          <span>
            更新于 {formatDistanceToNow(new Date(notebook.updated_at), {
              addSuffix: true,
              locale: zhCN,
            })}
          </span>
          {notebook.tags && notebook.tags.length > 0 && (
            <div className="flex gap-1">
              {notebook.tags.slice(0, 2).map((tag, index) => (
                <Badge key={index} variant="secondary" className="text-xs">
                  {tag}
                </Badge>
              ))}
              {notebook.tags.length > 2 && (
                <Badge variant="secondary" className="text-xs">
                  +{notebook.tags.length - 2}
                </Badge>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// 可接收拖放的未分类容器
function DroppableUncategorized({
  notebooks,
  isDragOver,
  onCreateNotebook,
}: {
  notebooks: NotebookWithRelations[];
  isDragOver: boolean;
  onCreateNotebook?: () => void;
}) {
  const { fetchNotebooks } = useNotebookStore();

  // 删除后的回调，刷新数据
  const handleNotebookDeleted = () => {
    fetchNotebooks({});
  };

  const {
    setNodeRef,
    isOver,
  } = useSortable({
    id: 'uncategorized',
    data: { type: 'category', categoryId: undefined }
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "transition-all",
        (isOver || isDragOver) && "scale-[1.02]"
      )}
    >
      <Card
        className={cn(
          "border-[#475569] bg-[#1e293b]",
          (isOver || isDragOver) && "border-[#3b82f6] bg-[#1e293b]/80"
        )}
      >
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-500 bg-opacity-20 flex items-center justify-center text-lg">
                📂
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-semibold text-white">未分类</h3>
                <p className="text-sm text-gray-400">尚未分配到具体分类的记事本</p>
              </div>
              <Badge variant="secondary" className="bg-[#475569] text-gray-300">
                {notebooks.length} 个记事本
              </Badge>
            </div>
            {notebooks.length === 0 && (
              <Button
                size="sm"
                variant="outline"
                className="border-[#475569] hover:bg-[#475569]"
                onClick={onCreateNotebook}
              >
                <Plus className="h-4 w-4 mr-1" />
                新建
              </Button>
            )}
          </div>
        </CardHeader>
        {(notebooks.length > 0 || (isOver || isDragOver)) && (
          <CardContent className="border-t border-[#475569] p-4">
            {notebooks.length === 0 ? (
              <div className={cn(
                "text-center py-8 border-2 border-dashed rounded-lg transition-all",
                (isOver || isDragOver) ? "border-[#3b82f6] bg-[#3b82f6]/10" : "border-gray-600"
              )}>
                <FolderOpen className="h-10 w-10 text-gray-500 mx-auto mb-3" />
                <p className="text-gray-400">
                  {(isOver || isDragOver) ? "松开鼠标将记事本移至未分类" : "暂无未分类的记事本"}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <SortableContext
                  items={notebooks.map(n => n.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {notebooks.map((notebook: any) => (
                    <DraggableNotebookCard key={notebook.id} notebook={notebook} onDelete={handleNotebookDeleted} />
                  ))}
                </SortableContext>
              </div>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}

// 可接收拖放的分类容器
function DroppableCategory({
  category,
  notebooks,
  isExpanded,
  onToggle,
  onCreateNotebook,
  isDragOver,
}: {
  category: typeof NOTEBOOK_CATEGORIES[number];
  notebooks: NotebookWithRelations[];
  isExpanded: boolean;
  onToggle: () => void;
  onCreateNotebook?: () => void;
  isDragOver: boolean;
}) {
  const { fetchNotebooks } = useNotebookStore();

  // 删除后的回调，刷新数据
  const handleNotebookDeleted = () => {
    fetchNotebooks({});
  };

  const {
    setNodeRef,
    isOver,
  } = useSortable({
    id: `category-${category.id}`,
    data: { type: 'category', categoryId: category.id }
  });

  return (
    <Card
      ref={setNodeRef}
      className={cn(
        "transition-all duration-200",
        "border-[#475569] bg-[#1e293b] hover:border-[#3b82f6]",
        isExpanded && "border-[#3b82f6]",
        (isOver || isDragOver) && "border-[#3b82f6] bg-[#1e293b]/80 scale-[1.02]"
      )}
    >
      <CardHeader
        className="cursor-pointer select-none"
        onClick={onToggle}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 p-0 hover:bg-transparent"
              onClick={(e) => {
                e.stopPropagation();
                onToggle();
              }}
            >
              {isExpanded ? (
                <ChevronDown className="h-4 w-4 text-gray-400" />
              ) : (
                <ChevronRight className="h-4 w-4 text-gray-400" />
              )}
            </Button>
            <div
              className={cn(
                "w-10 h-10 rounded-lg flex items-center justify-center text-lg",
                category.color,
                "bg-opacity-20"
              )}
            >
              {category.icon}
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-white">{category.name}</h3>
              {category.description && (
                <p className="text-sm text-gray-400">{category.description}</p>
              )}
            </div>
            <Badge variant="secondary" className="bg-[#475569] text-gray-300">
              {notebooks.length} 个记事本
            </Badge>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="border-[#475569] hover:bg-[#475569]"
            onClick={(e) => {
              e.stopPropagation();
              onCreateNotebook?.();
            }}
          >
            <Plus className="h-4 w-4 mr-1" />
            新建
          </Button>
        </div>
      </CardHeader>

      {/* 展开的记事本列表 */}
      <div
        className={cn(
          "overflow-hidden transition-all duration-300 ease-in-out",
          isExpanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"
        )}
      >
        <CardContent className="border-t border-[#475569] p-4">
          {notebooks.length === 0 ? (
            <div className={cn(
              "text-center py-8 border-2 border-dashed rounded-lg transition-all",
              (isOver || isDragOver) ? "border-[#3b82f6] bg-[#3b82f6]/10" : "border-gray-600"
            )}>
              <FolderOpen className="h-10 w-10 text-gray-500 mx-auto mb-3" />
              <p className="text-gray-400 mb-3">
                {(isOver || isDragOver) ? "松开鼠标将记事本放入此分类" : "该分类暂无记事本"}
              </p>
              {!(isOver || isDragOver) && (
                <Button
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCreateNotebook?.();
                  }}
                  className="bg-[#3b82f6] hover:bg-[#2563eb] text-white"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  在此分类创建记事本
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <SortableContext
                items={notebooks.map(n => n.id)}
                strategy={verticalListSortingStrategy}
              >
                {notebooks.map((notebook: any) => (
                  <DraggableNotebookCard key={notebook.id} notebook={notebook} onDelete={handleNotebookDeleted} />
                ))}
              </SortableContext>
            </div>
          )}
        </CardContent>
      </div>
    </Card>
  );
}

export function NotebookCategoryView({ notebooks, onCreateNotebook }: NotebookCategoryViewProps) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const router = useRouter();
  const { updateNotebook, fetchNotebooks } = useNotebookStore();

  // 删除后的回调，刷新数据
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleNotebookDeleted = () => {
    fetchNotebooks({});
  };
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const toggleCategory = (categoryId: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(categoryId)) {
      newExpanded.delete(categoryId);
    } else {
      newExpanded.add(categoryId);
    }
    setExpandedCategories(newExpanded);
  };

  const getNotebooksByCategory = (categoryId: string) => {
    return notebooks.filter(notebook => notebook.category === categoryId);
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { over } = event;
    setOverId(over?.id as string | null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    setOverId(null);

    if (!over) return;

    const draggedNotebookId = active.id as string;
    const overId = over.id as string;

    // 检查是否拖到分类上
    let targetCategoryId: string | undefined;

    if (overId.startsWith('category-')) {
      // 直接拖到分类容器上
      targetCategoryId = overId.replace('category-', '');
    } else if (overId === 'uncategorized') {
      // 拖到未分类区域
      targetCategoryId = undefined;
    } else {
      // 拖到另一个记事本上，获取该记事本的分类
      const targetNotebook = notebooks.find(n => n.id === overId);
      if (targetNotebook) {
        targetCategoryId = targetNotebook.category || undefined;
      }
    }

    // 找到被拖动的记事本
    const draggedNotebook = notebooks.find(n => n.id === draggedNotebookId);
    if (!draggedNotebook) return;

    // 如果分类没有变化，不做任何操作
    if (draggedNotebook.category === targetCategoryId) return;

    // 更新记事本的分类
    try {
      await updateNotebook(draggedNotebookId, {
        category: targetCategoryId as NotebookCategory
      });

      // 自动展开目标分类
      if (targetCategoryId) {
        setExpandedCategories(prev => new Set([...prev, targetCategoryId]));
      }

      const sourceCategoryName = draggedNotebook.category
        ? NOTEBOOK_CATEGORIES.find(c => c.id === draggedNotebook.category)?.name
        : '未分类';
      const targetCategoryName = targetCategoryId
        ? NOTEBOOK_CATEGORIES.find(c => c.id === targetCategoryId)?.name
        : '未分类';

      toast.success(`已将"${draggedNotebook.title}"从"${sourceCategoryName}"移动到"${targetCategoryName}"`);

      // 刷新记事本列表
      fetchNotebooks({});
    } catch (error) {
      console.error('Failed to update notebook category:', error);
      toast.error('移动记事本失败');
    }
  };

  const activeNotebook = activeId ? notebooks.find(n => n.id === activeId) : null;

  // 获取所有记事本ID（用于拖拽）
  const allNotebookIds = [
    ...notebooks.map(n => n.id),
    ...NOTEBOOK_CATEGORIES.map(c => `category-${c.id}`),
    'uncategorized'
  ];

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={allNotebookIds}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-4">
          {NOTEBOOK_CATEGORIES.map((category: any) => {
            const categoryNotebooks = getNotebooksByCategory(category.id);
            const isExpanded = expandedCategories.has(category.id);
            const isDragOver = overId === `category-${category.id}`;

            return (
              <DroppableCategory
                key={category.id}
                category={category}
                notebooks={categoryNotebooks}
                isExpanded={isExpanded}
                onToggle={() => toggleCategory(category.id)}
                onCreateNotebook={() => onCreateNotebook?.(category.id)}
                isDragOver={isDragOver}
              />
            );
          })}

          {/* 未分类的记事本 - 始终显示以便可以拖入 */}
          <DroppableUncategorized
            notebooks={notebooks.filter(n => !n.category)}
            isDragOver={overId === 'uncategorized'}
            onCreateNotebook={() => onCreateNotebook?.('')}
          />
        </div>
      </SortableContext>

      {/* 拖拽时的预览 */}
      <DragOverlay>
        {activeNotebook && (
          <Card className="bg-[#0f172a] border-[#3b82f6] shadow-2xl opacity-90">
            <CardHeader className="pb-3">
              <CardTitle className="text-white text-base">
                {activeNotebook.title}
              </CardTitle>
            </CardHeader>
          </Card>
        )}
      </DragOverlay>
    </DndContext>
  );
}