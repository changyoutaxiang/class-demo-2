'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Send, Loader2, CheckCircle, AlertCircle, Clock, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ChatMessage } from '@/components/ai/dialogue/ChatMessage';
import { QualityIndicators } from '@/components/ai/dialogue/QualityIndicators';
import type { AssistantState, AssistantActions, AssistantRefs } from './AssistantContainer';
import { getDecisionBadgeConfig } from './AssistantContainer';

/**
 * 桌面端 AI 助手视图
 *
 * 职责：
 * - 渲染桌面端完整的对话界面
 * - 双栏布局：消息区 + 质量指标侧边栏
 * - 响应式设计（>768px）
 *
 * 特性：
 * - 大屏幕双栏布局
 * - 完整的质量指标展示
 * - 建议问题快捷选择
 * - 项目生成按钮
 */

interface DesktopViewProps {
  state: AssistantState;
  actions: AssistantActions;
  refs: AssistantRefs;
  className?: string;
}

export function DesktopView({ state, actions, refs, className }: DesktopViewProps) {
  const {
    messages,
    inputValue,
    isLoading,
    currentResponse,
    error,
    lastFailedMessage,
    progressPercentage,
  } = state;

  const {
    sendMessage,
    setInputValue,
    retryLastMessage,
    generateProject,
  } = actions;

  const { messagesEndRef, textareaRef } = refs;

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const getDecisionBadge = (decision: string) => {
    // 类型守卫：确保 decision 是有效值
    const validDecision = ['ready', 'pause', 'continue'].includes(decision)
      ? (decision as 'ready' | 'pause' | 'continue')
      : 'continue'; // 默认值

    const config = getDecisionBadgeConfig(validDecision);
    const iconMap = {
      CheckCircle,
      Clock,
      AlertCircle,
    } as const;
    const IconComponent = iconMap[config.icon as keyof typeof iconMap];

    return (
      <Badge className={config.className}>
        <IconComponent className="h-3 w-3 mr-1" />
        {config.label}
      </Badge>
    );
  };

  return (
    <div className={cn('flex gap-6 h-full min-h-[700px]', className)}>
      {/* 左侧：消息区域 */}
      <div className="flex-1 flex flex-col min-h-0 max-w-[calc(100%-21rem)]">
        <Card className="flex-1 bg-gray-900 border-gray-700 flex flex-col h-full">
          <CardContent className="flex-1 flex flex-col p-6 min-h-0">
            {/* 消息列表 */}
            <div className="flex-1 overflow-y-auto mb-4 space-y-2 min-h-0">
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-center p-8">
                  <Sparkles className="h-16 w-16 text-purple-500 mb-4" />
                  <h3 className="text-xl font-semibold text-white mb-2">
                    开始创建你的项目
                  </h3>
                  <p className="text-gray-400 max-w-md">
                    告诉我你的项目想法，我会通过几轮对话帮你完善细节，
                    然后自动生成完整的项目结构。
                  </p>
                </div>
              )}

              {messages.map((message, index) => (
                <ChatMessage
                  key={`${message.role}-${index}`}
                  message={message}
                  isLatest={index === messages.length - 1}
                />
              ))}

              {isLoading && (
                <div className="flex items-center gap-2 text-gray-400 ml-12">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">AI正在思考...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* 错误提示 */}
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <div className="flex items-center justify-between">
                    <span>{error}</span>
                    {lastFailedMessage && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={retryLastMessage}
                        disabled={isLoading}
                        className="ml-4"
                      >
                        重试
                      </Button>
                    )}
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {/* 建议问题 */}
            {currentResponse?.suggestedQuestions && currentResponse.suggestedQuestions.length > 0 && (
              <div className="mb-4">
                <p className="text-sm text-gray-400 mb-2">💡 快速选择：</p>
                <div className="flex flex-wrap gap-2">
                  {currentResponse.suggestedQuestions.map((question, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      size="sm"
                      className="text-xs bg-gray-800 hover:bg-gray-700 border-gray-600"
                      onClick={() => {
                        setInputValue(question);
                        (textareaRef.current as HTMLTextAreaElement)?.focus();
                      }}
                    >
                      {question}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* 输入框 + 发送按钮 */}
            <div className="flex gap-2">
              <Textarea
                ref={textareaRef as React.RefObject<HTMLTextAreaElement>}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder={
                  messages.length === 0
                    ? '描述你的项目想法...'
                    : '继续描述项目细节，或回答AI的问题...'
                }
                className="flex-1 min-h-[60px] max-h-[120px] bg-gray-800 border-gray-700 text-white resize-none"
                disabled={isLoading}
              />
              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => sendMessage()}
                  disabled={!inputValue.trim() || isLoading}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
                {currentResponse?.canGenerateProject && (
                  <Button
                    onClick={generateProject}
                    variant="outline"
                    className="bg-green-600 hover:bg-green-700 border-green-500 text-white"
                  >
                    <Sparkles className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 右侧：质量指标侧边栏 */}
      <div className="w-80 flex-shrink-0 flex flex-col gap-4 max-h-full overflow-y-auto">
        {currentResponse && (
          <>
            {/* 质量指标 */}
            <QualityIndicators
              quality={currentResponse.quality}
              progressPercentage={progressPercentage}
            />

            {/* 对话状态 */}
            <Card className="bg-gray-800 border-gray-700">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-white">对话状态</span>
                  {getDecisionBadge(currentResponse.terminationAnalysis.decision)}
                </div>

                {/* 准备就绪：显示生成项目按钮 */}
                {currentResponse.terminationAnalysis.decision === 'ready' && (
                  <Button
                    onClick={generateProject}
                    className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    生成项目
                  </Button>
                )}

                {/* 继续完善：显示质量差距 */}
                {currentResponse.terminationAnalysis.decision === 'continue' && (
                  <div className="text-xs text-gray-400 space-y-2">
                    <p>还有一些细节需要完善：</p>
                    {currentResponse.terminationAnalysis.qualityGaps?.slice(0, 2).map((gap: any) => (
                      <div key={gap.dimension} className="flex items-center justify-between">
                        <span className="capitalize">{gap.dimension}</span>
                        <span className="text-gray-500">
                          {gap.currentScore}/{gap.targetScore}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
