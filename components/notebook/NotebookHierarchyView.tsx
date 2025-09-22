'use client';

import { useState, useEffect, useMemo } from 'react';
import { NOTEBOOK_CATEGORIES } from '@/lib/constants/notebook-categories';
import { NotebookWithRelations, NotebookCategory } from '@/types/notebook';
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
  Heart
} from 'lucide-react';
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
        className="drag-handle absolute left-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-3 w-3 text-gray-400" />
      </div>
      <CardHeader className="py-2 px-3 pl-7">
        <div className="flex items-start justify-between">
          <div className="space-y-1 flex-1">
            <div className="text-white text-sm font-medium">{notebook.title}</div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="favorite-button h-5 w-5 p-0 hover:bg-gray-700"
              onClick={handleToggleFavorite}
            >
              <Heart
                className={cn(
                  "h-3 w-3 transition-colors",
                  notebook.is_favorite ? "fill-red-500 text-red-500" : "text-gray-400 hover:text-red-500"
                )}
              />
            </Button>
            <FileText className="h-3 w-3 text-gray-400" />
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
      <CardContent className="pt-0 pb-2 px-3 pl-7">
        <div className="text-xs text-gray-400">
          更新于 {formatDistanceToNow(new Date(notebook.updated_at), {
            addSuffix: true,
            locale: zhCN,
          })}
        </div>
      </CardContent>
    </Card>
  );
}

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
              <div className="space-y-1">
                {notebooks.map((notebook) => (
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

// 项目分组组件
function ProjectGroup({
  project,
  notebooks,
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
  notebooks: NotebookWithRelations[];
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

  // 将记事本按任务分组
  const projectNotebooks = notebooks.filter(n => !n.task_id);
  const taskNotebooks = notebooks.filter(n => n.task_id);

  const getTaskNotebooks = (taskId: string) => {
    return taskNotebooks.filter(n => n.task_id === taskId);
  };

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
              {notebooks.length} 个记事本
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
              <div className="pl-4 space-y-1">
                <SortableContext
                  items={projectNotebooks.map(n => n.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {projectNotebooks.map((notebook) => (
                    <DraggableNotebookCard key={notebook.id} notebook={notebook} onDelete={onDeleteNotebook} />
                  ))}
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

          {/* 空状态 */}
          {notebooks.length === 0 && (
            <div className={cn(
              "text-center py-6 border-2 border-dashed rounded-lg",
              (isOver || isDragOver) ? "border-[#3b82f6] bg-[#3b82f6]/10" : "border-gray-600"
            )}>
              <FolderOpen className="h-8 w-8 text-gray-500 mx-auto mb-2" />
              <p className="text-sm text-gray-400">
                {(isOver || isDragOver) ? "松开以添加到此项目" : "该项目暂无记事本"}
              </p>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

export function NotebookHierarchyView({
  notebooks,
  onCreateNotebook
}: NotebookHierarchyViewProps) {
  const router = useRouter();
  const { updateNotebook, fetchNotebooks } = useNotebookStore();

  // 删除后的回调，刷新数据
  const handleNotebookDeleted = () => {
    fetchNotebooks({});
  };
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  // 获取项目和任务数据
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchHierarchyData = async () => {
      try {
        // 先检查缓存
        const cachedProjects = hierarchyCache.get<Project[]>('projects');
        const cachedTasks = hierarchyCache.get<Task[]>('tasks');

        if (cachedProjects && cachedTasks) {
          // 如果有缓存，立即使用缓存数据
          setProjects(cachedProjects);
          setTasks(cachedTasks);
          setIsLoading(false);

          // 在后台静默更新数据
          Promise.all([
            fetch('/api/projects').then(res => res.ok ? res.json() : null),
            fetch('/api/tasks').then(res => res.ok ? res.json() : null)
          ]).then(([projectsData, tasksData]) => {
            if (projectsData) {
              const projectsList = projectsData.data || projectsData;
              const validProjects = Array.isArray(projectsList) ? projectsList : [];
              setProjects(validProjects);
              hierarchyCache.set('projects', validProjects, 10 * 60 * 1000); // 10分钟缓存
            }
            if (tasksData) {
              const tasksList = tasksData.data || tasksData;
              const validTasks = Array.isArray(tasksList) ? tasksList : [];
              setTasks(validTasks);
              hierarchyCache.set('tasks', validTasks, 10 * 60 * 1000); // 10分钟缓存
            }
          }).catch(console.error);

          return;
        }

        // 如果没有缓存，并行加载数据
        const [projectsRes, tasksRes] = await Promise.all([
          fetch('/api/projects'),
          fetch('/api/tasks')
        ]);

        const [projectsData, tasksData] = await Promise.all([
          projectsRes.ok ? projectsRes.json() : null,
          tasksRes.ok ? tasksRes.json() : null
        ]);

        if (projectsData) {
          const projectsList = projectsData.data || projectsData;
          const validProjects = Array.isArray(projectsList) ? projectsList : [];
          setProjects(validProjects);
          hierarchyCache.set('projects', validProjects, 10 * 60 * 1000); // 10分钟缓存
        } else {
          setProjects([]);
        }

        if (tasksData) {
          const tasksList = tasksData.data || tasksData;
          const validTasks = Array.isArray(tasksList) ? tasksList : [];
          setTasks(validTasks);
          hierarchyCache.set('tasks', validTasks, 10 * 60 * 1000); // 10分钟缓存
        } else {
          setTasks([]);
        }
      } catch (error) {
        console.error('Failed to fetch hierarchy data:', error);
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
  const projectGroupMapping: Record<string, string> = useMemo(() => ({
    'ai-training': '0e4ac155-0274-4d7b-b7e5-0875949a112a',
    'team-building': 'c9295761-72de-49d5-b417-f12811c428c2',
    'fsd-atomic': '7e46112c-ca09-451a-a74c-890e3ecbbbf7',
    'fsd-infrastructure': 'cf140996-0364-4d9b-85fb-07a8962f6313',
    'daily-project': '5'  // 需要确认这个ID
  }), []);

  // 预先计算所有分类的数据，减少重复计算
  const categorizedData = useMemo(() => {
    const result: Record<string, {
      notebooks: NotebookWithRelations[];
      projects: Project[];
      tasksByProject: Record<string, Task[]>;
    }> = {};

    NOTEBOOK_CATEGORIES.forEach(category => {
      const categoryNotebooks = notebooks.filter(n => n.category === category.id);
      const projectGroupId = projectGroupMapping[category.id];
      const categoryProjects = projectGroupId && Array.isArray(projects)
        ? projects.filter(p => p.project_group_id === projectGroupId)
        : [];

      const tasksByProject: Record<string, Task[]> = {};
      categoryProjects.forEach(project => {
        tasksByProject[project.id] = tasks.filter(t => t.project_id === project.id);
      });

      result[category.id] = {
        notebooks: categoryNotebooks,
        projects: categoryProjects,
        tasksByProject
      };
    });

    return result;
  }, [notebooks, projects, tasks, projectGroupMapping]);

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
    const overData = over.data.current as any;

    // 找到被拖动的记事本
    const draggedNotebook = notebooks.find(n => n.id === draggedNotebookId);
    if (!draggedNotebook) return;

    let updates: any = {};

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
        {NOTEBOOK_CATEGORIES.map((category) => {
          const categoryData = categorizedData[category.id] || {
            notebooks: [],
            projects: [],
            tasksByProject: {}
          };
          const { notebooks: categoryNotebooks, projects: categoryProjects, tasksByProject } = categoryData;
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
                  {categoryProjects && categoryProjects.length > 0 && categoryProjects.map(project => {
                    const projectNotebooks = categoryNotebooks.filter(n => n.project_id === project.id);
                    const projectTasks = tasksByProject[project.id] || [];

                    // 显示所有有记事本的项目
                    if (projectNotebooks.length === 0) return null;

                    return (
                      <ProjectGroup
                        key={project.id}
                        project={project}
                        notebooks={projectNotebooks}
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
                  })}

                  {/* 显示所有关联到项目但不在上述项目中的记事本 */}
                  {categoryNotebooks.filter(n => n.project_id && !categoryProjects.some(p => p.id === n.project_id)).length > 0 && (
                    <Card className="mb-3 bg-[#1e293b]/50 border-[#475569]/50">
                      <CardHeader className="py-2 px-3">
                        <div className="flex items-center gap-2">
                          <Folder className="h-5 w-5 text-orange-500" />
                          <h4 className="text-sm font-medium text-gray-300">其他关联项目</h4>
                          <Badge variant="secondary" className="text-xs">
                            {categoryNotebooks.filter(n => n.project_id && !categoryProjects.some(p => p.id === n.project_id)).length}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 pb-3 px-3">
                        <div className="pl-4 space-y-1">
                          {categoryNotebooks
                            .filter(n => n.project_id && !categoryProjects.some(p => p.id === n.project_id))
                            .map((notebook) => (
                              <DraggableNotebookCard key={notebook.id} notebook={notebook} onDelete={handleNotebookDeleted} />
                            ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* 无项目关联的记事本 */}
                  {categoryNotebooks.filter(n => !n.project_id).length > 0 && (
                    <Card className="mb-3 bg-[#1e293b]/50 border-[#475569]/50">
                      <CardHeader className="py-2 px-3">
                        <div className="flex items-center gap-2">
                          <Folder className="h-5 w-5 text-gray-500" />
                          <h4 className="text-sm font-medium text-gray-300">未关联项目</h4>
                          <Badge variant="secondary" className="text-xs">
                            {categoryNotebooks.filter(n => !n.project_id).length}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 pb-3 px-3">
                        <div className="pl-4 space-y-1">
                          {categoryNotebooks
                            .filter(n => !n.project_id)
                            .map((notebook) => (
                              <DraggableNotebookCard key={notebook.id} notebook={notebook} onDelete={handleNotebookDeleted} />
                            ))}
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
        })}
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
}