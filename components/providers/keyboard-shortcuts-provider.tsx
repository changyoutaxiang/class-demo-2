"use client";

import { useKeyboardShortcuts } from '@/hooks/use-keyboard-shortcuts';

export function KeyboardShortcutsProvider({
  children
}: {
  children: React.ReactNode
}) {
  // 全局键盘快捷键（不需要特定上下文的）
  useKeyboardShortcuts();

  return <>{children}</>;
}