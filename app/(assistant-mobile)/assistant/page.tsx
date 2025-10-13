"use client";

import { AssistantContainer } from "@/components/assistant/AssistantContainer";
import { MobileView } from "@/components/assistant/MobileView";

/**
 * 移动端 AI 助手主页
 *
 * 功能：
 * - 完整的 AI 对话功能
 * - 移动端优化的单列布局
 * - 触控友好的交互设计
 * - 安全区域适配（iPhone 刘海屏等）
 *
 * 架构：
 * - AssistantContainer：管理状态和逻辑（与桌面端共享）
 * - MobileView：移动端专属 UI 渲染
 */
export default function MobileAssistantPage() {
  return (
    <AssistantContainer>
      {(state, actions, refs) => (
        <MobileView state={state} actions={actions} refs={refs} />
      )}
    </AssistantContainer>
  );
}
