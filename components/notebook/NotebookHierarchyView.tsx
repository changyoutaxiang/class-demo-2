'use client';

import { useState, useEffect, useMemo, memo } from 'react';
import { getNotebookCategoriesWithCache, NotebookCategory } from '@/lib/services/notebook-categories';
import { NotebookWithRelations } from '@/types/notebook';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ChevronRight,
  ChevronDown,
  Plus,
  FileText,
  FolderOpen,
  GripVertical,
  Folder,
  ListTodo,
  BookOpen,
  Trash2,
  MoreHorizontal,
  Heart,
  Zap
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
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
import { hierarchyCache } from '@/lib/cache/hierarchy-cache';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

// 项目和任务的类型定义
interface Project {
  id: string;
  name: string;
  project_group_id: string;
}

interface Task {
  id: string;
  name: string;
  project_id: string;
}

interface NotebookHierarchyViewProps {
  notebooks: NotebookWithRelations[];
  onCreateNotebook?: (categoryId: string, projectId?: string, taskId?: string) => void;
}

// ✅ 使用React.memo优化记事本卡片渲染性能
const DraggableNotebookCard = memo(function DraggableNotebookCard({
  notebook,
  isDragging = false,
  onDelete
}: {
  notebook: NotebookWithRelations;
  isDragging?: boolean;
  onDelete?: () => void;
}) {
  const router = useRouter();
  const { deleteNotebook, toggleFavorite, updateNotebook } = useNotebookStore();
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
    if ((e.target as HTMLElement).closest('.drag-handle') ||
        (e.target as HTMLElement).closest('.action-menu') ||
        (e.target as HTMLElement).closest('.favorite-button') ||
        (e.target as HTMLElement).closest('.featured-button')) {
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

  const handleToggleFeatured = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      // 检查是否已有6个重点文档
      if (!notebook.is_featured) {
        const { data: featuredCount } = await fetch('/api/notebooks?featured=true').then(r => r.json());
        if (featuredCount && featuredCount.length >= 6) {
          toast.error('最多只能标记6个重点文档');
          return;
        }
      }

      await updateNotebook(notebook.id, { is_featured: !notebook.is_featured });
      toast.success(notebook.is_featured ? '已取消重点文档' : '已标记为重点文档');
      onDelete?.(); // 刷新列表
    } catch (error) {
      console.error('切换重点文档状态失败:', error);
      toast.error('操作失败');
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group relative bg-[#0f172a] border border-[#475569] rounded-lg p-3 hover:border-[#3b82f6] transition-all cursor-pointer",
        (isSortableDragging || isDragging) && "opacity-50 shadow-lg scale-105"
      )}
      onClick={handleClick}
    >
      <div
        className="drag-handle absolute left-1 top-2 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing z-10"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-3 w-3 text-gray-400" />
      </div>

      <div className="flex items-center justify-between gap-2 pl-5">
        <h4 className="text-sm font-medium text-white truncate flex-1 min-w-0">{notebook.title}</h4>

        <div className="flex items-center gap-1 flex-shrink-0">
          <Button
            variant="ghost"
            size="sm"
            className="favorite-button h-6 w-6 p-0 hover:bg-gray-700"
            onClick={handleToggleFavorite}
            title={notebook.is_favorite ? "取消收藏" : "收藏"}
          >
            <Heart
              className={cn(
                "h-3 w-3 transition-colors",
                notebook.is_favorite ? "fill-red-500 text-red-500" : "text-gray-400 hover:text-red-500"
              )}
            />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="featured-button h-6 w-6 p-0 hover:bg-gray-700"
            onClick={handleToggleFeatured}
            title={notebook.is_featured ? "取消重点文档" : "标记为重点文档"}
          >
            <Zap
              className={cn(
                "h-3 w-3 transition-colors",
                notebook.is_featured ? "fill-yellow-500 text-yellow-500" : "text-gray-400 hover:text-yellow-500"
              )}
            />
          </Button>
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
    </div>
  );
}, (prev, next) => {
  // ✅ 自定义比较函数,只比较影响UI的关键字段
  return (
    prev.notebook.id === next.notebook.id &&
    prev.notebook.title === next.notebook.title &&
    prev.notebook.is_favorite === next.notebook.is_favorite &&
    prev.notebook.is_featured === next.notebook.is_featured &&
    prev.isDragging === next.isDragging
    // onDelete不需要比较,因为它通常是稳定的引用
  );
});

