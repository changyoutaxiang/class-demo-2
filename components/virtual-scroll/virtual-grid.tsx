'use client';

import { useRef, useState, useCallback, ReactNode, useEffect } from 'react';

interface VirtualGridProps<T> {
  items: T[];
  columnCount: number | ((width: number) => number);
  itemHeight: number;
  height: number;
  renderItem: (item: T, index: number) => ReactNode;
  gap?: number;
  overscan?: number;
  className?: string;
  onScroll?: (scrollTop: number) => void;
}

export function VirtualGrid<T>({
  items,
  columnCount,
  itemHeight,
  height,
  renderItem,
  gap = 8,
  overscan = 2,
  className = '',
  onScroll,
}: VirtualGridProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollingTimeoutRef = useRef<NodeJS.Timeout>();

  // 获取列数
  const getColumnCount = useCallback(() => {
    if (typeof columnCount === 'function') {
      return columnCount(containerWidth);
    }
    return columnCount;
  }, [columnCount, containerWidth]);

  // 监听容器宽度变化
  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.clientWidth);
      }
    };

    updateWidth();

    const resizeObserver = new ResizeObserver(updateWidth);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  const cols = getColumnCount();
  const rowCount = Math.ceil(items.length / cols);
  const rowHeight = itemHeight + gap;
  const totalHeight = rowCount * rowHeight - gap;

  // 计算可见范围
  const getVisibleRange = useCallback(() => {
    const startRow = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
    const endRow = Math.min(
      rowCount - 1,
      Math.ceil((scrollTop + height) / rowHeight) + overscan
    );

    const startIndex = startRow * cols;
    const endIndex = Math.min(items.length - 1, (endRow + 1) * cols - 1);

    return { startRow, endRow, startIndex, endIndex };
  }, [scrollTop, height, rowHeight, rowCount, cols, items.length, overscan]);

  // 处理滚动
  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const newScrollTop = e.currentTarget.scrollTop;
      setScrollTop(newScrollTop);
      setIsScrolling(true);

      if (onScroll) {
        onScroll(newScrollTop);
      }

      // 延迟设置滚动状态
      if (scrollingTimeoutRef.current) {
        clearTimeout(scrollingTimeoutRef.current);
      }
      scrollingTimeoutRef.current = setTimeout(() => {
        setIsScrolling(false);
      }, 150);
    },
    [onScroll]
  );

  // 清理定时器
  useEffect(() => {
    return () => {
      if (scrollingTimeoutRef.current) {
        clearTimeout(scrollingTimeoutRef.current);
      }
    };
  }, []);

  const { startRow, endRow, startIndex, endIndex } = getVisibleRange();
  const visibleItems = items.slice(startIndex, endIndex + 1);
  const offsetY = startRow * rowHeight;

  // 计算每个项目的宽度
  const itemWidth = containerWidth > 0
    ? (containerWidth - gap * (cols - 1)) / cols
    : 0;

  return (
    <div
      ref={containerRef}
      className={`overflow-auto ${className}`}
      style={{ height }}
      onScroll={handleScroll}
    >
      <div style={{ height: totalHeight, position: 'relative' }}>
        <div
          style={{
            transform: `translateY(${offsetY}px)`,
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
          }}
        >
          {visibleItems.map((item, index) => {
            const actualIndex = startIndex + index;
            const row = Math.floor(actualIndex / cols);
            const col = actualIndex % cols;
            const relativeRow = row - startRow;

            return (
              <div
                key={actualIndex}
                style={{
                  position: 'absolute',
                  top: relativeRow * rowHeight,
                  left: col * (itemWidth + gap),
                  width: itemWidth,
                  height: itemHeight,
                }}
                className={isScrolling ? 'pointer-events-none' : ''}
              >
                {renderItem(item, actualIndex)}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}