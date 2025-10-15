'use client';

import { useState } from 'react';
import { usePlannerStore, useCanGenerate } from '@/lib/stores/ai-planner-store';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, Send, Sparkles, ArrowRight, AlertCircle } from 'lucide-react';
import { ProgressIndicator } from './ProgressIndicator';
import { ConversationView } from './ConversationView';

/**
 * 引导式输入面板
 *
 * 功能:
 * - 初始输入项目描述
 * - AI追问澄清(2-4个问题,最多3轮)
 * - 显示对话历史
 * - 质量评估展示
 * - 生成项目计划
 */
export function GuidedPanel() {
  const {
    stage,
    conversation,
    clarifyingQuestions,
    currentRound,
    maxRounds,
    error,
    isLoading,
    addMessage,
    answerQuestion,
    skipQuestion,
    startGeneration,
    setError,
  } = usePlannerStore();

  const canGenerate = useCanGenerate();

  const [inputText, setInputText] = useState('');

  // 处理初始输入
  const handleInitialSubmit = async () => {
    if (!inputText.trim()) {
      setError('请输入项目描述');
      return;
    }

    if (inputText.trim().length < 10) {
      setError('项目描述至少需要10个字符');
      return;
    }

    // 添加用户消息到对话历史
    addMessage({
      role: 'user',
      content: inputText.trim(),
      timestamp: new Date().toISOString(),
    });

    setInputText('');

    // TODO: 调用API获取澄清问题
    // 这里先模拟,等Phase 3实现API后替换
    console.log('[GuidedPanel] 初始输入已提交,等待API实现');
  };

  // 处理问题回答
  const handleAnswerSubmit = async () => {
    if (!inputText.trim()) {
      setError('请输入回答内容');
      return;
    }

    answerQuestion(inputText.trim());
    setInputText('');

    // TODO: 调用API获取下一轮问题或生成结果
    console.log('[GuidedPanel] 问题回答已提交,等待API实现');
  };

  // 处理跳过问题
  const handleSkipQuestion = (questionIndex: number) => {
    skipQuestion(questionIndex);
    // TODO: 可以选择直接进入下一轮或继续当前轮次
  };

  // 处理生成项目
  const handleGenerate = async () => {
    startGeneration();
    // TODO: 调用API生成项目计划
    console.log('[GuidedPanel] 开始生成项目计划,等待API实现');
  };

  // 渲染不同阶段的内容
  const renderContent = () => {
    // 初始输入阶段
    if (stage === 'input' && conversation.length === 0) {
      return (
        <div className="flex-1 flex flex-col p-6 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-white mb-2">
              描述你的项目想法
            </h3>
            <p className="text-sm text-gray-400">
              简单描述项目的目标和背景,AI会通过提问帮你完善细节
            </p>
          </div>

          <Textarea
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (error) setError(null);
            }}
            placeholder="例如: 我想做一个在线教育平台,支持视频直播和作业提交..."
            className="flex-1 resize-none bg-[#0f172a] border-gray-700 text-white placeholder-gray-500 focus:border-purple-500"
            rows={10}
          />

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Button
            onClick={handleInitialSubmit}
            disabled={isLoading || !inputText.trim()}
            className="w-full bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                AI分析中...
              </>
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                开始澄清
              </>
            )}
          </Button>
        </div>
      );
    }

    // 澄清问答阶段
    if (stage === 'clarifying') {
      return (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* 进度指示器 */}
          <div className="flex-shrink-0 p-4 border-b border-gray-700">
            <ProgressIndicator />
          </div>

          {/* 对话历史 */}
          <div className="flex-1 min-h-0">
            <ScrollArea className="h-full">
              <div className="p-4">
                <ConversationView />
              </div>
            </ScrollArea>
          </div>

          {/* 当前问题 */}
          {clarifyingQuestions.length > 0 && (
            <div className="flex-shrink-0 p-4 border-t border-gray-700 bg-[#0f172a]/50">
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <Sparkles className="h-5 w-5 text-purple-500 flex-shrink-0 mt-1" />
                  <div className="flex-1">
                    <p className="text-white font-medium mb-1">
                      {clarifyingQuestions[0].question}
                    </p>
                    <p className="text-xs text-gray-500">
                      {clarifyingQuestions[0].reasoning}
                    </p>
                  </div>
                </div>

                <Textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="输入你的回答..."
                  className="resize-none bg-[#0f172a] border-gray-700 text-white"
                  rows={3}
                />

                <div className="flex gap-2">
                  <Button
                    onClick={handleAnswerSubmit}
                    disabled={isLoading || !inputText.trim()}
                    className="flex-1 bg-gradient-to-r from-purple-500 to-blue-500"
                  >
                    {isLoading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
                    )}
                    提交回答
                  </Button>
                  <Button
                    onClick={() => handleSkipQuestion(0)}
                    variant="outline"
                    disabled={isLoading}
                  >
                    跳过
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* 生成按钮 */}
          {canGenerate && clarifyingQuestions.length === 0 && (
            <div className="flex-shrink-0 p-4 border-t border-gray-700 bg-[#0f172a]/50">
              <Button
                onClick={handleGenerate}
                className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
              >
                <ArrowRight className="mr-2 h-4 w-4" />
                生成项目计划
              </Button>
            </div>
          )}

          {error && (
            <div className="flex-shrink-0 p-4">
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            </div>
          )}
        </div>
      );
    }

    // 生成中阶段
    if (stage === 'generating') {
      return (
        <div className="flex-1 flex items-center justify-center p-6">
          <Card className="w-full max-w-md bg-purple-950/20 border-purple-800">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin" />
                AI正在生成项目计划...
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-400 text-sm">
                正在分析需求、拆解任务、评估风险...
              </p>
            </CardContent>
          </Card>
        </div>
      );
    }

    // 错误阶段
    if (stage === 'error') {
      return (
        <div className="flex-1 flex items-center justify-center p-6">
          <Alert variant="destructive" className="max-w-md">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error || '发生未知错误'}</AlertDescription>
          </Alert>
        </div>
      );
    }

    return null;
  };

  return <>{renderContent()}</>;
}
