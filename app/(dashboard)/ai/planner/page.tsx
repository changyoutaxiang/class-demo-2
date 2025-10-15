'use client';

import { usePlannerStore } from '@/lib/stores/ai-planner-store';
import { PlannerLayout } from '@/components/ai/planner/PlannerLayout';
import { ModeSelector } from '@/components/ai/planner/ModeSelector';
import { GuidedPanel } from '@/components/ai/planner/GuidedPanel';
import { OneShotPanel } from '@/components/ai/planner/OneShotPanel';
import { PreviewPanel } from '@/components/ai/planner/PreviewPanel';
import { Sparkles } from 'lucide-react';

/**
 * AI项目拆解助手页面
 *
 * 功能:
 * - 支持引导式输入(guided)和一次性输入(one-shot)两种模式
 * - 左侧面板: 输入和对话
 * - 右侧面板: 项目和任务预览
 */
export default function PlannerPage() {
  const { mode, stage } = usePlannerStore();

  return (
    <div className="h-full flex flex-col bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a]">
      {/* 页面头部 */}
      <div className="flex-shrink-0 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 shadow-lg">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">AI 项目拆解助手</h1>
            <p className="text-sm text-gray-400">
              通过AI智能对话,快速将项目想法拆解为可执行的任务计划
            </p>
          </div>
        </div>

        {/* 模式选择器 */}
        <ModeSelector />
      </div>

      {/* 主内容区 - 左右分栏布局 */}
      <div className="flex-1 min-h-0">
        <PlannerLayout
          leftPanel={
            mode === 'guided' ? (
              <GuidedPanel />
            ) : (
              <OneShotPanel />
            )
          }
          rightPanel={
            stage === 'preview' ? (
              <PreviewPanel />
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">
                <div className="text-center">
                  <Sparkles className="h-16 w-16 mx-auto mb-4 text-gray-600" />
                  <p className="text-lg">AI生成的项目计划将在这里展示</p>
                  <p className="text-sm mt-2">完成输入后点击"生成项目计划"</p>
                </div>
              </div>
            )
          }
        />
      </div>
    </div>
  );
}
