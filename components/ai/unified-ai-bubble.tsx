/**
 * 统一 AI 悬浮球组件
 *
 * 功能：
 * - 单击：打开快速创建侧边栏
 * - 拖拽：调整悬浮球位置
 */

'use client';

import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAIAssistantStore } from '@/lib/stores/ai-assistant-store';

interface UnifiedAIBubbleProps {
  /** 自定义类名 */
  className?: string;
}

export function UnifiedAIBubble({ className }: UnifiedAIBubbleProps) {
  // 从 store 获取打开侧边栏的方法
  const { openSidebar } = useAIAssistantStore();

  // 是否正在拖拽（用于区分点击和拖拽）
  const [isDragging, setIsDragging] = useState(false);
  const mouseDownPosRef = useRef<{ x: number; y: number } | null>(null);

  /**
   * 处理鼠标按下
   */
  const handleMouseDown = (e: React.MouseEvent) => {
    // 记录鼠标位置（用于判断是否拖拽）
    mouseDownPosRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(false);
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
    }
  };

  /**
   * 处理鼠标松开
   */
  const handleMouseUp = () => {
    // 如果不是拖拽，则认为是点击
    if (!isDragging && mouseDownPosRef.current) {
      // 打开快速创建侧边栏
      openSidebar('quick-create');
    }

    // 重置状态
    mouseDownPosRef.current = null;
    setIsDragging(false);
  };

  return (
    <div className={cn('relative', className)}>
      {/* 主按钮 */}
      <div
        className={cn(
          'relative w-14 h-14 rounded-full',
          'bg-gradient-to-br from-purple-500 to-blue-500',
          'shadow-lg shadow-purple-500/30',
          'flex items-center justify-center',
          'text-white cursor-pointer',
          'transition-all duration-200',
          'hover:shadow-xl hover:shadow-purple-500/40 hover:scale-105',
          isDragging && 'cursor-grabbing scale-105'
        )}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        {/* 图标 */}
        <Plus className="w-6 h-6 transition-transform duration-200" />
      </div>
    </div>
  );
}
