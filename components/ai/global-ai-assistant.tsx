/**
 * 全局 AI 助手容器组件
 *
 * 集成：
 * 1. 可拖拽的悬浮球 (DraggableBubble + UnifiedAIBubble)
 * 2. 统一侧边栏 (UnifiedAISidebar)
 * 3. 全局状态管理 (useAIAssistantStore)
 *
 * 使用场景：
 * - 在 Dashboard 布局中全局引入
 * - 所有页面都可访问
 * - 响应式显示（移动端隐藏）
 */

'use client';

import { useAIAssistantStore } from '@/lib/stores/ai-assistant-store';
import { DraggableBubble } from './draggable-bubble';
import { UnifiedAIBubble } from './unified-ai-bubble';
import { UnifiedAISidebar } from './unified-ai-sidebar';
import { cn } from '@/lib/utils';

interface GlobalAIAssistantProps {
  /** 自定义类名 */
  className?: string;
}

export function GlobalAIAssistant({ className }: GlobalAIAssistantProps) {
  // 从 store 获取状态和操作
  const {
    sidebarOpen,
    sidebarMode,
    currentCreateType,
    bubblePosition,
    openSidebar,
    closeSidebar,
    switchMode,
    updateBubblePosition,
  } = useAIAssistantStore();

  return (
    <div
      className={cn(
        'global-ai-assistant',
        // 移动端隐藏（已有独立页面）
        'hidden lg:block',
        className
      )}
    >
      {/* 可拖拽悬浮球 */}
      <DraggableBubble
        defaultPosition={bubblePosition || undefined}
        // 当拖拽位置改变时，更新到 store
        // 注意：DraggableBubble 已经有自己的 localStorage 持久化
        // 这里我们可以监听位置变化来同步到 store（可选）
      >
        <UnifiedAIBubble
          onOpenSidebar={(mode, type) => {
            openSidebar(mode, type);
          }}
        />
      </DraggableBubble>

      {/* 统一侧边栏 */}
      <UnifiedAISidebar
        open={sidebarOpen}
        mode={sidebarMode}
        createType={currentCreateType}
        onClose={closeSidebar}
        onModeChange={switchMode}
      />
    </div>
  );
}
