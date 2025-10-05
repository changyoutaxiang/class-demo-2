"use client";

/**
 * 可拖拽的艾森豪威尔矩阵 - 客户端组件
 *
 * 功能:
 * - 使用@dnd-kit实现拖拽
 * - 支持象限间移动任务
 * - 拖拽后更新任务的优先级和紧急性
 */

import { useState } from 'react';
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
import type { QuadrantTasks, TaskWithQuadrant, Quadrant } from '@/types/workspace';
import { MatrixTaskCard } from './matrix-task-card';
import { QuadrantDropzone } from './quadrant-dropzone';

interface DraggableMatrixProps {
  initialData: QuadrantTasks;
}

export function DraggableMatrix({ initialData }: DraggableMatrixProps) {
  const router = useRouter();
  const [tasks, setTasks] = useState<QuadrantTasks>(initialData);
  const [activeTask, setActiveTask] = useState<TaskWithQuadrant | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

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
    newTasks[sourceQuadrant] = newTasks[sourceQuadrant].filter((t) => t.id !== taskId);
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
      setTasks(tasks);
      toast.error('移动失败', {
        description: '请稍后重试',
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

  const totalTasks = Object.values(tasks).reduce((sum, taskList) => sum + taskList.length, 0);

  // 刷新数据的回调
  const handleUpdate = () => {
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
        {/* 模块标题 */}
        <div className="mb-6">
          <h2
            id="task-matrix-title"
            className="text-xl font-semibold text-white flex items-center gap-2"
          >
            📊 艾森豪威尔矩阵
            <span className="text-sm text-gray-400 font-normal">
              (未来7天 · {totalTasks} 个任务)
            </span>
            {isUpdating && (
              <span className="text-xs text-blue-400">更新中...</span>
            )}
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            基于重要性和紧急性管理任务优先级 · 可拖拽移动
          </p>
        </div>

        {/* 四象限网格 */}
        <div className="grid grid-cols-2 gap-4">
          <QuadrantDropzone
            quadrant="do-first"
            title="🔥 重要且紧急"
            description="立即处理"
            tasks={tasks['do-first']}
            color="red"
            onUpdate={handleUpdate}
          />

          <QuadrantDropzone
            quadrant="schedule"
            title="📅 重要不紧急"
            description="安排时间"
            tasks={tasks.schedule}
            color="blue"
            onUpdate={handleUpdate}
          />

          <QuadrantDropzone
            quadrant="delegate"
            title="⚡ 不重要但紧急"
            description="考虑委托"
            tasks={tasks.delegate}
            color="yellow"
            onUpdate={handleUpdate}
          />

          <QuadrantDropzone
            quadrant="eliminate"
            title="📋 不重要不紧急"
            description="考虑取消"
            tasks={tasks.eliminate}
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
