/**
 * 统一 AI 悬浮球组件
 *
 * 功能：
 * 1. 单击：显示/隐藏快捷菜单
 * 2. 长按 0.7 秒：触发 AI 对话模式
 * 3. 快捷菜单：智能创建、创建任务、创建项目、创建笔记、AI 对话
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import { Plus, Wand2, CheckSquare, FolderKanban, FileText, MessageCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAIAssistantStore, ContentType, SidebarMode } from '@/lib/stores/ai-assistant-store';

interface UnifiedAIBubbleProps {
  /**
   * 打开侧边栏的回调函数
   * @param mode 侧边栏模式
   * @param type 快速创建类型（可选）
   */
  onOpenSidebar: (mode: SidebarMode, type?: ContentType) => void;

  /** 自定义类名 */
  className?: string;
}

/**
 * 快捷菜单项配置
 */
const QUICK_MENU_ITEMS = [
  {
    id: 'smart',
    label: '智能创建',
    icon: Wand2,
    gradient: 'from-purple-500 to-blue-500',
    type: 'auto' as ContentType,
  },
  {
    id: 'task',
    label: '创建任务',
    icon: CheckSquare,
    gradient: 'from-blue-500 to-cyan-500',
    type: 'task' as ContentType,
  },
  {
    id: 'project',
    label: '创建项目',
    icon: FolderKanban,
    gradient: 'from-green-500 to-emerald-600',
    type: 'project' as ContentType,
  },
  {
    id: 'note',
    label: '创建笔记',
    icon: FileText,
    gradient: 'from-amber-500 to-orange-500',
    type: 'note' as ContentType,
  },
  {
    id: 'ai-chat',
    label: 'AI 对话',
    icon: MessageCircle,
    gradient: 'from-pink-500 to-purple-500',
    type: null, // AI 对话不需要类型
  },
] as const;

