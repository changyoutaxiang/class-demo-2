'use client';

import { useState, useRef, useEffect, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface DraggableBubbleProps {
  children: ReactNode;
  className?: string;
  defaultPosition?: { x: number; y: number };
}

export function DraggableBubble({
  children,
  className,
  defaultPosition,
}: DraggableBubbleProps) {
  // 使用百分比定位，更适应缩放
  const getDefaultPosition = () => {
    // 为避免水合不一致，初始位置在服务端与客户端一致
    return { x: 20, y: 20 };
  };

  const [position, setPosition] = useState(getDefaultPosition);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const bubbleRef = useRef<HTMLDivElement>(null);

  // 确保气泡在可视区域内的函数
  const ensureInViewport = (pos: { x: number; y: number }) => {
    if (typeof window === 'undefined') return pos;

    // 使用估计的尺寸，如果 ref 还未初始化
    const bubbleWidth = bubbleRef.current?.offsetWidth || 100;
    const bubbleHeight = bubbleRef.current?.offsetHeight || 100;

    // 获取当前视口尺寸
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // 留出边距，防止气泡贴边
    const margin = 20;
    const maxX = Math.max(margin, viewportWidth - bubbleWidth - margin);
    const maxY = Math.max(margin, viewportHeight - bubbleHeight - margin);

    // 如果气泡完全超出视口，重置到右下角
    if (pos.x > viewportWidth || pos.y > viewportHeight || pos.x < -bubbleWidth || pos.y < -bubbleHeight) {
      return {
        x: Math.max(margin, viewportWidth - bubbleWidth - margin),
        y: Math.max(margin, viewportHeight - bubbleHeight - margin)
      };
    }

    return {
      x: Math.max(margin, Math.min(pos.x, maxX)),
      y: Math.max(margin, Math.min(pos.y, maxY))
    };
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const savedPosition = localStorage.getItem('quick-create-bubble-position');
    if (savedPosition) {
      try {
        const parsed = JSON.parse(savedPosition);
        setPosition(ensureInViewport(parsed));
        return;
      } catch (e) {
        console.error('Failed to parse saved position:', e);
      }
    }

    // 无本地记录时，使用基于视口的默认位置
    const fallback = ensureInViewport(
      defaultPosition || {
        x: window.innerWidth - 100,
        y: window.innerHeight - 100,
      }
    );
    setPosition(fallback);
  }, []);

  // 监听窗口大小变化和缩放
  useEffect(() => {
    const handleResize = () => {
      // 当窗口大小改变时，确保气泡仍在可视区域内
      setPosition(prev => ensureInViewport(prev));
    };

    window.addEventListener('resize', handleResize);
    // 监听缩放事件
    window.visualViewport?.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('scroll', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('scroll', handleResize);
    };
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;

      const newX = e.clientX - dragOffset.x;
      const newY = e.clientY - dragOffset.y;

      const maxX = window.innerWidth - (bubbleRef.current?.offsetWidth || 80) - 20;
      const maxY = window.innerHeight - (bubbleRef.current?.offsetHeight || 80) - 20;

      const boundedX = Math.max(20, Math.min(newX, maxX));
      const boundedY = Math.max(20, Math.min(newY, maxY));

      setPosition({ x: boundedX, y: boundedY });
    };

    const handleMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
        localStorage.setItem('quick-create-bubble-position', JSON.stringify(position));
      }
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset, position]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!bubbleRef.current) return;

    const rect = bubbleRef.current.getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
    setIsDragging(true);
  };

  return (
    <div
      ref={bubbleRef}
      className={cn(
        'fixed transition-shadow duration-200',
        isDragging ? 'cursor-grabbing shadow-2xl' : 'cursor-grab hover:scale-105',
        className
      )}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        zIndex: 9999,
      }}
      onMouseDown={handleMouseDown}
    >
      {children}
    </div>
  );
}