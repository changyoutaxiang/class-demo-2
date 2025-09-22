import { useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

interface ShortcutConfig {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  handler: () => void;
  description: string;
}

const shortcuts: ShortcutConfig[] = [
  {
    key: 'n',
    metaKey: true,
    handler: () => {},
    description: '新建任务',
  },
  {
    key: 'e',
    metaKey: true,
    handler: () => {},
    description: '编辑当前任务',
  },
  {
    key: 'd',
    metaKey: true,
    handler: () => {},
    description: '删除当前任务',
  },
  {
    key: '/',
    metaKey: true,
    handler: () => {},
    description: '显示快捷键帮助',
  },
  {
    key: '1',
    metaKey: true,
    handler: () => {},
    description: '切换到仪表盘',
  },
  {
    key: '2',
    metaKey: true,
    handler: () => {},
    description: '切换到项目管理',
  },
  {
    key: '3',
    metaKey: true,
    handler: () => {},
    description: '切换到看板视图',
  },
  {
    key: '4',
    metaKey: true,
    handler: () => {},
    description: '切换到甘特图',
  },
  {
    key: '5',
    metaKey: true,
    handler: () => {},
    description: '切换到日历视图',
  },
];

export function useKeyboardShortcuts(
  onNewTask?: () => void,
  onEditTask?: () => void,
  onDeleteTask?: () => void,
  selectedTaskId?: string
) {
  const router = useRouter();

  const showHelp = useCallback(() => {
    const helpContent = shortcuts
      .map((s) => {
        const modifiers = [];
        if (s.metaKey) modifiers.push('⌘');
        if (s.ctrlKey) modifiers.push('Ctrl');
        if (s.shiftKey) modifiers.push('Shift');
        if (s.altKey) modifiers.push('Alt');
        const key = s.key === '/' ? '/' : s.key.toUpperCase();
        return `${modifiers.join('+')}${key}: ${s.description}`;
      })
      .join('\n');

    toast.info('键盘快捷键', {
      description: helpContent,
      duration: 5000,
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 忽略在输入框中的按键
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const metaKey = isMac ? e.metaKey : e.ctrlKey;

      // Cmd/Ctrl + N: 新建任务
      if (metaKey && e.key === 'n') {
        e.preventDefault();
        if (onNewTask) {
          onNewTask();
        } else {
          toast.info('请在项目或看板页面使用此快捷键');
        }
        return;
      }

      // Cmd/Ctrl + E: 编辑任务
      if (metaKey && e.key === 'e') {
        e.preventDefault();
        if (onEditTask && selectedTaskId) {
          onEditTask();
        } else {
          toast.info('请先选择一个任务');
        }
        return;
      }

      // Cmd/Ctrl + D: 删除任务
      if (metaKey && e.key === 'd') {
        e.preventDefault();
        if (onDeleteTask && selectedTaskId) {
          onDeleteTask();
        } else {
          toast.info('请先选择一个任务');
        }
        return;
      }

      // Cmd/Ctrl + /: 显示帮助
      if (metaKey && e.key === '/') {
        e.preventDefault();
        showHelp();
        return;
      }

      // Cmd/Ctrl + 1-5: 快速导航
      if (metaKey && e.key >= '1' && e.key <= '5') {
        e.preventDefault();
        const routes = ['/', '/projects', '/kanban', '/gantt', '/calendar'];
        const index = parseInt(e.key) - 1;
        if (routes[index]) {
          router.push(routes[index]);
        }
        return;
      }

      // ESC: 取消当前操作
      if (e.key === 'Escape') {
        // 可以用来关闭对话框等
        document.dispatchEvent(new CustomEvent('escape-pressed'));
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [router, onNewTask, onEditTask, onDeleteTask, selectedTaskId, showHelp]);
}

// 导出快捷键列表供其他组件使用
export function getShortcuts() {
  return shortcuts.map((s) => {
    const modifiers = [];
    if (s.metaKey) modifiers.push('⌘');
    if (s.ctrlKey) modifiers.push('Ctrl');
    if (s.shiftKey) modifiers.push('Shift');
    if (s.altKey) modifiers.push('Alt');
    const key = s.key === '/' ? '/' : s.key.toUpperCase();
    return {
      combo: `${modifiers.join('+')}${key}`,
      description: s.description,
    };
  });
}