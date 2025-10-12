"use client";
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  MessageSquare,
  Wand2,
  MessagesSquare,
  Sparkles,
} from "lucide-react";
import { ProjectQA } from "@/components/ai/ProjectQA";
import { SmartProjectCreator } from "@/components/ai/SmartProjectCreator";
import { AIConversation } from "@/components/ai/AIConversation";
import { ErrorBoundary } from "@/components/ErrorBoundary";

/**
 * AI中心页面 - 完整页面体验
 *
 * 包含三大AI功能模块:
 * - AI对话助手: 多轮对话,支持上下文
 * - 智能项目创建: 自然语言生成项目结构
 * - 知识库问答: 基于项目数据的智能问答
 */
export default function AIPage() {
  const [activeTab, setActiveTab] = useState("conversation");

  return (
    <div className="h-full flex flex-col bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a]">
      {/* 页面头部 */}
      <div className="flex-shrink-0 mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 shadow-lg">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">AI 智能中心</h1>
            <p className="text-sm text-gray-400">让AI成为您的项目管理助手</p>
          </div>
        </div>
      </div>

      {/* Tabs 内容区 - 全屏布局 */}
      <div className="flex-1 min-h-0">
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="h-full flex flex-col"
        >
          {/* Tab 切换按钮 */}
          <TabsList className="flex-shrink-0 bg-[#1e293b]/80 backdrop-blur border border-gray-700 p-1.5 mb-4 shadow-xl">
            <TabsTrigger
              value="conversation"
              className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-500 data-[state=active]:to-blue-500"
            >
              <MessagesSquare className="h-4 w-4" />
              <span className="hidden sm:inline">AI对话助手</span>
              <span className="sm:hidden">对话</span>
            </TabsTrigger>
            <TabsTrigger
              value="creator"
              className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-blue-500"
            >
              <Wand2 className="h-4 w-4" />
              <span className="hidden sm:inline">智能项目创建</span>
              <span className="sm:hidden">创建</span>
            </TabsTrigger>
            <TabsTrigger
              value="qa"
              className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-cyan-500"
            >
              <MessageSquare className="h-4 w-4" />
              <span className="hidden sm:inline">知识库问答</span>
              <span className="sm:hidden">问答</span>
            </TabsTrigger>
          </TabsList>

          {/* Tab 内容区 - 占满剩余空间 */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <TabsContent
              value="conversation"
              className="h-full m-0 data-[state=inactive]:hidden"
            >
              <ErrorBoundary>
                <AIConversation />
              </ErrorBoundary>
            </TabsContent>

            <TabsContent
              value="creator"
              className="h-full m-0 data-[state=inactive]:hidden"
            >
              <ErrorBoundary>
                <SmartProjectCreator />
              </ErrorBoundary>
            </TabsContent>

            <TabsContent
              value="qa"
              className="h-full m-0 data-[state=inactive]:hidden"
            >
              <ErrorBoundary>
                <ProjectQA className="h-full" />
              </ErrorBoundary>
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}