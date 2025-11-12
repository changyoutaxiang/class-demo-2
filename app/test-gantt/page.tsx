/**
 * 甘特图组件测试页面
 * 用于验证新简约甘特图组件的各种功能和视觉效果
 */

"use client";

import { GanttTestStories } from '@/components/kanban/GanttTestStories';

export default function TestGanttPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="container mx-auto p-6 space-y-8">
        <div className="text-center py-8">
          <h1 className="text-3xl font-bold text-slate-800 mb-2">甘特图组件测试页面</h1>
          <p className="text-slate-600">简约甘特图组件的功能和视觉效果验证</p>
        </div>

        <GanttTestStories />
      </div>
    </div>
  );
}

// 页面标题和描述（客户端组件中通过其他方式设置）