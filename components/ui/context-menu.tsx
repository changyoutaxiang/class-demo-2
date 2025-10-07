"use client";

import React, { useState, useEffect, useRef, createContext, useContext } from 'react';
import { cn } from '@/lib/utils';
import {
  Edit,
  Trash2,
  Copy,
  CheckSquare,
  Clock,
  Flag,
  ArrowUp,
  ArrowDown,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  MoreHorizontal,
  FileText,
  Share2,
} from 'lucide-react';

interface MenuItem {
  label?: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  divider?: boolean;
  disabled?: boolean;
  shortcut?: string;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
interface ContextMenuProps {
  items: MenuItem[];
  onClose?: () => void;
}

interface ContextMenuPosition {
  x: number;
  y: number;
}

interface ContextMenuContextValue {
  showContextMenu: (e: React.MouseEvent, items: MenuItem[]) => void;
  hideContextMenu: () => void;
}

const ContextMenuContext = createContext<ContextMenuContextValue | null>(null);

export function useContextMenu() {
  const context = useContext(ContextMenuContext);
  if (!context) {
    throw new Error('useContextMenu must be used within ContextMenuProvider');
  }
  return context;
}

export function ContextMenuProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<ContextMenuPosition>({ x: 0, y: 0 });
  const [items, setItems] = useState<MenuItem[]>([]);
  const menuRef = useRef<HTMLDivElement>(null);

  const showContextMenu = (e: React.MouseEvent, menuItems: MenuItem[]) => {
    e.preventDefault();
    e.stopPropagation();

    const x = e.clientX;
    const y = e.clientY;

    setPosition({ x, y });
    setItems(menuItems);
    setIsOpen(true);
  };

  const hideContextMenu = () => {
    setIsOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        hideContextMenu();
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        hideContextMenu();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  // 调整菜单位置以避免超出视口
  useEffect(() => {
    if (isOpen && menuRef.current) {
      const menu = menuRef.current;
      const rect = menu.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      let adjustedX = position.x;
      let adjustedY = position.y;

      if (rect.right > viewportWidth) {
        adjustedX = viewportWidth - rect.width - 10;
      }

      if (rect.bottom > viewportHeight) {
        adjustedY = viewportHeight - rect.height - 10;
      }

      menu.style.left = `${adjustedX}px`;
      menu.style.top = `${adjustedY}px`;
    }
  }, [isOpen, position]);

  return (
    <ContextMenuContext.Provider value={{ showContextMenu, hideContextMenu }}>
      {children}
      {isOpen && (
        <div
          ref={menuRef}
          className="fixed z-50 min-w-[200px] bg-[#1e293b] border border-[#475569] rounded-lg shadow-xl py-1"
          style={{ left: position.x, top: position.y }}
        >
          {items.map((item, index) => {
            if (item.divider) {
              return <div key={index} className="my-1 border-t border-[#475569]" />;
            }

            return (
              <button
                key={index}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2 text-sm text-left transition-colors",
                  item.disabled
                    ? "text-gray-500 cursor-not-allowed"
                    : "text-gray-300 hover:bg-[#475569] hover:text-white"
                )}
                onClick={() => {
                  if (!item.disabled && item.onClick) {
                    item.onClick();
                    hideContextMenu();
                  }
                }}
                disabled={item.disabled}
              >
                <div className="flex items-center gap-2">
                  {item.icon && <span className="w-4 h-4">{item.icon}</span>}
                  <span>{item.label}</span>
                </div>
                {item.shortcut && (
                  <span className="text-xs text-gray-400 ml-4">{item.shortcut}</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </ContextMenuContext.Provider>
  );
}

// 预定义的任务右键菜单项
export function getTaskContextMenuItems(
  taskId: string,
  onEdit?: () => void,
  onDelete?: () => void,
  onStatusChange?: (status: string) => void,
  onPriorityChange?: (priority: string) => void,
  onDuplicate?: () => void
): MenuItem[] {
  return [
    {
      label: '编辑任务',
      icon: <Edit className="w-4 h-4" />,
      onClick: onEdit,
      shortcut: '⌘E',
    },
    {
      label: '复制任务',
      icon: <Copy className="w-4 h-4" />,
      onClick: onDuplicate,
    },
    { divider: true },
    {
      label: '标记为完成',
      icon: <CheckSquare className="w-4 h-4" />,
      onClick: () => onStatusChange?.('done'),
    },
    {
      label: '标记为进行中',
      icon: <Clock className="w-4 h-4" />,
      onClick: () => onStatusChange?.('in_progress'),
    },
    {
      label: '标记为阻塞',
      icon: <Flag className="w-4 h-4" />,
      onClick: () => onStatusChange?.('blocked'),
    },
    { divider: true },
    {
      label: '设为高优先级',
      icon: <ArrowUp className="w-4 h-4" />,
      onClick: () => onPriorityChange?.('high'),
    },
    {
      label: '设为低优先级',
      icon: <ArrowDown className="w-4 h-4" />,
      onClick: () => onPriorityChange?.('low'),
    },
    { divider: true },
    {
      label: '查看详情',
      icon: <FileText className="w-4 h-4" />,
      onClick: onEdit,
    },
    {
      label: '分享',
      icon: <Share2 className="w-4 h-4" />,
      onClick: () => console.log('Share task'),
      disabled: true,
    },
    { divider: true },
    {
      label: '删除任务',
      icon: <Trash2 className="w-4 h-4" />,
      onClick: onDelete,
      shortcut: '⌘D',
    },
  ];
}