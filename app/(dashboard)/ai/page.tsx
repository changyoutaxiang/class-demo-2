"use client";
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Brain,
  MessageSquare,
  Wand2,
  MessagesSquare,
} from "lucide-react";
import { ProjectQA } from "@/components/ai/ProjectQA";
import { SmartProjectCreator } from "@/components/ai/SmartProjectCreator";
import { AIConversation } from "@/components/ai/AIConversation";
import { ErrorBoundary } from "@/components/ErrorBoundary";
export default function AIPage() {
  const [activeTab, setActiveTab] = useState("conversation");
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _features = [
    {
      id: "conversation",
      title: "AI对话助手",
      description: "智能对话，支持项目/任务上下文",
      icon: MessagesSquare,
      color: "from-green-500 to-blue-500",
      badge: "新功能",
    },
    {
      id: "creator",
      title: "智能项目创建",
      description: "通过自然对话创建完整项目结构",
      icon: Wand2,
      color: "from-purple-500 to-blue-500",
      badge: "核心功能",
    },
    {
      id: "qa",
      title: "知识库问答",
      description: "基于项目数据的智能问答助手",
      icon: MessageSquare,
      color: "from-blue-500 to-cyan-500",
      badge: "已完善",
    },
  ];
  return (
    <div className="flex flex-col h-full">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
        <TabsList className="bg-gray-800 border-gray-700 p-1">
          <TabsTrigger value="conversation" className="flex items-center gap-2">
            <MessagesSquare className="h-4 w-4" />
            AI对话助手
          </TabsTrigger>
          <TabsTrigger value="creator" className="flex items-center gap-2">
            <Wand2 className="h-4 w-4" />
            智能项目创建
          </TabsTrigger>
          <TabsTrigger value="qa" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            知识库问答
          </TabsTrigger>
        </TabsList>
        <TabsContent value="conversation" className="flex-1 h-full">
          <ErrorBoundary>
            <AIConversation />
          </ErrorBoundary>
        </TabsContent>
        <TabsContent value="creator" className="flex-1 h-full">
          <ErrorBoundary>
            <SmartProjectCreator />
          </ErrorBoundary>
        </TabsContent>
        <TabsContent value="qa" className="flex-1 h-full">
          <ErrorBoundary>
            <ProjectQA className="h-full" />
          </ErrorBoundary>
        </TabsContent>
      </Tabs>
    </div>
  );
}