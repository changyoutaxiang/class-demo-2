'use client';

import { AssistantContainer } from '@/components/assistant/AssistantContainer';
import { DesktopView } from '@/components/assistant/DesktopView';

interface DialogueContainerProps {
  onProjectReady?: (conversationId: string) => void;
  className?: string;
}

/**
 * 对话容器组件（兼容层）
 *
 * 此组件保持向后兼容性，内部使用新的容器模式：
 * - AssistantContainer：管理状态和逻辑
 * - DesktopView：渲染桌面端 UI
 *
 * @deprecated 建议直接使用 AssistantContainer + DesktopView
 */
export function DialogueContainer({ className }: DialogueContainerProps) {
  return (
    <AssistantContainer className={className}>
      {(state, actions, refs) => (
        <DesktopView state={state} actions={actions} refs={refs} />
      )}
    </AssistantContainer>
  );
}