// 任务分组组件
function TaskGroup({
  task,
  notebooks,
  isExpanded,
  onToggle,
  isDragOver,
  onDeleteNotebook,
}: {
  task: Task;
  notebooks: NotebookWithRelations[];
  isExpanded: boolean;
  onToggle: () => void;
  isDragOver: boolean;
  onDeleteNotebook?: () => void;
}) {
  const { setNodeRef, isOver } = useSortable({
    id: `task-${task.id}`,
    data: { type: 'task', taskId: task.id, projectId: task.project_id }
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "ml-4 mb-2",
        (isOver || isDragOver) && "bg-[#3b82f6]/10 rounded-lg"
      )}
    >
      <div
        className="flex items-center gap-2 py-1 px-2 hover:bg-[#475569]/30 rounded cursor-pointer"
        onClick={onToggle}
      >
        <Button
          variant="ghost"
          size="icon"
          className="h-4 w-4 p-0"
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
        >
          {isExpanded ? (
            <ChevronDown className="h-3 w-3 text-gray-400" />
          ) : (
            <ChevronRight className="h-3 w-3 text-gray-400" />
          )}
        </Button>
        <ListTodo className="h-4 w-4 text-blue-400" />
        <span className="text-sm text-gray-300">{task.name}</span>
        <Badge variant="secondary" className="text-xs px-1 py-0">
          {notebooks.length}
        </Badge>
      </div>

      {isExpanded && (
        <div className="ml-8 mt-1 space-y-1">
          {notebooks.length === 0 ? (
            <div className={cn(
              "text-center py-4 border border-dashed rounded-lg",
              (isOver || isDragOver) ? "border-[#3b82f6]" : "border-gray-600"
            )}>
              <p className="text-xs text-gray-400">
                {(isOver || isDragOver) ? "松开以添加到此任务" : "暂无记事本"}
              </p>
            </div>
          ) : (
            <SortableContext
              items={notebooks.map(n => n.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="grid grid-cols-2 gap-2">
                {notebooks.map((notebook: any) => (
                  <DraggableNotebookCard key={notebook.id} notebook={notebook} onDelete={onDeleteNotebook} />
                ))}
              </div>
            </SortableContext>
          )}
        </div>
      )}
    </div>
  );
}

// 项目分组组件 - 修改参数接收分组后的记事本
function ProjectGroup({
  project,
  projectNotebooks,
  taskNotebooks,
  tasks,
  isExpanded,
  onToggle,
  expandedTasks,
  toggleTask,
  isDragOver,
  onCreateNotebook,
  onDeleteNotebook,
}: {
  project: Project;
  projectNotebooks: NotebookWithRelations[];  // 只包含项目级记事本
  taskNotebooks: Record<string, NotebookWithRelations[]>;  // 按任务ID分组的记事本
  tasks: Task[];
  isExpanded: boolean;
  onToggle: () => void;
  expandedTasks: Set<string>;
  toggleTask: (taskId: string) => void;
  isDragOver: boolean;
  onCreateNotebook?: (projectId: string, taskId?: string) => void;
  onDeleteNotebook?: () => void;
}) {
  const { setNodeRef, isOver } = useSortable({
    id: `project-${project.id}`,
    data: { type: 'project', projectId: project.id }
  });

  const getTaskNotebooks = (taskId: string) => {
    return taskNotebooks[taskId] || [];
  };

  // 计算项目的总记事本数量
  const totalNotebooks = projectNotebooks.length +
    Object.values(taskNotebooks).reduce((sum, nbs) => sum + nbs.length, 0);

  return (
    <Card
      ref={setNodeRef}
      className={cn(
        "mb-3 bg-[#1e293b]/50 border-[#475569]/50",
        (isOver || isDragOver) && "border-[#3b82f6] bg-[#1e293b]/70"
      )}
    >
      <CardHeader className="py-2 px-3">
        <div
          className="flex items-center justify-between cursor-pointer"
          onClick={onToggle}
        >
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5 p-0"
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
            <Folder className="h-5 w-5 text-yellow-500" />
            <h4 className="text-sm font-medium text-white">{project.name}</h4>
            <Badge variant="secondary" className="text-xs">
              {totalNotebooks} 个记事本
            </Badge>
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="h-6 text-xs"
            onClick={(e) => {
              e.stopPropagation();
              onCreateNotebook?.(project.id);
            }}
          >
            <Plus className="h-3 w-3 mr-1" />
            新建
          </Button>
        </div>
      </CardHeader>

      {isExpanded && (
        <CardContent className="pt-0 pb-3 px-3">
          {/* 项目级记事本 */}
          {projectNotebooks.length > 0 && (
            <div className="mb-2">
              <div className="flex items-center gap-1 mb-1 text-xs text-gray-400 pl-4">
                <BookOpen className="h-3 w-3" />
                <span>项目记事本</span>
              </div>
              <div className="pl-4">
                <SortableContext
                  items={projectNotebooks.map(n => n.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="grid grid-cols-2 gap-2">
                    {projectNotebooks.map((notebook: any) => (
                      <DraggableNotebookCard key={notebook.id} notebook={notebook} onDelete={onDeleteNotebook} />
                    ))}
                  </div>
                </SortableContext>
              </div>
            </div>
          )}

          {/* 任务分组 */}
          {tasks.map(task => {
            const taskNbs = getTaskNotebooks(task.id);
            return (
              <TaskGroup
                key={task.id}
                task={task}
                notebooks={taskNbs}
                isExpanded={expandedTasks.has(task.id)}
                onToggle={() => toggleTask(task.id)}
                isDragOver={false}
                onDeleteNotebook={onDeleteNotebook}
              />
            );
          })}

          {/* 空状态 - 显示项目文件夹但无记事本 */}
          {totalNotebooks === 0 && (
            <div className={cn(
              "text-center py-6 border-2 border-dashed rounded-lg",
              (isOver || isDragOver) ? "border-[#3b82f6] bg-[#3b82f6]/10" : "border-gray-600"
            )}>
              <FolderOpen className="h-8 w-8 text-gray-500 mx-auto mb-2" />
              <p className="text-sm text-gray-400">
                {(isOver || isDragOver) ? "松开以添加到此项目" : "该项目暂无记事本"}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
                onClick={() => onCreateNotebook?.(project.id)}
              >
                <Plus className="h-3 w-3 mr-1" />
                创建项目记事本
              </Button>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

// ✅ 使用React.memo优化NotebookHierarchyView渲染性能
export const NotebookHierarchyView = memo(function NotebookHierarchyView({
  notebooks,
  onCreateNotebook
}: NotebookHierarchyViewProps) {
  // 确保notebooks是数组，提供默认值
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const safeNotebooks = Array.isArray(notebooks) ? notebooks : [];

  const { updateNotebook, fetchNotebooks } = useNotebookStore();

  // 删除后的回调，刷新数据
  const handleNotebookDeleted = () => {
    fetchNotebooks({});
  };
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [overId, setOverId] = useState<string | null>(null);

  // 动态分类状态
  const [categories, setCategories] = useState<NotebookCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  // 获取项目和任务数据
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // 加载动态分类数据
  useEffect(() => {
    async function loadCategories() {
      setCategoriesLoading(true);
      try {
        const categoriesData = await getNotebookCategoriesWithCache();
        setCategories(categoriesData);
      } catch (error) {
        console.error('加载记事本分类失败:', error);
        setCategories([]);
      } finally {
        setCategoriesLoading(false);
      }
    }

    loadCategories();
  }, []);

  useEffect(() => {
    const fetchHierarchyData = async () => {
      console.log('开始加载层级数据...');
      try {
        // 清除可能损坏的缓存
        hierarchyCache.clearAll();

        // 直接加载数据，不使用缓存（暂时）
        const [projectsRes, tasksRes] = await Promise.all([
          fetch('/api/projects'),
          fetch('/api/tasks')
        ]);

        console.log('API响应状态:', { projects: projectsRes.ok, tasks: tasksRes.ok });

        const [projectsData, tasksData] = await Promise.all([
          projectsRes.ok ? projectsRes.json() : null,
          tasksRes.ok ? tasksRes.json() : null
        ]);

        console.log('原始API数据:', { projectsData, tasksData });

        // 处理项目数据 - API返回格式: {success: true, data: {projects: [...], pagination: {...}}}
        if (projectsData) {
          const projectsList = projectsData.data?.projects || projectsData.projects || projectsData.data || projectsData;
          const validProjects = Array.isArray(projectsList) ? projectsList : [];
          console.log('处理后的项目数据:', validProjects.length, '个项目');
          setProjects(validProjects);
          // 恢复缓存
          if (validProjects.length > 0) {
            hierarchyCache.set('projects', validProjects, 10 * 60 * 1000);
          }
        } else {
          console.warn('项目数据为空');
          setProjects([]);
        }

        // 处理任务数据 - API返回格式: {success: true, data: {tasks: [...], pagination: {...}}}
        if (tasksData) {
          const tasksList = tasksData.data?.tasks || tasksData.tasks || tasksData.data || tasksData;
          const validTasks = Array.isArray(tasksList) ? tasksList : [];
          console.log('处理后的任务数据:', validTasks.length, '个任务');
          setTasks(validTasks);
          // 恢复缓存
          if (validTasks.length > 0) {
            hierarchyCache.set('tasks', validTasks, 10 * 60 * 1000);
          }
        } else {
          console.warn('任务数据为空');
          setTasks([]);
        }
      } catch (error) {
        console.error('加载层级数据失败:', error);
        setProjects([]);
        setTasks([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchHierarchyData();
  }, []);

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

  const toggleProject = (projectId: string) => {
    const newExpanded = new Set(expandedProjects);
    if (newExpanded.has(projectId)) {
      newExpanded.delete(projectId);
    } else {
      newExpanded.add(projectId);
    }
    setExpandedProjects(newExpanded);
  };

  const toggleTask = (taskId: string) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(taskId)) {
      newExpanded.delete(taskId);
    } else {
      newExpanded.add(taskId);
    }
    setExpandedTasks(newExpanded);
  };

  // 使用 useMemo 优化数据筛选，避免每次渲染都重新计算

  // 预先计算所有分类的数据，减少重复计算
  const categorizedData = useMemo(() => {
    const result: Record<string, {
      notebooks: NotebookWithRelations[];
      projects: Project[];
      tasksByProject: Record<string, Task[]>;
      notebooksByProject: Record<string, NotebookWithRelations[]>;
      notebooksByTask: Record<string, NotebookWithRelations[]>;
      unassignedNotebooks: NotebookWithRelations[];
    }> = {};

    categories.forEach(category => {
      const categoryNotebooks = safeNotebooks.filter(n => n.category === category.id);
      const categoryProjects = Array.isArray(projects)
        ? projects.filter(p => p.project_group_id === category.project_group_id)
        : [];

      // 调试日志
      if (category.id === 'ai-training') {
        console.log('AI训练营调试:', {
          categoryId: category.id,
          projectGroupId: category.project_group_id,
          totalProjects: projects.length,
          categoryProjects: categoryProjects.length,
          categoryNotebooks: categoryNotebooks.length,
          notebookDetails: categoryNotebooks.map(n => ({ id: n.id, title: n.title, project_id: n.project_id, task_id: n.task_id }))
        });
      }

      const tasksByProject: Record<string, Task[]> = {};
      const notebooksByProject: Record<string, NotebookWithRelations[]> = {};
      const notebooksByTask: Record<string, NotebookWithRelations[]> = {};

      // 初始化项目和任务的映射
      categoryProjects.forEach(project => {
        tasksByProject[project.id] = tasks.filter(t => t.project_id === project.id);
        notebooksByProject[project.id] = [];

        // 初始化任务的记事本映射
        tasksByProject[project.id].forEach(task => {
          notebooksByTask[task.id] = [];
        });
      });

      // 分配记事本到对应的项目或任务
      const unassignedNotebooks: NotebookWithRelations[] = [];
      categoryNotebooks.forEach(notebook => {
        if (notebook.task_id) {
          // 如果有任务ID，添加到任务记事本映射
          if (notebooksByTask[notebook.task_id]) {
            notebooksByTask[notebook.task_id].push(notebook);
          } else {
            unassignedNotebooks.push(notebook);
          }
        } else if (notebook.project_id) {
          // 如果只有项目ID，添加到项目记事本映射
          if (notebooksByProject[notebook.project_id]) {
            notebooksByProject[notebook.project_id].push(notebook);
          } else {
            unassignedNotebooks.push(notebook);
          }
        } else {
          // 没有项目或任务ID的记事本
          unassignedNotebooks.push(notebook);
        }
      });

      result[category.id] = {
        notebooks: categoryNotebooks,
        projects: categoryProjects,
        tasksByProject,
        notebooksByProject,
        notebooksByTask,
        unassignedNotebooks
      };
    });

    // 处理未分类的记事本 - 显示在第一个分类中
    const uncategorizedNotebooks = safeNotebooks.filter(n => !n.category);
    const firstCategoryId = categories.length > 0 ? categories[0].id : null;
    if (uncategorizedNotebooks.length > 0 && firstCategoryId && result[firstCategoryId]) {
      uncategorizedNotebooks.forEach(notebook => {
        result[firstCategoryId].notebooks.push(notebook);
        if (notebook.task_id && result[firstCategoryId].notebooksByTask[notebook.task_id]) {
          result[firstCategoryId].notebooksByTask[notebook.task_id].push(notebook);
        } else if (notebook.project_id && result[firstCategoryId].notebooksByProject[notebook.project_id]) {
          result[firstCategoryId].notebooksByProject[notebook.project_id].push(notebook);
        } else {
          result[firstCategoryId].unassignedNotebooks.push(notebook);
        }
      });
    }

    return result;
  }, [safeNotebooks, projects, tasks, categories]);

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
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const _overId = over.id as string;
    const overData = (over.data as any).current;

    // 找到被拖动的记事本
    const draggedNotebook = notebooks.find(n => n.id === draggedNotebookId);
    if (!draggedNotebook) return;

    const updates: any = {};

    // 根据拖放目标类型更新记事本
    if (overData?.type === 'category') {
      updates.category = overData.categoryId as NotebookCategory;
    } else if (overData?.type === 'project') {
      updates.project_id = overData.projectId;
      updates.task_id = null; // 拖到项目时清除任务ID
    } else if (overData?.type === 'task') {
      updates.project_id = overData.projectId;
      updates.task_id = overData.taskId;
    }

    // 如果有更新，执行更新
    if (Object.keys(updates).length > 0) {
      try {
        await updateNotebook(draggedNotebookId, updates);

        // 自动展开目标层级
        if (updates.category) {
          setExpandedCategories(prev => new Set([...prev, updates.category]));
        }
        if (updates.project_id) {
          setExpandedProjects(prev => new Set([...prev, updates.project_id]));
        }
        if (updates.task_id) {
          setExpandedTasks(prev => new Set([...prev, updates.task_id]));
        }

        toast.success('记事本已移动');
        fetchNotebooks({});
      } catch (error) {
        console.error('Failed to update notebook:', error);
        toast.error('移动记事本失败');
      }
    }
  };

  const activeNotebook = activeId ? notebooks.find(n => n.id === activeId) : null;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-gray-400">加载中...</div>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="space-y-4">
        {categoriesLoading ? (
          <div className="text-center py-8 text-gray-500">
            加载记事本分类中...
          </div>
        ) : categories.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            未找到项目组，请先创建项目组
          </div>
        ) : (
          categories.map((category: any) => {
          const categoryData = categorizedData[category.id] || {
            notebooks: [],
            projects: [],
            tasksByProject: {},
            notebooksByProject: {},
            notebooksByTask: {},
            unassignedNotebooks: []
          };
          const {
            notebooks: categoryNotebooks,
            projects: categoryProjects,
            tasksByProject,
            notebooksByProject,
            notebooksByTask,
            unassignedNotebooks
          } = categoryData;
          const isExpanded = expandedCategories.has(category.id);

          return (
            <Card
              key={category.id}
              className={cn(
                "transition-all duration-200",
                "border-[#475569] bg-[#1e293b] hover:border-[#3b82f6]",
                isExpanded && "border-[#3b82f6]"
              )}
            >
              <CardHeader
                className="cursor-pointer select-none"
                onClick={() => toggleCategory(category.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 p-0 hover:bg-transparent"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleCategory(category.id);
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
                      {categoryNotebooks.length} 个记事本
                    </Badge>
                  </div>
                </div>
              </CardHeader>

              {isExpanded && (
                <CardContent className="border-t border-[#475569] p-4">
                  {/* 显示所有项目 - 即使没有记事本也要显示项目文件夹 */}
                  {categoryProjects && categoryProjects.length > 0 ? categoryProjects.map(project => {
                    const projectOnlyNotebooks = notebooksByProject[project.id] || [];
                    const projectTasks = tasksByProject[project.id] || [];

                    // 为每个项目创建任务记事本映射
                    const projectTaskNotebooks: Record<string, NotebookWithRelations[]> = {};
                    projectTasks.forEach(task => {
                      projectTaskNotebooks[task.id] = notebooksByTask[task.id] || [];
                    });

                    return (
                      <ProjectGroup
                        key={project.id}
                        project={project}
                        projectNotebooks={projectOnlyNotebooks}
                        taskNotebooks={projectTaskNotebooks}
                        tasks={projectTasks}
                        isExpanded={expandedProjects.has(project.id)}
                        onToggle={() => toggleProject(project.id)}
                        expandedTasks={expandedTasks}
                        toggleTask={toggleTask}
                        isDragOver={false}
                        onCreateNotebook={(projectId, taskId) => {
                          onCreateNotebook?.(category.id, projectId, taskId);
                        }}
                        onDeleteNotebook={handleNotebookDeleted}
                      />
                    );
                  }) : (
                    <div className="text-center py-4 text-gray-400">
                      <p className="text-sm">该分类下暂无项目</p>
                    </div>
                  )}

                  {/* 未分配到项目的记事本 */}
                  {unassignedNotebooks.length > 0 && (
                    <Card className="mb-3 bg-[#1e293b]/50 border-[#475569]/50">
                      <CardHeader className="py-2 px-3">
                        <div className="flex items-center gap-2">
                          <Folder className="h-5 w-5 text-gray-500" />
                          <h4 className="text-sm font-medium text-gray-300">未分配记事本</h4>
                          <Badge variant="secondary" className="text-xs">
                            {unassignedNotebooks.length}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 pb-3 px-3">
                        <div className="pl-4">
                          <SortableContext
                            items={unassignedNotebooks.map(n => n.id)}
                            strategy={verticalListSortingStrategy}
                          >
                            <div className="grid grid-cols-2 gap-2">
                              {unassignedNotebooks.map((notebook: any) => (
                                <DraggableNotebookCard key={notebook.id} notebook={notebook} onDelete={handleNotebookDeleted} />
                              ))}
                            </div>
                          </SortableContext>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {categoryNotebooks.length === 0 && (
                    <div className="text-center py-8">
                      <FolderOpen className="h-10 w-10 text-gray-500 mx-auto mb-3" />
                      <p className="text-gray-400 mb-3">该分类暂无记事本</p>
                      <Button
                        size="sm"
                        onClick={() => onCreateNotebook?.(category.id)}
                        className="bg-[#3b82f6] hover:bg-[#2563eb] text-white"
                      >
                        <Plus className="h-3 w-3 mr-1" />
                        在此分类创建记事本
                      </Button>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          );
        })
        )}
      </div>

      {/* 拖拽时的预览 */}
      <DragOverlay>
        {activeNotebook && (
          <Card className="bg-[#0f172a] border-[#3b82f6] shadow-2xl opacity-90">
            <CardHeader className="pb-3">
              <div className="text-white text-sm">
                {activeNotebook.title}
              </div>
            </CardHeader>
          </Card>
        )}
      </DragOverlay>
    </DndContext>
  );
}, (prevProps, nextProps) => {
  // ✅ 自定义比较函数,避免notebooks数组变化时的无效渲染
  // 比较notebooks数组引用 - zustand会在数据变化时提供新引用
  if (prevProps.notebooks !== nextProps.notebooks) {
    return false; // 需要重新渲染
  }

  // 比较onCreateNotebook回调引用
  if (prevProps.onCreateNotebook !== nextProps.onCreateNotebook) {
    return false; // 需要重新渲染
  }

  return true; // props相同,不需要重新渲染
});