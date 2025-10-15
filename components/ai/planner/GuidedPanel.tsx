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
import { fetchPlannerAPI } from '@/lib/utils/fetch-with-retry';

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
    setClarifyingQuestions,
    setResult,
    setStage,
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

    const userInput = inputText.trim();

    // 添加用户消息到对话历史
    addMessage({
      role: 'user',
      content: userInput,
      timestamp: new Date().toISOString(),
    });

    setInputText('');
    setStage('clarifying');

    try {
      // 调用API获取澄清问题（带重试机制）
      const data = await fetchPlannerAPI('clarify', {
        userInput,
        conversationHistory: conversation.map((msg) => ({
          role: msg.role,
          content: msg.content,
        })),
        currentRound,
      });

      // 添加AI生成的澄清问题
      setClarifyingQuestions(data.questions);

      const questionsText = data.questions
        .map((q: any, i: number) => `${i + 1}. ${q.question}`)
        .join('\n\n');

      addMessage({
        role: 'assistant',
        content: `我有一些问题想了解更多细节:\n\n${questionsText}\n\n请逐个回答这些问题,或点击"跳过"按钮。`,
        timestamp: new Date().toISOString(),
        metadata: { questionRound: currentRound },
      });
    } catch (error) {
      console.error('获取澄清问题失败:', error);
      setError(error instanceof Error ? error.message : '获取澄清问题失败');
    }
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

    try {
      // 获取用户的初始输入（对话历史中的第一条用户消息）
      const initialUserMessage = conversation.find((msg) => msg.role === 'user');
      if (!initialUserMessage) {
        throw new Error('找不到初始项目描述');
      }

      // 构建澄清问题的回答历史
      const clarifyingAnswers = clarifyingQuestions.map((q, index) => {
        // 从对话历史中找到对应的回答
        const answerMessage = conversation.find(
          (msg) =>
            msg.role === 'user' &&
            msg.content !== initialUserMessage.content &&
            msg.metadata?.questionRound === Math.floor(index / clarifyingQuestions.length) * currentRound
        );

        return {
          question: q.question,
          answer: answerMessage?.content || '（未回答）',
        };
      });

      // 调用API生成项目计划（带重试机制）
      const plannerResponse = await fetchPlannerAPI('generate', {
        userInput: initialUserMessage.content,
        conversationHistory: conversation.map((msg) => ({
          role: msg.role,
          content: msg.content,
        })),
        clarifyingAnswers,
      });

      // 保存生成的项目计划
      setResult(plannerResponse);
    } catch (error) {
      console.error('生成项目计划失败:', error);
      setError(error instanceof Error ? error.message : '生成项目计划失败');
    }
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
