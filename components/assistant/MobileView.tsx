'use client';

import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Sparkles, AlertCircle, X, CheckCircle, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AssistantState, AssistantActions, AssistantRefs } from './AssistantContainer';
import { Badge } from '@/components/ui/badge';
import { getDecisionBadgeConfig } from './AssistantContainer';
import { MobileHeader } from './mobile/MobileHeader';
import { MobileMessageList } from './mobile/MobileMessageList';
import { MobileInputBar } from './mobile/MobileInputBar';

/**
 * 移动端 AI 助手视图
 *
 * 职责:
 * - 渲染移动端优化的对话界面
 * - 单列布局,全屏体验
 * - 触控优化,安全区域适配
 *
 * 特性:
 * - 使用拆分的子组件(MobileHeader/MobileMessageList/MobileInputBar)
 * - 固定顶部工具栏 + 固定底部输入框
 * - 可滚动消息区域
 * - 下拉菜单显示质量指标
 * - 建议问题快捷选择
 * - 大触控目标(44px 最小)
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

  const [menuOpen, setMenuOpen] = useState(false);
  const [localInputValue, setLocalInputValue] = useState('');

  // 质量决策徽章渲染
  const getDecisionBadge = useCallback((decision: string) => {
    // 类型守卫:确保 decision 是有效值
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
        <IconComponent className="h-3 w-3 mr-1" aria-hidden="true" />
        {config.label}
      </Badge>
    );
  }, []);

  // 发送消息处理
  const handleSendMessage = useCallback(() => {
    if (!localInputValue.trim() || isLoading) return;

    setInputValue(localInputValue);
    sendMessage();
    setLocalInputValue(''); // 清空输入框
  }, [localInputValue, isLoading, setInputValue, sendMessage]);

  // 建议问题点击处理
  const handleQuestionClick = useCallback((question: string) => {
    setLocalInputValue(question);
    setInputValue(question);
    sendMessage();
    setLocalInputValue('');
  }, [setInputValue, sendMessage]);

  return (
    <div className={cn('h-full w-full flex flex-col bg-[#0f172a]', className)}>
      {/* ==================== 顶部工具栏 ==================== */}
      <MobileHeader
        onMenuClick={() => setMenuOpen(!menuOpen)}
        canGenerateProject={canGenerateProject}
        onGenerateProject={generateProject}
        menuOpen={menuOpen}
      />

      {/* ==================== 下拉菜单(质量指标)==================== */}
      {menuOpen && currentResponse && (
        <div
          id="mobile-quality-menu"
          role="dialog"
          aria-labelledby="quality-menu-title"
          className="px-4 py-3 bg-[#1e293b]/95 backdrop-blur-lg border-b border-gray-700"
        >
          <div className="flex items-center justify-between mb-3">
            <span id="quality-menu-title" className="text-sm font-medium text-white">
              对话质量
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMenuOpen(false)}
              className="h-8 w-8"
              aria-label="关闭菜单"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          {/* 进度条 */}
          <div className="mb-3">
            <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
              <span>完成度</span>
              <span className="font-medium text-white">{progressPercentage}%</span>
            </div>
            <div
              className="h-2 bg-gray-700 rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={progressPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="对话完成度"
            >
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

      {/* ==================== 错误提示(顶部) ==================== */}
      {error && (
        <div className="flex-shrink-0 px-4 py-2 bg-red-900/20">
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
                    className="h-7 text-xs mobile-button-press"
                    aria-label="重试发送消息"
                  >
                    重试
                  </Button>
                )}
              </div>
            </AlertDescription>
          </Alert>
        </div>
      )}

      {/* ==================== 消息区域 + 建议问题 ==================== */}
      <div className="flex-1 overflow-hidden mobile-main-safe flex flex-col">
        <div className="flex-1 overflow-y-auto mobile-smooth-scroll">
          <MobileMessageList
            messages={messages}
            isLoading={isLoading}
          />
        </div>

        {/* 建议问题(固定在消息列表下方) */}
        {currentResponse?.suggestedQuestions && currentResponse.suggestedQuestions.length > 0 && !menuOpen && (
          <div className="flex-shrink-0 px-4 py-3 border-t border-gray-700/50 bg-[#0f172a]/95 backdrop-blur-sm">
            <p className="text-xs text-gray-400 mb-2">💡 快速选择:</p>
            <div className="flex flex-col gap-2">
              {currentResponse.suggestedQuestions.map((question, index) => (
                <Button
                  key={index}
                  variant="outline"
                  size="sm"
                  className="text-xs h-auto py-2 px-3 text-left whitespace-normal bg-gray-800 hover:bg-gray-700 border-gray-600 justify-start mobile-button-press"
                  onClick={() => handleQuestionClick(question)}
                  aria-label={`发送建议问题: ${question}`}
                >
                  {question}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ==================== 输入区域 ==================== */}
      <MobileInputBar
        value={localInputValue}
        onChange={setLocalInputValue}
        onSendMessage={handleSendMessage}
        disabled={isLoading}
        isLoading={isLoading}
        placeholder={
          messages.length === 0
            ? '描述你的项目想法...'
            : '继续描述项目细节...'
        }
      />
    </div>
  );
}
