"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Send, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileInputBarProps {
  onSendMessage: (message: string) => void;
  disabled?: boolean;
  isLoading?: boolean;
  placeholder?: string;
  className?: string;
}

/**
 * 移动端输入栏组件
 *
 * 功能：
 * - 支持多行文本输入
 * - 自动调整输入框高度
 * - 发送按钮状态管理
 * - 键盘弹出时自动滚动到可见区域
 * - 触控优化
 *
 * @example
 * ```tsx
 * <MobileInputBar
 *   onSendMessage={(msg) => handleSend(msg)}
 *   isLoading={aiIsProcessing}
 *   placeholder="输入消息..."
 * />
 * ```
 */
export function MobileInputBar({
  onSendMessage,
  disabled = false,
  isLoading = false,
  placeholder = "输入消息...",
  className,
}: MobileInputBarProps) {
  const [inputValue, setInputValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 自动调整输入框高度
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
  }, [inputValue]);

  // 发送消息处理
  const handleSend = () => {
    const trimmedValue = inputValue.trim();
    if (!trimmedValue || disabled || isLoading) return;

    onSendMessage(trimmedValue);
    setInputValue("");

    // 重置输入框高度
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  // 键盘 Enter 发送（移动端通常通过按钮发送）
  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = inputValue.trim().length > 0 && !disabled && !isLoading;

  return (
    <div
      className={cn("mobile-footer-safe mobile-input-container", className)}
    >
      {/* 多行文本输入框 */}
      <textarea
        ref={textareaRef}
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onKeyPress={handleKeyPress}
        placeholder={placeholder}
        disabled={disabled || isLoading}
        rows={1}
        className="mobile-input-field resize-none"
        style={{
          maxHeight: "120px",
        }}
        aria-label="消息输入框"
      />

      {/* 发送按钮 */}
      <Button
        onClick={handleSend}
        disabled={!canSend}
        className="mobile-send-button mobile-button-press"
        aria-label={isLoading ? "AI 正在思考" : "发送消息"}
      >
        {isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <Send className="h-5 w-5" />
        )}
      </Button>
    </div>
  );
}
