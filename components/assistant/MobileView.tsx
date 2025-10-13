'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Sparkles, Menu, Send, Loader2, AlertCircle, X, CheckCircle, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AssistantState, AssistantActions, AssistantRefs } from './AssistantContainer';
import type { ConversationMessage } from '@/types/ai-dialogue';
import { Badge } from '@/components/ui/badge';
import { getDecisionBadgeConfig } from './AssistantContainer';

/**
 * 移动端 AI 助手视图
 *
 * 职责：
 * - 渲染移动端优化的对话界面
 * - 单列布局，全屏体验
 * - 触控优化，安全区域适配
 *
 * 特性：
 * - 固定顶部工具栏 + 固定底部输入框
 * - 可滚动消息区域
 * - 下拉菜单显示质量指标
 * - 建议问题快捷选择
 * - 大触控目标（44px 最小）
 */

interface MobileViewProps {
  state: AssistantState;
  actions: AssistantActions;
  refs: AssistantRefs;
  className?: string;
}

export function MobileView({ state, actions, refs, className }: MobileViewProps) {
  const {
    messages,
    inputValue,
    isLoading,
    currentResponse,
    error,
    lastFailedMessage,
    progressPercentage,
    canGenerateProject,
  } = state;

  const {
    sendMessage,
    setInputValue,
    retryLastMessage,
    generateProject,
  } = actions;

  const { messagesEndRef, textareaRef } = refs;

  const [menuOpen, setMenuOpen] = useState(false);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    // 移动端不使用 Enter 发送（防止误触）
    // 只提供按钮点击发送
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
      <Badge className={cn('text-xs', config.className)}>
        <IconComponent className="h-3 w-3 mr-1" />
        {config.label}
      </Badge>
    );
  };

  return (
    <div className={cn('h-full w-full flex flex-col', className)}>
      {/* ==================== 顶部工具栏 ==================== */}
      <header className="mobile-header mobile-header-safe mobile-no-zoom">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-purple-500" />
          <h1 className="text-lg font-semibold text-white">AI 助手</h1>
        </div>

        <div className="flex items-center gap-2">
          {/* 项目生成按钮（只在可用时显示）*/}
          {canGenerateProject && (
            <Button
              onClick={generateProject}
              size="sm"
              className="h-9 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
            >
              <Sparkles className="h-4 w-4 mr-1" />
              生成
            </Button>
          )}

          {/* 菜单按钮 */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="菜单"
            className="h-9 w-9"
          >
            <Menu className="h-5 w-5 text-gray-300" />
          </Button>
        </div>
      </header>

      {/* ==================== 下拉菜单（质量指标）==================== */}
      {menuOpen && currentResponse && (
        <div className="mobile-menu">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-white">对话质量</span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMenuOpen(false)}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* 进度条 */}
          <div className="mb-3">
            <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
              <span>完成度</span>
              <span className="font-medium text-white">{progressPercentage}%</span>
            </div>
            <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all duration-300"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
          </div>

          {/* 对话状态 */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-white">状态</span>
            {getDecisionBadge(currentResponse.terminationAnalysis.decision)}
          </div>

          {/* 质量指标 */}
          <div className="space-y-2">
            {Object.entries(currentResponse.quality).map(([key, value]) => (
              <div key={key} className="flex items-center justify-between text-xs">
                <span className="text-gray-400 capitalize">{key}</span>
                <span className="text-white font-medium">{value}/10</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== 消息区域 ==================== */}
      <main className="mobile-messages mobile-main-safe mobile-smooth-scroll">
        {/* 空状态 */}
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center px-6">
            <Sparkles className="h-16 w-16 text-purple-500 mb-4 animate-pulse" />
            <h2 className="text-xl font-bold text-white mb-2">开始创建项目</h2>
            <p className="text-sm text-gray-400 max-w-xs">
              告诉我你的项目想法，我会帮你完善细节
            </p>
          </div>
        )}

        {/* 消息列表 */}
        {messages.map((message, index) => (
          <MobileChatMessage
            key={`${message.role}-${index}`}
            message={message}
            isLatest={index === messages.length - 1}
          />
        ))}

        {/* 加载状态 */}
        {isLoading && (
          <div className="flex items-center gap-2 text-gray-400 px-4 py-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm">AI 正在思考...</span>
          </div>
        )}

        {/* 建议问题 */}
        {currentResponse?.suggestedQuestions && currentResponse.suggestedQuestions.length > 0 && !menuOpen && (
          <div className="px-4 py-3">
            <p className="text-xs text-gray-400 mb-2">💡 快速选择：</p>
            <div className="flex flex-col gap-2">
              {currentResponse.suggestedQuestions.map((question, index) => (
                <Button
                  key={index}
                  variant="outline"
                  size="sm"
                  className="text-xs h-auto py-2 px-3 text-left whitespace-normal bg-gray-800 hover:bg-gray-700 border-gray-600 justify-start"
                  onClick={() => {
                    setInputValue(question);
                    (textareaRef.current as HTMLInputElement)?.focus();
                  }}
                >
                  {question}
                </Button>
              ))}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </main>

      {/* ==================== 错误提示 ==================== */}
      {error && (
        <div className="px-4 pb-2">
          <Alert variant="destructive" className="text-sm">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs">{error}</span>
                {lastFailedMessage && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={retryLastMessage}
                    disabled={isLoading}
                    className="h-7 text-xs"
                  >
                    重试
                  </Button>
                )}
              </div>
            </AlertDescription>
          </Alert>
        </div>
      )}

      {/* ==================== 输入区域 ==================== */}
      <footer className="mobile-input mobile-footer-safe mobile-no-zoom">
        <div className="flex gap-2">
          <input
            ref={textareaRef as React.RefObject<HTMLInputElement>}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder={
              messages.length === 0
                ? '描述你的项目想法...'
                : '继续描述项目细节...'
            }
            className="mobile-input-field"
            disabled={isLoading}
          />
          <Button
            onClick={() => sendMessage()}
            disabled={!inputValue.trim() || isLoading}
            className="mobile-send-button"
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </div>
      </footer>
    </div>
  );
}

/**
 * 移动端消息组件
 */
function MobileChatMessage({ message, isLatest }: { message: ConversationMessage; isLatest: boolean }) {
  const isUser = message.role === 'user';

  return (
    <div
      className={cn(
        'px-4 py-3',
        isUser ? 'bg-transparent' : 'bg-gray-800/30'
      )}
    >
      <div className={cn('flex gap-3', isUser && 'flex-row-reverse')}>
        {/* 头像 */}
        <div
          className={cn(
            'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center',
            isUser
              ? 'bg-blue-600'
              : 'bg-gradient-to-br from-purple-600 to-blue-600'
          )}
        >
          {isUser ? (
            <span className="text-xs font-semibold text-white">我</span>
          ) : (
            <Sparkles className="h-4 w-4 text-white" />
          )}
        </div>

        {/* 消息内容 */}
        <div className={cn('flex-1 min-w-0', isUser && 'text-right')}>
          <div
            className={cn(
              'inline-block px-3 py-2 rounded-lg text-sm',
              isUser
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-100'
            )}
          >
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
