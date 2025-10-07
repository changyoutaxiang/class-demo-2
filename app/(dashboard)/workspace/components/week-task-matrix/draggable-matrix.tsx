"use client";

/**
 * 可拖拽的艾森豪威尔矩阵 - 客户端组件
 *
 * 功能:
 * - 使用@dnd-kit实现拖拽
 * - 支持象限间移动任务
 * - 拖拽后更新任务的优先级和紧急性
 * - 时间范围筛选（1天/3天/7天）
 * - 项目组筛选
 */

import { useState, useMemo, useEffect } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from '@dnd-kit/core';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar, Filter, X } from 'lucide-react';
import { differenceInDays, parseISO } from 'date-fns';
import type { QuadrantTasks, TaskWithQuadrant, Quadrant } from '@/types/workspace';
import { MatrixTaskCard } from './matrix-task-card';
import { QuadrantDropzone } from './quadrant-dropzone';

interface DraggableMatrixProps {
  initialData: QuadrantTasks;
}

// 时间范围选项
type TimeRange = 1 | 3 | 7;

export function DraggableMatrix({ initialData }: DraggableMatrixProps) {
  const router = useRouter();
  const [tasks, setTasks] = useState<QuadrantTasks>(initialData);
  const [activeTask, setActiveTask] = useState<TaskWithQuadrant | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // 筛选状态
  const [timeRange, setTimeRange] = useState<TimeRange>(7); // 默认7天
  const [selectedProjectGroup, setSelectedProjectGroup] = useState<string | null>(null); // null = 全部

  // 同步 initialData 的变化到本地状态（处理刷新）
  useEffect(() => {
    setTasks(initialData);
  }, [initialData]);

  // 配置拖拽传感器
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 3, // 移动3px后才开始拖拽
      },
    })
  );

  // 拖拽开始
  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const taskId = active.id as string;
    console.log('🎯 拖拽开始:', taskId);

    // 找到被拖拽的任务
    for (const quadrant in tasks) {
      const task = tasks[quadrant as Quadrant].find((t) => t.id === taskId);
      if (task) {
        console.log('✅ 找到任务:', task.name);
        setActiveTask(task);
        break;
      }
    }
  };

  // 拖拽结束
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    console.log('🏁 拖拽结束:', { active: active.id, over: over?.id });
    setActiveTask(null);

    if (!over) {
      console.log('⚠️ 没有放置目标');
      return;
    }

    const taskId = active.id as string;
    const targetQuadrant = over.id as Quadrant;

    // 验证目标象限是否有效
    const validQuadrants: Quadrant[] = ['do-first', 'schedule', 'delegate', 'eliminate'];
    if (!validQuadrants.includes(targetQuadrant)) {
      console.log('⚠️ 无效的目标象限:', targetQuadrant);
      return;
    }

    console.log('✅ 有效的象限移动:', targetQuadrant);

    // 找到原始任务和象限
    let sourceQuadrant: Quadrant | null = null;
    let task: TaskWithQuadrant | null = null;

    for (const quadrant in tasks) {
      const foundTask = tasks[quadrant as Quadrant].find((t) => t.id === taskId);
      if (foundTask) {
        sourceQuadrant = quadrant as Quadrant;
        task = foundTask;
        break;
      }
    }

    if (!task || !sourceQuadrant || sourceQuadrant === targetQuadrant) {
      return;
    }

    // 乐观更新UI
    const newTasks = { ...tasks };
    newTasks[sourceQuadrant] = newTasks[sourceQuadrant].filter((t: any) => t.id !== taskId);
    newTasks[targetQuadrant] = [...newTasks[targetQuadrant], { ...task, quadrant: targetQuadrant }];
    setTasks(newTasks);

    // 更新数据库
    setIsUpdating(true);
    try {
      const response = await fetch('/api/tasks/update-quadrant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          quadrant: targetQuadrant,
        }),
      });

      if (!response.ok) {
        throw new Error('更新失败');
      }

      toast.success('任务已移动', {
        description: `已移动到${getQuadrantLabel(targetQuadrant)}`,
      });

      router.refresh();
    } catch (error) {
      // 回滚UI
      console.error('移动任务失败:', error);
      setTasks(tasks);
      toast.error('移动失败', {
        description: error instanceof Error ? error.message : '请稍后重试',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  // 获取象限标签
  const getQuadrantLabel = (quadrant: Quadrant) => {
    const labels = {
      'do-first': '重要且紧急',
      'schedule': '重要不紧急',
      'delegate': '不重要但紧急',
      'eliminate': '不重要不紧急',
    };
    return labels[quadrant];
  };

  // 获取所有项目组列表（去重）
  const projectGroups = useMemo(() => {
    const groups = new Map<string, string>();
    Object.values(tasks).forEach(taskList => {
      taskList.forEach((task: TaskWithQuadrant) => {
        if (task.project.groupName) {
          groups.set(task.project.groupName, task.project.groupName);
        }
      });
    });
    return Array.from(groups.values()).sort();
  }, [tasks]);

  // 根据筛选条件过滤任务
  const filteredTasks = useMemo<QuadrantTasks>(() => {
    const now = new Date();

    // 对每个象限的任务进行筛选
    const filterTaskList = (taskList: TaskWithQuadrant[]) => {
      return taskList.filter(task => {
        // 时间范围筛选：过期任务始终显示，未来任务根据时间范围筛选
        const daysUntilDue = differenceInDays(parseISO(task.dueDate), now);
        const withinTimeRange = daysUntilDue < 0 || daysUntilDue <= timeRange;

        // 项目组筛选
        const matchesProjectGroup = selectedProjectGroup === null ||
          task.project.groupName === selectedProjectGroup;

        return withinTimeRange && matchesProjectGroup;
      });
    };

    return {
      'do-first': filterTaskList(tasks['do-first']),
      'schedule': filterTaskList(tasks.schedule),
      'delegate': filterTaskList(tasks.delegate),
      'eliminate': filterTaskList(tasks.eliminate),
    };
  }, [tasks, timeRange, selectedProjectGroup]);

  const totalTasks = Object.values(filteredTasks).reduce((sum, taskList) => sum + taskList.length, 0);

  // 刷新数据的回调 - 支持乐观更新
  const handleUpdate = (completedTaskId?: string) => {
    // 如果提供了 taskId，立即从本地状态中移除（乐观更新）
    if (completedTaskId) {
      setTasks(prevTasks => {
        const newTasks = { ...prevTasks };
        // 从所有象限中移除已完成的任务
        (Object.keys(newTasks) as Quadrant[]).forEach(quadrant => {
          newTasks[quadrant] = newTasks[quadrant].filter(t => t.id !== completedTaskId);
        });
        return newTasks;
      });
    }

    // 同时触发服务器刷新（确保数据一致性）
    router.refresh();
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <section
        className="bg-[#1e293b] border border-[#475569] rounded-lg p-6"
        aria-labelledby="task-matrix-title"
      >
        {/* 模块标题和筛选 */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2
              id="task-matrix-title"
              className="text-xl font-semibold text-white flex items-center gap-2"
            >
              📊 艾森豪威尔矩阵
              <span className="text-sm text-gray-400 font-normal">
                (未来{timeRange}天 · {totalTasks} 个任务)
              </span>
              {isUpdating && (
                <span className="text-xs text-blue-400">更新中...</span>
              )}
            </h2>
          </div>

          {/* 筛选栏 */}
          <div className="flex flex-wrap items-center gap-3">
            {/* 时间范围筛选 */}
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-gray-400" />
              <span className="text-sm text-gray-400">时间范围：</span>
              <div className="flex gap-1">
                {([1, 3, 7] as TimeRange[]).map(days => (
                  <Button
                    key={days}
                    size="sm"
                    variant={timeRange === days ? "default" : "outline"}
                    className={`h-7 px-3 text-xs ${
                      timeRange === days
                        ? 'bg-blue-600 hover:bg-blue-700 text-white'
                        : 'border-[#475569] text-gray-300 hover:bg-[#475569]'
                    }`}
                    onClick={() => setTimeRange(days)}
                    aria-label={`显示未来${days}天的任务`}
                    aria-pressed={timeRange === days}
                  >
                    {days}天
                  </Button>
                ))}
              </div>
            </div>

            {/* 项目组筛选 */}
            {projectGroups.length > 0 && (
              <>
                <div className="h-4 w-px bg-[#475569]" />
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-gray-400" />
                  <span className="text-sm text-gray-400">项目组：</span>
                  <div className="flex flex-wrap gap-1">
                    <Button
                      size="sm"
                      variant={selectedProjectGroup === null ? "default" : "outline"}
                      className={`h-7 px-3 text-xs ${
                        selectedProjectGroup === null
                          ? 'bg-blue-600 hover:bg-blue-700 text-white'
                          : 'border-[#475569] text-gray-300 hover:bg-[#475569]'
                      }`}
                      onClick={() => setSelectedProjectGroup(null)}
                      aria-label="显示所有项目组"
                      aria-pressed={selectedProjectGroup === null}
                    >
                      全部
                    </Button>
                    {projectGroups.map(group => (
                      <Button
                        key={group}
                        size="sm"
                        variant={selectedProjectGroup === group ? "default" : "outline"}
                        className={`h-7 px-3 text-xs ${
                          selectedProjectGroup === group
                            ? 'bg-blue-600 hover:bg-blue-700 text-white'
                            : 'border-[#475569] text-gray-300 hover:bg-[#475569]'
                        }`}
                        onClick={() => setSelectedProjectGroup(group)}
                        aria-label={`筛选${group}项目组`}
                        aria-pressed={selectedProjectGroup === group}
                      >
                        {group}
                        {selectedProjectGroup === group && (
                          <X className="h-3 w-3 ml-1" aria-hidden="true" />
                        )}
                      </Button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* 筛选提示 */}
            {(timeRange !== 7 || selectedProjectGroup !== null) && (
              <Badge variant="secondary" className="text-xs">
                已筛选
              </Badge>
            )}
          </div>

          {/* 空状态提示 */}
          {totalTasks === 0 && Object.values(tasks).some(list => list.length > 0) && (
            <div className="mt-4 p-3 bg-yellow-900/20 border border-yellow-700 rounded-lg">
              <p className="text-yellow-200 text-sm">
                ⚠️ 当前筛选条件没有找到任务，尝试调整时间范围或项目组筛选
              </p>
            </div>
          )}

          {totalTasks === 0 && Object.values(tasks).every(list => list.length === 0) && (
            <div className="mt-4 p-3 bg-gray-800/50 border border-gray-700 rounded-lg">
              <p className="text-gray-400 text-sm">
                📝 暂无任务，去创建一些任务吧！
              </p>
            </div>
          )}

          <p className="text-sm text-gray-500 mt-3">
            基于重要性和紧急性管理任务优先级 · 可拖拽移动
          </p>
        </div>

        {/* 四象限网格 */}
        <div className="grid grid-cols-2 gap-4">
          <QuadrantDropzone
            quadrant="do-first"
            title="🔥 重要且紧急"
            description="立即处理"
            tasks={filteredTasks['do-first']}
            color="red"
            onUpdate={handleUpdate}
          />

          <QuadrantDropzone
            quadrant="schedule"
            title="📅 重要不紧急"
            description="安排时间"
            tasks={filteredTasks.schedule}
            color="blue"
            onUpdate={handleUpdate}
          />

          <QuadrantDropzone
            quadrant="delegate"
            title="⚡ 不重要但紧急"
            description="考虑委托"
            tasks={filteredTasks.delegate}
            color="yellow"
            onUpdate={handleUpdate}
          />

          <QuadrantDropzone
            quadrant="eliminate"
            title="📋 不重要不紧急"
            description="考虑取消"
            tasks={filteredTasks.eliminate}
            color="gray"
            onUpdate={handleUpdate}
          />
        </div>
      </section>

      {/* 拖拽预览 */}
      <DragOverlay>
        {activeTask ? (
          <div className="opacity-90 scale-105 rotate-2">
            <MatrixTaskCard task={activeTask} onUpdate={handleUpdate} isDragging />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
