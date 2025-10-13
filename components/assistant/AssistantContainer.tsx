'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { ConversationMessage, AIDialogueResponse, TerminationDecision } from '@/types/ai-dialogue';
import { terminationAnalyzer } from '@/lib/ai/dialogue';

/**
 * AI 助手容器 - 共享逻辑层
 *
 * 职责：
 * - 管理对话状态（消息、加载、错误）
 * - 处理 API 调用和响应
 * - 提供统一的消息发送接口
 * - 管理对话质量和终止分析
 *
 * 设计原则：
 * - 逻辑与 UI 分离（容器模式）
 * - 桌面和移动端共享状态管理
 * - 通过 children render prop 提供灵活的 UI 渲染
 *
 * @example
 * ```tsx
 * <AssistantContainer>
 *   {(state, actions) => (
 *     <DesktopView state={state} actions={actions} />
 *   )}
 * </AssistantContainer>
 * ```
 */

export interface AssistantState {
  /** 对话消息列表 */
  messages: ConversationMessage[];
  /** 当前输入值 */
  inputValue: string;
  /** 加载状态 */
  isLoading: boolean;
  /** 对话 ID */
  conversationId: string | null;
  /** 当前 AI 响应 */
  currentResponse: AIDialogueResponse | null;
  /** 错误信息 */
  error: string | null;
  /** 上次失败的消息（用于重试）*/
  lastFailedMessage: string | null;
  /** 对话进度百分比 */
  progressPercentage: number;
  /** 是否可以生成项目 */
  canGenerateProject: boolean;
}

export interface AssistantActions {
  /** 发送消息 */
  sendMessage: (message?: string) => Promise<void>;
  /** 设置输入值 */
  setInputValue: (value: string) => void;
  /** 重试上次失败的消息 */
  retryLastMessage: () => void;
  /** 生成项目 */
  generateProject: () => void;
  /** 清除错误 */
  clearError: () => void;
  /** 滚动到底部 */
  scrollToBottom: () => void;
}

export interface AssistantRefs {
  /** 消息列表底部引用 */
  messagesEndRef: React.RefObject<HTMLDivElement>;
  /** 输入框引用 */
  textareaRef: React.RefObject<HTMLTextAreaElement | HTMLInputElement>;
}

interface AssistantContainerProps {
  children: (state: AssistantState, actions: AssistantActions, refs: AssistantRefs) => React.ReactNode;
  /** 对话类型（默认：dialogue）*/
  type?: 'dialogue' | 'quick-create';
  /** 自定义类名 */
  className?: string;
}

export function AssistantContainer({ children, type = 'dialogue', className }: AssistantContainerProps) {
  const router = useRouter();

  // ==================== 状态管理 ====================
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [currentResponse, setCurrentResponse] = useState<AIDialogueResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);

  // ==================== Refs ====================
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement | HTMLInputElement>(null);

  // ==================== 计算属性 ====================
  const progressPercentage = currentResponse
    ? terminationAnalyzer.getProgressPercentage(currentResponse.quality)
    : 0;

  const canGenerateProject = currentResponse?.canGenerateProject ?? false;

  // ==================== 副作用 ====================
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // ==================== 核心逻辑：发送消息 ====================
  const sendMessage = useCallback(async (messageOverride?: string) => {
    const messageContent = messageOverride || inputValue.trim();
    if (!messageContent || isLoading) return;

    // 1. 添加用户消息
    const userMessage: ConversationMessage = {
      role: 'user',
      content: messageContent,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!messageOverride) {
      setInputValue('');
    }
    setIsLoading(true);
    setError(null);

    // 2. 设置超时控制（60秒）
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    // 3. 准备对话历史（只保留最近 6 条消息）
    const recentMessages = messages.slice(-6);
    const cleanMessages = recentMessages.map((msg: any) => ({
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp,
    }));

    try {
      // 4. 调用 AI 对话 API
      const response = await fetch('/api/ai/dialogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userMessage: userMessage.content,
          conversationId,
          conversationHistory: cleanMessages,
        }),
        signal: controller.signal,
        redirect: 'manual',
      });

      clearTimeout(timeoutId);

      // 5. 处理认证错误
      if (response.type === 'opaqueredirect' || response.status === 401) {
        throw new Error('登录已过期，请刷新页面重新登录');
      }

      // 6. 处理 HTTP 错误
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `请求失败 (${response.status})`);
      }

      // 7. 解析响应数据
      const data: AIDialogueResponse = await response.json();

      // 8. 添加 AI 消息
      const assistantMessage: ConversationMessage = {
        role: 'assistant',
        content: data.assistantMessage,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
      setConversationId(data.conversationId);
      setCurrentResponse(data);
      setLastFailedMessage(null);

    } catch (err: unknown) {
      clearTimeout(timeoutId);

      // 9. 错误处理
      let errorMessage = '发送消息失败，请重试';

      try {
        if (err && typeof err === 'object') {
          if ('name' in err && err.name === 'AbortError') {
            errorMessage = '请求超时，请检查网络连接或稍后重试';
          } else if ('message' in err && typeof err.message === 'string') {
            if (err.message.includes('Failed to fetch')) {
              errorMessage = '网络连接失败，请检查您的网络';
            } else {
              errorMessage = String(err.message);
            }
          }
        } else if (typeof err === 'string') {
          errorMessage = err;
        }
      } catch (parseError) {
        errorMessage = '发生未知错误，请重试';
      }

      setError(errorMessage);
      setLastFailedMessage(messageContent);
      setMessages((prev) => prev.slice(0, -1)); // 移除失败的用户消息

    } finally {
      setIsLoading(false);
      textareaRef.current?.focus();
    }
  }, [inputValue, isLoading, messages, conversationId]);

  // ==================== 辅助方法 ====================
  const retryLastMessage = useCallback(() => {
    if (lastFailedMessage) {
      const msg = lastFailedMessage;
      setLastFailedMessage(null);
      setError(null);
      sendMessage(msg);
    }
  }, [lastFailedMessage, sendMessage]);

  const generateProject = useCallback(() => {
    if (conversationId && messages.length > 0) {
      // 保存对话历史到 sessionStorage
      sessionStorage.setItem(`conversation_${conversationId}`, JSON.stringify(messages));
      // 跳转到预览页面
      router.push(`/ai/preview?conversationId=${conversationId}`);
    }
  }, [conversationId, messages, router]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // ==================== 组装状态和操作 ====================
  const state: AssistantState = {
    messages,
    inputValue,
    isLoading,
    conversationId,
    currentResponse,
    error,
    lastFailedMessage,
    progressPercentage,
    canGenerateProject,
  };

  const actions: AssistantActions = {
    sendMessage,
    setInputValue,
    retryLastMessage,
    generateProject,
    clearError,
    scrollToBottom,
  };

  const refs: AssistantRefs = {
    messagesEndRef,
    textareaRef,
  };

  // ==================== 渲染 ====================
  return (
    <div className={className}>
      {children(state, actions, refs)}
    </div>
  );
}

/**
 * 获取终止决策的 Badge 配置
 */
export function getDecisionBadgeConfig(decision: TerminationDecision) {
  switch (decision) {
    case 'ready':
      return {
        label: '准备就绪',
        className: 'bg-green-600 hover:bg-green-700',
        icon: 'CheckCircle',
      };
    case 'pause':
      return {
        label: '建议暂停',
        className: 'bg-yellow-600 hover:bg-yellow-700',
        icon: 'Clock',
      };
    case 'continue':
      return {
        label: '继续完善',
        className: 'bg-blue-600 hover:bg-blue-700',
        icon: 'AlertCircle',
      };
  }
}
