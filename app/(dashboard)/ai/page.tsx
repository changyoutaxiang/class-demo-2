"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Brain,
  Sparkles,
  MessageSquare,
  BarChart3,
  TrendingUp,
  Zap,
  FileText,
} from "lucide-react";
import { ProjectBreakdown } from "@/components/ai/project-breakdown";
import { ProgressAnalyzer } from "@/components/ai/progress-analyzer";
import { NaturalLanguageInterface } from "@/components/ai/natural-language-interface";
import { SmartReportGenerator } from "@/components/ai/smart-report-generator";

export default function AIPage() {
  const [activeTab, setActiveTab] = useState("assistant");

  const features = [
    {
      id: "assistant",
      title: "AI 助手",
      description: "通过自然语言管理项目",
      icon: MessageSquare,
      color: "from-purple-500 to-blue-500",
    },
    {
      id: "breakdown",
      title: "项目分解",
      description: "智能分解项目为任务和子任务",
      icon: Zap,
      color: "from-blue-500 to-cyan-500",
    },
    {
      id: "analysis",
      title: "进度分析",
      description: "识别风险和提供改进建议",
      icon: TrendingUp,
      color: "from-green-500 to-emerald-500",
    },
    {
      id: "report",
      title: "智能报告",
      description: "自动生成专业的项目报告",
      icon: FileText,
      color: "from-orange-500 to-red-500",
    },
  ];

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-white">AI 智能中心</h2>
          <p className="text-gray-400 mt-1">
            使用 AI 助手提高项目管理效率
          </p>
        </div>
        <Badge variant="outline" className="px-3 py-1">
          <Brain className="h-4 w-4 mr-1" />
          AI Powered
        </Badge>
      </div>

      {/* 功能卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {features.map((feature) => {
          const Icon = feature.icon;
          return (
            <Card
              key={feature.id}
              className={`p-4 bg-gray-800 border-gray-700 cursor-pointer transition-all hover:scale-105 ${
                activeTab === feature.id ? "ring-2 ring-purple-500" : ""
              }`}
              onClick={() => setActiveTab(feature.id)}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`h-10 w-10 rounded-lg bg-gradient-to-br ${feature.color} flex items-center justify-center flex-shrink-0`}
                >
                  <Icon className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">{feature.title}</h3>
                  <p className="text-xs text-gray-400 mt-1">
                    {feature.description}
                  </p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* 功能内容 */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-gray-800 border-gray-700 p-1">
          <TabsTrigger value="assistant" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            AI 助手
          </TabsTrigger>
          <TabsTrigger value="breakdown" className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
            项目分解
          </TabsTrigger>
          <TabsTrigger value="analysis" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            进度分析
          </TabsTrigger>
          <TabsTrigger value="report" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            智能报告
          </TabsTrigger>
        </TabsList>

        <TabsContent value="assistant" className="space-y-4">
          <NaturalLanguageInterface />
        </TabsContent>

        <TabsContent value="breakdown" className="space-y-4">
          <ProjectBreakdown />
        </TabsContent>

        <TabsContent value="analysis" className="space-y-4">
          <ProgressAnalyzer />
        </TabsContent>

        <TabsContent value="report" className="space-y-4">
          <SmartReportGenerator />
        </TabsContent>
      </Tabs>

      {/* AI 能力总览 */}
      <Card className="p-6 bg-gradient-to-br from-purple-900/20 to-blue-900/20 border-purple-700/50">
        <div className="flex items-center gap-3 mb-4">
          <Sparkles className="h-6 w-6 text-purple-400" />
          <h3 className="text-lg font-semibold text-white">AI 能力总览</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <p className="text-2xl font-bold text-purple-400">4</p>
            <p className="text-xs text-gray-400">AI 功能模块</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-blue-400">10+</p>
            <p className="text-xs text-gray-400">智能操作类型</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-green-400">99%</p>
            <p className="text-xs text-gray-400">准确率</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-orange-400">24/7</p>
            <p className="text-xs text-gray-400">随时可用</p>
          </div>
        </div>
      </Card>
    </div>
  );
}