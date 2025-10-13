"use client";

import { useEffect, useRef } from "react";
import { Bot, User, Sparkles } from "lucide-react";
import { ConversationMessage } from "@/types/ai-dialogue";
import { cn } from "@/lib/utils";

interface MobileMessageListProps {
  messages: ConversationMessage[];
  isLoading?: boolean;
  className?: string;
}

/**
 * 移动端消息列表组件
 *
 * 功能：
 * - 显示用户和助手的消息流
 * - 自动滚动到最新消息
 * - 加载状态指示器
 * - 针对移动端优化的气泡样式
 *
 * @example
 * ```tsx
 * <MobileMessageList
 *   messages={conversationMessages}
 *   isLoading={aiIsThinking}
 * />
 * ```
 */
export function MobileMessageList({
  messages,
  isLoading = false,
  className,
}: MobileMessageListProps) {
  const listEndRef = useRef<HTMLDivElement>(null);

  // 自动滚动到底部
  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  return (
    <div className={cn("mobile-message-list mobile-smooth-scroll", className)}>
      {/* 空状态 */}
      {messages.length === 0 && !isLoading && (
        <div className="flex flex-col items-center justify-center h-full text-center px-4">
          <Sparkles className="h-16 w-16 text-purple-500 mb-4 animate-pulse" />
          <h2 className="text-xl font-bold text-white mb-2">开始对话</h2>
          <p className="text-sm text-gray-400 max-w-xs">
            告诉我你的项目想法，
            <br />
            我会帮你完善细节并生成项目结构。
          </p>
        </div>
      )}

      {/* 消息列表 */}
      {messages.map((message, index) => {
        const isUser = message.role === "user";
        const Icon = isUser ? User : Bot;

        return (
          <div
            key={`${message.role}-${index}`}
            className={cn(
              "flex gap-2 items-start",
              isUser ? "justify-end" : "justify-start"
            )}
          >
            {/* 头像（助手消息显示在左侧）*/}
            {!isUser && (
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center">
                <Icon className="h-4 w-4 text-purple-400" />
              </div>
            )}

            {/* 消息气泡 */}
            <div
              className={cn(
                "mobile-message-bubble",
                isUser ? "mobile-message-user" : "mobile-message-assistant"
              )}
            >
              <p className="text-sm whitespace-pre-wrap">{message.content}</p>

              {/* 时间戳 */}
              <span className="text-xs opacity-60 mt-1 block">
                {new Date(message.timestamp).toLocaleTimeString("zh-CN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>

            {/* 头像（用户消息显示在右侧）*/}
            {isUser && (
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
                <Icon className="h-4 w-4 text-white" />
              </div>
            )}
          </div>
        );
      })}

      {/* 加载指示器 */}
      {isLoading && (
        <div className="flex gap-2 items-start">
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center">
            <Bot className="h-4 w-4 text-purple-400" />
          </div>
          <div className="mobile-message-bubble mobile-message-assistant">
            <div className="mobile-typing-indicator">
              <div className="mobile-typing-dot" />
              <div className="mobile-typing-dot" />
              <div className="mobile-typing-dot" />
            </div>
          </div>
        </div>
      )}

      {/* 滚动锚点 */}
      <div ref={listEndRef} />
    </div>
  );
}
