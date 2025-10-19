"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import {
  Sparkles,
  FileText,
  Folder,
  StickyNote,
  Wand2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { ContentType, QuickAnalyzeResponse, QuickAnalyzeSuccessResponse } from "@/types/quick-create";
import { MobileRedirectGuide } from "@/components/assistant/MobileRedirectGuide";

// 懒加载 AI 编辑器组件（739行代码）
const QuickCreateResultEditor = dynamic(
  () => import("@/components/ai/quick-create-result-editor").then(mod => ({ default: mod.QuickCreateResultEditor })),
  {
    loading: () => <div className="flex items-center justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>,
    ssr: false
  }
);

type PanelStage = "input" | "analyzing" | "result";

const MIN_INPUT_LENGTH = 5;
const MAX_INPUT_LENGTH = 2000;

const IS_MAC = typeof window !== "undefined" &&
  (navigator.userAgent.includes("Mac") || navigator.platform.includes("Mac"));

/**
 * AI智能助手页面 - 完整页面体验
 *
 * 原QuickCreatePanel功能的完整页面版本
 * 支持智能创建任务、项目、笔记等内容
 */
export default function AIAssistantPage() {
  const [stage, setStage] = useState<PanelStage>("input");
  const [selectedType, setSelectedType] = useState<ContentType>("auto");
  const [inputText, setInputText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<QuickAnalyzeSuccessResponse["data"] | null>(null);

  const typeConfigs = {
    auto: {
      icon: Sparkles,
      label: "智能创建",
      color: "text-purple-500",
      bgGradient: "from-purple-500 to-blue-500",
      placeholder: '描述你想要创建的内容,AI会自动识别类型...\n\n示例:\n• "明天要完成用户登录功能"\n• "新建一个电商网站项目"\n• "记录今天的会议要点"',
    },
    task: {
      icon: FileText,
      label: "创建任务",
      color: "text-blue-500",
      bgGradient: "from-blue-500 to-cyan-500",
      placeholder: '描述任务内容...\n\n示例:\n• "优化首页加载性能,目标从3s降低到1s以内"\n• "修复用户反馈的登录按钮失效问题"',
    },
    project: {
      icon: Folder,
      label: "创建项目",
      color: "text-green-500",
      bgGradient: "from-green-500 to-emerald-500",
      placeholder: '描述项目内容...\n\n示例:\n• "开发一个在线教育平台,支持视频直播和作业提交"\n• "重构现有的权限管理系统"',
    },
    note: {
      icon: StickyNote,
      label: "创建笔记",
      color: "text-yellow-500",
      bgGradient: "from-yellow-500 to-orange-500",
      placeholder: '写下笔记内容...\n\n示例:\n• "今天会议讨论了Q1的产品规划,重点是移动端优化"\n• "学习了React 19的新特性"',
    },
  };

  const currentConfig = typeConfigs[selectedType];
  const Icon = currentConfig.icon;

  const validateInput = (text: string): string | null => {
    const trimmedText = text.trim();

    if (!trimmedText) {
      return "请输入内容";
    }

    if (trimmedText.length < MIN_INPUT_LENGTH) {
      return `内容太短,至少需要 ${MIN_INPUT_LENGTH} 个字符`;
    }

    if (trimmedText.length > MAX_INPUT_LENGTH) {
      return `内容太长,最多 ${MAX_INPUT_LENGTH} 个字符`;
    }

    return null;
  };

  const handleAnalyze = async () => {
    const validationError = validateInput(inputText);
    if (validationError) {
      setError(validationError);
      return;
    }

    setStage("analyzing");
    setError(null);

    try {
      const response = await fetch("/api/ai/quick-analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: inputText.trim(),
          type: selectedType,
          context: {
            currentPage: window.location.pathname,
          },
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));

        let errorMessage = errorData.message || "AI分析失败";

        switch (response.status) {
          case 400:
            errorMessage = "输入内容格式有误,请检查后重试";
            break;
          case 401:
            errorMessage = "未授权访问,请先登录";
            break;
          case 429:
            errorMessage = "AI请求过于频繁,请稍后再试";
            break;
          case 500:
            errorMessage = "AI服务暂时不可用,请稍后再试";
            break;
        }

        throw new Error(errorMessage);
      }

      const data = await response.json() as QuickAnalyzeResponse;

      if (!data.success) {
        throw new Error(data.error || "AI分析失败");
      }

      setAnalysisResult(data.data);
      setStage("result");

      toast.success("AI分析完成!", {
        description: "请确认分析结果并保存",
      });

    } catch (err) {
      console.error("[AIAssistant] 分析失败:", err);
      const errorMessage = err instanceof Error ? err.message : "发生未知错误";
      setError(errorMessage);
      setStage("input");

      toast.error("分析失败", {
        description: errorMessage,
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleAnalyze();
    }
  };

  const handleRetry = () => {
    setStage("input");
    setError(null);
  };

  const handleSuccess = () => {
    setInputText("");
    setAnalysisResult(null);
    setStage("input");
    toast.success("创建成功!");
  };

  const isInputStage = stage === "input";
  const isAnalyzing = stage === "analyzing";
  const isResultStage = stage === "result";

  return (
    <div className="h-full flex flex-col bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a]">
      {/* 页面头部 */}
      <div className="flex-shrink-0 mb-4">
        {/* 移动端优化提示 */}
        <MobileRedirectGuide mode="banner" className="mb-4" />

        <div className="flex items-center gap-3 mb-2">
          <div className={`flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br ${currentConfig.bgGradient} shadow-lg`}>
            <Icon className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">AI 智能助手</h1>
            <p className="text-sm text-gray-400">通过自然语言快速创建任务、项目和笔记</p>
          </div>
        </div>
      </div>

      {/* 主内容区 */}
      <div className="flex-1 min-h-0">
        <Card className="h-full flex flex-col bg-[#1e293b]/80 backdrop-blur border-gray-700">
          <CardContent className="flex-1 flex flex-col p-6 overflow-hidden">
            {isInputStage && (
              <div className="flex flex-col h-full">
                {/* Tab 切换 */}
                <Tabs
                  value={selectedType}
                  onValueChange={(value) => setSelectedType(value as ContentType)}
                  className="flex-shrink-0 mb-4"
                >
                  <TabsList className="grid w-full grid-cols-4 bg-[#0f172a] border border-gray-700">
                    {Object.entries(typeConfigs).map(([key, config]) => {
                      const TabIcon = config.icon;
                      return (
                        <TabsTrigger
                          key={key}
                          value={key}
                          className="flex items-center gap-1.5 data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-blue-500"
                        >
                          <TabIcon className="h-4 w-4" />
                          <span className="hidden sm:inline">{config.label}</span>
                          <span className="sm:hidden">{config.label.replace("创建", "")}</span>
                        </TabsTrigger>
                      );
                    })}
                  </TabsList>
                </Tabs>

                {/* 输入区域 */}
                <div className="flex-1 flex flex-col min-h-0">
                  <Textarea
                    value={inputText}
                    onChange={(e) => {
                      setInputText(e.target.value);
                      if (error) setError(null);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder={currentConfig.placeholder}
                    className="flex-1 resize-none bg-[#0f172a] border-gray-700 text-white placeholder-gray-500 focus:border-purple-500"
                    aria-label={`${currentConfig.label}输入框`}
                    aria-invalid={!!error}
                  />
                  <div className="flex items-center justify-between text-xs text-muted-foreground mt-2">
                    <span>
                      提示: 按{" "}
                      <kbd className="px-1.5 py-0.5 border rounded bg-muted">
                        {IS_MAC ? "⌘" : "Ctrl"}
                      </kbd>
                      {" "}+{" "}
                      <kbd className="px-1.5 py-0.5 border rounded bg-muted">Enter</kbd>
                      {" "}快速提交
                    </span>
                    <span className={inputText.length > MAX_INPUT_LENGTH ? "text-destructive font-medium" : ""}>
                      {inputText.length} / {MAX_INPUT_LENGTH}
                    </span>
                  </div>
                </div>

                {/* 错误提示 */}
                {error && (
                  <Alert variant="destructive" className="mt-4">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                {/* 操作按钮 */}
                <div className="flex justify-end gap-2 mt-4">
                  <Button
                    variant="outline"
                    onClick={() => setInputText("")}
                    disabled={!inputText.trim()}
                  >
                    清空
                  </Button>
                  <Button
                    onClick={handleAnalyze}
                    disabled={!inputText.trim()}
                    className="bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600"
                  >
                    <Wand2 className="mr-2 h-4 w-4" />
                    AI分析
                  </Button>
                </div>
              </div>
            )}

            {isAnalyzing && (
              <div className="flex-1 flex items-center justify-center">
                <div className="rounded-lg border border-purple-200 bg-purple-50 dark:bg-purple-950/20 dark:border-purple-800 p-8 max-w-md w-full">
                  <div className="flex flex-col items-center gap-4 text-center">
                    <Loader2 className="h-12 w-12 animate-spin text-purple-500" />
                    <div>
                      <p className="font-medium text-lg text-purple-900 dark:text-purple-100">AI 正在分析中...</p>
                      <p className="mt-1 text-sm text-purple-600 dark:text-purple-400">
                        正在理解您的需求并生成结构化内容
                      </p>
                    </div>
                    <Progress value={undefined} className="w-full" />
                  </div>
                </div>
              </div>
            )}

            {isResultStage && analysisResult && (
              <div className="flex-1 overflow-auto">
                <QuickCreateResultEditor
                  type={analysisResult.type === "auto" ? ((analysisResult as any).content).detectedType : analysisResult.type}
                  data={analysisResult.type === "auto" ? ((analysisResult as any).content).data : analysisResult.content}
                  onCancel={handleRetry}
                  onSuccess={handleSuccess}
                  smartMatching={analysisResult.smartMatching}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
