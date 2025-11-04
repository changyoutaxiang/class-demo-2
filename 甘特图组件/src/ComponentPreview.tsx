// import React, { useState, Component } from 'react';
// import { GanttChart } from './src/GanttChart';
// import { addDays, subDays } from 'date-fns';

// 类型定义
interface Task {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;
  progress: number;
  color: string;
  subtasks?: Task[];
}

// 暂时屏蔽甘特图组件导出，避免编译错误
/*
export function ComponentPreview() {
  const today = new Date();
  const initialTasks = [{
    id: '1',
    name: '项目规划',
    startDate: subDays(today, 10),
    endDate: subDays(today, 6),
    progress: 100,
    color: '#4f46e5',
    subtasks: [{
      id: '1-1',
      name: '需求分析',
      startDate: subDays(today, 10),
      endDate: subDays(today, 8),
      progress: 100,
      color: '#8b5cf6'
    }, {
      id: '1-2',
      name: '资源分配',
      startDate: subDays(today, 8),
      endDate: subDays(today, 6),
      progress: 100,
      color: '#8b5cf6'
    }]
  }, {
    id: '2',
    name: '设计阶段',
    startDate: subDays(today, 5),
    endDate: subDays(today, 2),
    progress: 80,
    color: '#0ea5e9',
    subtasks: [{
      id: '2-1',
      name: 'UI设计',
      startDate: subDays(today, 5),
      endDate: subDays(today, 3),
      progress: 100,
      color: '#06b6d4'
    }, {
      id: '2-2',
      name: '用户体验优化',
      startDate: subDays(today, 4),
      endDate: subDays(today, 2),
      progress: 60,
      color: '#06b6d4'
    }]
  }, {
    id: '3',
    name: '开发阶段',
    startDate: subDays(today, 2),
    endDate: addDays(today, 5),
    progress: 30,
    color: '#f97316',
    subtasks: [{
      id: '3-1',
      name: '前端开发',
      startDate: subDays(today, 2),
      endDate: addDays(today, 3),
      progress: 40,
      color: '#f59e0b'
    }, {
      id: '3-2',
      name: '后端开发',
      startDate: subDays(today, 1),
      endDate: addDays(today, 4),
      progress: 25,
      color: '#f59e0b'
    }, {
      id: '3-3',
      name: '数据库设计',
      startDate: today,
      endDate: addDays(today, 2),
      progress: 10,
      color: '#f59e0b'
    }]
  }, {
    id: '4',
    name: '测试阶段',
    startDate: addDays(today, 5),
    endDate: addDays(today, 8),
    progress: 0,
    color: '#10b981',
    subtasks: [{
      id: '4-1',
      name: '单元测试',
      startDate: addDays(today, 5),
      endDate: addDays(today, 6),
      progress: 0,
      color: '#14b8a6'
    }, {
      id: '4-2',
      name: '集成测试',
      startDate: addDays(today, 6),
      endDate: addDays(today, 7),
      progress: 0,
      color: '#14b8a6'
    }, {
      id: '4-3',
      name: '用户验收测试',
      startDate: addDays(today, 7),
      endDate: addDays(today, 8),
      progress: 0,
      color: '#14b8a6'
    }]
  }, {
    id: '5',
    name: '部署上线',
    startDate: addDays(today, 9),
    endDate: addDays(today, 10),
    progress: 0,
    color: '#ef4444'
  }];
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const handleTaskUpdate = (updatedTask: Task) => {
    const updateTaskInList = (taskList: Task[]): Task[] => {
      return taskList.map(task => {
        if (task.id === updatedTask.id) {
          return updatedTask;
        }
        if (task.subtasks) {
          return {
            ...task,
            subtasks: updateTaskInList(task.subtasks)
          };
        }
        return task;
      });
    };
    setTasks(updateTaskInList(tasks));
  };
  return <div className="p-6 bg-gray-100 min-h-screen">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">项目管理甘特图</h1>
        <div className="mb-8">
          <GanttChart tasks={tasks} onTaskUpdate={handleTaskUpdate} />
        </div>
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-medium mb-4">使用说明</h2>
          <ul className="space-y-2 text-sm text-gray-600">
            <li>• 任务可以通过拖拽调整位置</li>
            <li>• 任务两侧的手柄可以调整开始和结束日期</li>
            <li>• 点击任务旁边的箭头可以展开/折叠子任务</li>
            <li>• 使用右上角的+/-按钮可以放大/缩小时间轴</li>
            <li>• 红色竖线表示今天的日期</li>
            <li>• 任务进度条显示当前完成百分比</li>
          </ul>
        </div>
      </div>
    </div>;
}
*/