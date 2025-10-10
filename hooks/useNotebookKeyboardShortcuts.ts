/**
 * 笔记本页面键盘快捷键 Hook
 *
 * 提供视图模式切换和侧边栏控制的快捷键支持
 */

import { useEffect } from 'react';
import { useNotebookLayoutStore } from '@/lib/stores/notebookLayoutStore';
import type { ViewMode } from '@/types/notebook-layout';

export function useNotebookKeyboardShortcuts() {
  const {
    setViewMode,
    toggleProjectTree,
    toggleNotebookList,
    toggleAIAssistant,
  } = useNotebookLayoutStore();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // 检测 Mac 的 Cmd 或 Windows 的 Ctrl
      const isModifier = event.metaKey || event.ctrlKey;

      // 忽略在输入框中的快捷键
      const target = event.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      ) {
        // 只有特定快捷键在输入框中也生效
        if (!['\\', '1', '2'].includes(event.key) || !isModifier) {
          return;
        }
      }

      // === 视图模式切换 ===

      // Cmd/Ctrl + \ : 切换专注模式
      if (isModifier && event.key === '\\') {
        event.preventDefault();
        setViewMode('focus');
        return;
      }

      // Cmd/Ctrl + 1 : 默认模式
      if (isModifier && event.key === '1') {
        event.preventDefault();
        setViewMode('default');
        return;
      }

      // Cmd/Ctrl + 2 : 浏览模式
      if (isModifier && event.key === '2') {
        event.preventDefault();
        setViewMode('browse');
        return;
      }

      // Cmd/Ctrl + Shift + A : AI协作模式
      if (isModifier && event.shiftKey && event.key === 'A') {
        event.preventDefault();
        setViewMode('ai-collaborate');
        return;
      }

      // === 侧边栏独立控制 ===

      // Cmd/Ctrl + B : 切换笔记列表
      if (isModifier && event.key === 'b') {
        event.preventDefault();
        toggleNotebookList();
        return;
      }

      // Cmd/Ctrl + E : 切换项目树
      if (isModifier && event.key === 'e') {
        event.preventDefault();
        toggleProjectTree();
        return;
      }

      // Cmd/Ctrl + Shift + I : 切换AI助手
      if (isModifier && event.shiftKey && event.key === 'I') {
        event.preventDefault();
        toggleAIAssistant();
        return;
      }
    };

    // 添加事件监听
    window.addEventListener('keydown', handleKeyDown);

    // 清理事件监听
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [setViewMode, toggleProjectTree, toggleNotebookList, toggleAIAssistant]);
}

/**
 * 快捷键说明文档
 *
 * 视图模式切换:
 * - Cmd/Ctrl + 1: 默认模式
 * - Cmd/Ctrl + 2: 浏览模式
 * - Cmd/Ctrl + \: 专注模式
 * - Cmd/Ctrl + Shift + A: AI协作模式
 *
 * 侧边栏控制:
 * - Cmd/Ctrl + E: 切换项目树
 * - Cmd/Ctrl + B: 切换笔记列表
 * - Cmd/Ctrl + Shift + I: 切换AI助手
 */
