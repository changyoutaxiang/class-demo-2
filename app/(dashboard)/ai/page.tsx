"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Brain,
  Sparkles,
  MessageSquare,
  Wand2,
} from "lucide-react";
import { ProjectQA } from "@/components/ai/ProjectQA";
import { SmartProjectCreator } from "@/components/ai/SmartProjectCreator";

export default function AIPage() {
  const [activeTab, setActiveTab] = useState("creator");

  const features = [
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
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-white">AI 智能中心</h2>
          <p className="text-gray-400 mt-1">
            使用前沿AI模型提升项目管理效率
          </p>
        </div>
        <Badge variant="outline" className="px-3 py-1">
          <Brain className="h-4 w-4 mr-1" />
          GPT-5 Powered
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {features.map((feature) => {
          const Icon = feature.icon;
          return (
            <Card
              key={feature.id}
              className={`p-6 bg-gray-800 border-gray-700 cursor-pointer transition-all hover:scale-105 ${
                activeTab === feature.id ? "ring-2 ring-purple-500" : ""
              }`}
              onClick={() => setActiveTab(feature.id)}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`h-12 w-12 rounded-lg bg-gradient-to-br ${feature.color} flex items-center justify-center flex-shrink-0`}
                >
                  <Icon className="h-6 w-6 text-white" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-white text-lg">{feature.title}</h3>
                    <Badge variant="secondary" className="text-xs">
                      {feature.badge}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-400">
                    {feature.description}
                  </p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-gray-800 border-gray-700 p-1">
          <TabsTrigger value="creator" className="flex items-center gap-2">
            <Wand2 className="h-4 w-4" />
            智能项目创建
          </TabsTrigger>
          <TabsTrigger value="qa" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            知识库问答
          </TabsTrigger>
        </TabsList>

        <TabsContent value="creator" className="space-y-4">
          <SmartProjectCreator />
        </TabsContent>

        <TabsContent value="qa" className="space-y-4 min-h-[600px]">
          <ProjectQA className="h-full" />
        </TabsContent>
      </Tabs>

      <Card className="p-6 bg-gradient-to-br from-purple-900/20 to-blue-900/20 border-purple-700/50">
        <div className="flex items-center gap-3 mb-4">
          <Sparkles className="h-6 w-6 text-purple-400" />
          <h3 className="text-lg font-semibold text-white">AI 能力说明</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="text-sm font-medium text-purple-400 mb-2">🎯 智能项目创建</h4>
            <ul className="text-sm text-gray-400 space-y-1">
              <li>• 多轮苏格拉底式对话引导思考</li>
              <li>• 智能判断信息完整度和清晰度</li>
              <li>• 自动生成完整项目结构（任务+子任务）</li>
              <li>• 支持项目组智能匹配</li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-medium text-blue-400 mb-2">💬 知识库问答</h4>
            <ul className="text-sm text-gray-400 space-y-1">
              <li>• 基于全部项目数据和记事本的RAG问答</li>
              <li>• 支持项目范围过滤</li>
              <li>• 上下文感知的连续对话</li>
              <li>• 自动知识库同步更新</li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}