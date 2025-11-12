/**
 * 甘特图组件测试用例
 * 用于验证不同任务状态和优先级组合的可视化效果
 */

import React from 'react';
import { SimpleGanttChart } from './SimpleGanttChart';
import { GanttTask } from '@/lib/utils/gantt-time-utils';

// 测试用例数据
const testTasks: GanttTask[] = [
  // 基础状态测试
  {
    id: '1',
    name: '待办任务 - 普通优先级',
    start_date: '2025-11-01',
    due_date: '2025-11-15',
    status: 'todo',
    progress: 0
  },
  {
    id: '2',
    name: '进行中任务 - 普通优先级',
    start_date: '2025-11-05',
    due_date: '2025-11-20',
    status: 'in_progress',
    progress: 45
  },
  {
    id: '3',
    name: '已完成任务 - 普通优先级',
    start_date: '2025-10-20',
    due_date: '2025-11-10',
    status: 'done',
    progress: 100
  },
  {
    id: '4',
    name: '阻塞任务 - 普通优先级',
    start_date: '2025-11-10',
    due_date: '2025-11-25',
    status: 'blocked',
    progress: 20
  },

  // 优先级测试
  {
    id: '5',
    name: '待办任务 - 紧急优先级',
    start_date: '2025-11-08',
    due_date: '2025-11-12',
    status: 'todo',
    progress: 0,
    priority: 'urgent'
  },
  {
    id: '6',
    name: '进行中任务 - 高优先级',
    start_date: '2025-11-12',
    due_date: '2025-11-18',
    status: 'in_progress',
    progress: 60,
    priority: 'high'
  },
  {
    id: '7',
    name: '已完成任务 - 紧急优先级',
    start_date: '2025-11-01',
    due_date: '2025-11-08',
    status: 'done',
    progress: 100,
    priority: 'urgent'
  },

  // 复杂场景测试
  {
    id: '8',
    name: '阻塞任务 - 高优先级',
    start_date: '2025-11-15',
    due_date: '2025-11-30',
    status: 'blocked',
    progress: 10,
    priority: 'high'
  },
  {
    id: '9',
    name: '待办任务 - 高优先级 - 长周期',
    start_date: '2025-11-01',
    due_date: '2025-12-15',
    status: 'todo',
    progress: 0,
    priority: 'high'
  },
  {
    id: '10',
    name: '进行中任务 - 紧急优先级 - 短周期',
    start_date: '2025-11-20',
    due_date: '2025-11-22',
    status: 'in_progress',
    progress: 30,
    priority: 'urgent'
  }
];

interface GanttTestStoriesProps {
  title?: string;
  tasks?: GanttTask[];
}

/**
 * 甘特图测试故事组件
 * 展示各种任务状态和优先级组合的可视化效果
 */
export function GanttTestStories({ title = "甘特图组件测试", tasks = testTasks }: GanttTestStoriesProps) {
  const handleTaskClick = (task: GanttTask) => {
    console.log('点击任务:', task);
    alert(`点击了任务: ${task.name}\n状态: ${task.status}\n优先级: ${task.priority || '普通'}`);
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow-sm border border-slate-200">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-slate-800 mb-2">{title}</h2>
        <p className="text-sm text-slate-600">
          测试不同任务状态和优先级组合的可视化效果
        </p>
      </div>

      <div className="mb-6">
        <h3 className="text-lg font-medium text-slate-700 mb-3">图例说明</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-blue-400"></div>
            <span>待办 (todo)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-green-500"></div>
            <span>进行中 (in_progress)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-slate-500"></div>
            <span>已完成 (done)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-red-500"></div>
            <span>阻塞 (blocked)</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm mt-3">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-blue-400 border-l-2 border-red-600"></div>
            <span>紧急优先级 (左侧红边框)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-blue-400" style={{
              background: 'linear-gradient(to bottom, #f59e0b 0%, #f59e0b 2px, #60a5fa 2px)'
            }}></div>
            <span>高优先级 (顶部橙色条纹)</span>
          </div>
        </div>
      </div>

      <div className="border border-slate-200 rounded-lg overflow-hidden">
        <SimpleGanttChart
          tasks={tasks}
          onTaskClick={handleTaskClick}
          maxHeight={600}
        />
      </div>

      <div className="mt-6 text-xs text-slate-500">
        <p>💡 提示：悬停查看详情，点击任务查看完整信息</p>
      </div>
    </div>
  );
}

/**
 * 测试不同场景下的甘特图表现
 */
export function GanttScenarioTests() {
  const scenarios = [
    {
      title: "空数据测试",
      tasks: [],
      description: "验证空数据时的友好提示"
    },
    {
      title: "单任务测试",
      tasks: [testTasks[0]],
      description: "验证单个任务的显示效果"
    },
    {
      title: "大量任务测试",
      tasks: Array.from({ length: 30 }, (_, i) => ({
        id: `bulk-${i}`,
        name: `批量任务 ${i + 1}`,
        start_date: new Date(2025, 10, 1 + i * 2).toISOString().split('T')[0],
        due_date: new Date(2025, 10, 5 + i * 2).toISOString().split('T')[0],
        status: ['todo', 'in_progress', 'done', 'blocked'][i % 4] as any,
        progress: Math.floor(Math.random() * 100),
        priority: ['low', 'medium', 'high', 'urgent'][Math.floor(Math.random() * 4)] as any
      })),
      description: "验证虚拟滚动和性能表现"
    }
  ];

  return (
    <div className="space-y-8">
      {scenarios.map((scenario, index) => (
        <div key={index}>
          <h3 className="text-lg font-medium text-slate-700 mb-2">{scenario.title}</h3>
          <p className="text-sm text-slate-600 mb-4">{scenario.description}</p>
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <SimpleGanttChart tasks={scenario.tasks} />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * 完整的甘特图测试页面
 */
export function GanttTestPage() {
  return (
    <div className="container mx-auto p-6 space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-slate-800 mb-2">甘特图组件测试</h1>
        <p className="text-slate-600">简约甘特图组件的功能和视觉效果验证</p>
      </div>

      <GanttTestStories />

      <div className="border-t border-slate-200 my-8"></div>

      <h2 className="text-2xl font-semibold text-slate-800 mb-4">场景测试</h2>
      <GanttScenarioTests />
    </div>
  );
}

// 导出给外部测试使用
export { testTasks };