export function UnifiedAIBubble({ onOpenSidebar, className }: UnifiedAIBubbleProps) {
  // 从 store 获取状态
  const {
    bubbleState,
    isLongPressing,
    longPressProgress,
    toggleMenu,
    hideMenu,
    setLongPressing,
    updateLongPressProgress,
    resetLongPress,
    triggerLongPress,
  } = useAIAssistantStore();

  // 长按计时器
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // 是否正在拖拽（用于区分点击和拖拽）
  const [isDragging, setIsDragging] = useState(false);
  const mouseDownPosRef = useRef<{ x: number; y: number } | null>(null);

  // 状态快照 refs（用于避免竞态条件）
  const wasLongPressingRef = useRef(false);
  const wasDraggingRef = useRef(false);

  /**
   * 清理长按相关的计时器
   */
  const clearLongPressTimers = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  };

  /**
   * 开始长按
   */
  const startLongPress = () => {
    setLongPressing(true);
    // 不要在这里设置 wasLongPressingRef，因为用户可能只是快速点击

    // 使用 requestAnimationFrame 实现流畅的进度动画（性能优化）
    const startTime = Date.now();
    const LONG_PRESS_DURATION = 700; // 0.7秒（减少30%）

    const updateProgress = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(100, (elapsed / LONG_PRESS_DURATION) * 100);

      updateLongPressProgress(progress);

      if (progress < 100) {
        animationFrameRef.current = requestAnimationFrame(updateProgress);
      }
    };

    animationFrameRef.current = requestAnimationFrame(updateProgress);

    // 0.7 秒后触发长按完成
    longPressTimerRef.current = setTimeout(() => {
      // 只有在长按真正完成时才设置 wasLongPressingRef
      wasLongPressingRef.current = true;

      clearLongPressTimers();
      triggerLongPress();

      // 触觉反馈（如果支持）
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(50);
      }
    }, LONG_PRESS_DURATION);
  };

  /**
   * 取消长按
   */
  const cancelLongPress = () => {
    clearLongPressTimers();
    resetLongPress();
    wasLongPressingRef.current = false;
  };

  /**
   * 处理鼠标按下
   */
  const handleMouseDown = (e: React.MouseEvent) => {
    // 记录鼠标位置（用于判断是否拖拽）
    mouseDownPosRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(false);

    // 如果菜单已展开，不启动长按
    if (bubbleState === 'menu') {
      return;
    }

    // 开始长按检测
    startLongPress();
  };

  /**
   * 处理鼠标移动
   */
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!mouseDownPosRef.current) return;

    // 计算移动距离
    const deltaX = Math.abs(e.clientX - mouseDownPosRef.current.x);
    const deltaY = Math.abs(e.clientY - mouseDownPosRef.current.y);

    // 如果移动超过 5px，认为是拖拽
    if (deltaX > 5 || deltaY > 5) {
      setIsDragging(true);
      wasDraggingRef.current = true;
      cancelLongPress();
    }
  };

  /**
   * 处理鼠标松开（修复竞态条件）
   */
  const handleMouseUp = () => {
    // 使用 ref 获取最新的状态快照
    const wasLongPressing = wasLongPressingRef.current;
    const wasDragging = wasDraggingRef.current;
    const currentProgress = longPressProgress;

    // 如果长按进度未完成，取消长按
    if (currentProgress < 100) {
      cancelLongPress();
    }

    // 明确的条件判断：只有在不是拖拽、不是长按、进度未完成时才是点击
    const isClick = !wasDragging && !wasLongPressing && currentProgress < 100;
    if (isClick) {
      toggleMenu();
    }

    // 重置状态
    mouseDownPosRef.current = null;
    setIsDragging(false);
    wasDraggingRef.current = false;
    wasLongPressingRef.current = false;
  };

  /**
   * 处理快捷菜单项点击
   */
  const handleQuickMenuClick = (item: typeof QUICK_MENU_ITEMS[number]) => {
    // 隐藏菜单
    hideMenu();

    // 根据类型打开侧边栏
    if (item.id === 'ai-chat') {
      onOpenSidebar('ai-chat');
    } else {
      onOpenSidebar('quick-create', item.type);
    }
  };

  /**
   * 组件卸载时清理计时器
   */
  useEffect(() => {
    return () => {
      clearLongPressTimers();
    };
  }, []);

  return (
    <div className={cn('relative', className)}>
      {/* 快捷菜单（从下向上展开） */}
      {bubbleState === 'menu' && (
        <div className="absolute bottom-full mb-2 flex flex-col-reverse items-center gap-2">
          {QUICK_MENU_ITEMS.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => handleQuickMenuClick(item)}
                className={cn(
                  'group relative w-12 h-12 rounded-full',
                  'bg-gradient-to-br shadow-lg',
                  'flex items-center justify-center',
                  'text-white',
                  'transition-all duration-200',
                  'hover:scale-110 hover:shadow-xl',
                  'animate-in fade-in slide-in-from-bottom-4',
                  item.gradient
                )}
                style={{
                  animationDelay: `${index * 50}ms`,
                  animationFillMode: 'backwards',
                }}
                title={item.label}
              >
                <Icon className="w-5 h-5" />

                {/* Tooltip */}
                <div
                  className={cn(
                    'absolute right-full mr-3 px-3 py-1.5',
                    'bg-slate-800 text-white text-sm font-medium rounded-lg',
                    'whitespace-nowrap shadow-lg',
                    'opacity-0 group-hover:opacity-100',
                    'transition-opacity duration-200',
                    'pointer-events-none'
                  )}
                >
                  {item.label}
                  {/* 箭头 */}
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-full">
                    <div className="w-0 h-0 border-t-4 border-b-4 border-l-4 border-transparent border-l-slate-800" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 主按钮 */}
      <div
        className={cn(
          'relative w-14 h-14 rounded-full',
          'bg-gradient-to-br from-purple-500 to-blue-500',
          'shadow-lg shadow-purple-500/30',
          'flex items-center justify-center',
          'text-white cursor-pointer',
          'transition-all duration-200',
          'hover:shadow-xl hover:shadow-purple-500/40',
          isLongPressing ? 'scale-95' : 'hover:scale-105',
          isDragging && 'cursor-grabbing scale-105'
        )}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          // 鼠标离开时取消长按
          if (isLongPressing) {
            cancelLongPress();
          }
        }}
      >
        {/* 图标 */}
        <div className="relative z-10">
          {bubbleState === 'menu' ? (
            <Plus className="w-6 h-6 transition-transform duration-200 rotate-45" />
          ) : (
            <Plus className="w-6 h-6 transition-transform duration-200" />
          )}
        </div>

        {/* 长按进度环 */}
        {isLongPressing && longPressProgress > 0 && (
          <svg
            className="absolute inset-0 w-full h-full -rotate-90"
            viewBox="0 0 56 56"
          >
            <circle
              cx="28"
              cy="28"
              r="25"
              fill="none"
              stroke="rgba(255, 255, 255, 0.3)"
              strokeWidth="3"
            />
            <circle
              cx="28"
              cy="28"
              r="25"
              fill="none"
              stroke="white"
              strokeWidth="3"
              strokeDasharray="157" // 圆周长 2πr ≈ 157
              strokeDashoffset={157 - (157 * longPressProgress) / 100}
              className="transition-all duration-100"
              strokeLinecap="round"
            />
          </svg>
        )}

        {/* 长按完成时的闪光效果 */}
        {longPressProgress >= 100 && (
          <div className="absolute inset-0 rounded-full bg-white animate-ping opacity-75" />
        )}
      </div>

      {/* 状态指示器（开发环境可见） */}
      {process.env.NODE_ENV === 'development' && (
        <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-xs text-slate-400 whitespace-nowrap">
          {bubbleState}
          {isLongPressing && ` (${Math.round(longPressProgress)}%)`}
        </div>
      )}
    </div>
  );
}
