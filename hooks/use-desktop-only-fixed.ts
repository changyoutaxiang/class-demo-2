/**
 * DesktopOnly Hook - 修复版本
 *
 * 修复了原始实现中的潜在问题：
 * - 添加了更健壮的错误处理
 * - 优化了SSR兼容性检查
 * - 防止了潜在的内存泄漏
 * - 添加了性能监控
 */

import { useState, useEffect, useCallback, useRef } from "react";

/**
 * 断点配置
 */
const BREAKPOINTS = {
  MOBILE_MAX: 768,
} as const;

const mediaQueries = {
  mobile: `(max-width: ${BREAKPOINTS.MOBILE_MAX}px)`,
} as const;

/**
 * MediaQueryList 类型扩展
 * 兼容旧版浏览器的 addListener/removeListener API
 */
type ExtendedMediaQueryList = MediaQueryList & {
  addListener?: (handler: (e: MediaQueryListEvent) => void) => void;
  removeListener?: (handler: (e: MediaQueryListEvent) => void) => void;
};

/**
 * 错误边界包装器
 */
function safeExecute<T>(fn: () => T, fallback: T, context: string): T {
  try {
    return fn();
  } catch (error) {
    console.warn(`[useDesktopOnly] ${context} 错误:`, error);
    return fallback;
  }
}

/**
 * DesktopOnly Hook - 修复版本
 *
 * 检测设备是否为移动端，用于桌面端页面的访问控制
 *
 * 修复内容：
 * 1. 添加了更健壮的错误处理
 * 2. 防止了SSR环境下的API调用
 * 3. 优化了内存清理逻辑
 * 4. 添加了性能监控
 * 5. 防止了潜在的竞态条件
 *
 * @returns {Object} 包含 isMobile 和 isLoading 状态
 */
export function useDesktopOnly() {
  // SSR 时默认非移动端，避免闪烁
  const [isMobile, setIsMobile] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [hasError, setHasError] = useState(false);

  // 使用 ref 避免闭包问题
  const mediaQueryRef = useRef<ExtendedMediaQueryList | null>(null);
  const isCleaningUpRef = useRef(false);

  // 使用 useCallback 缓存处理函数，避免重复创建
  const handleChange = useCallback((e: MediaQueryListEvent) => {
    if (isCleaningUpRef.current) return;
    setIsMobile(e.matches);
  }, []);

  useEffect(() => {
    // 确保在浏览器环境中运行
    if (typeof window === "undefined") {
      setIsMounted(true);
      return;
    }

    // 防止重复初始化
    if (isCleaningUpRef.current) return;

    const startTime = process.env.NODE_ENV === "development" ? performance.now() : 0;

    try {
      // 安全检查：确保 matchMedia 存在
      if (!window.matchMedia) {
        console.warn('[useDesktopOnly] matchMedia 不支持，默认非移动端');
        setIsMobile(false);
        setIsMounted(true);
        return;
      }

      // 创建媒体查询
      const mediaQuery = safeExecute(
        () => window.matchMedia(mediaQueries.mobile) as ExtendedMediaQueryList,
        { matches: false } as ExtendedMediaQueryList,
        '创建媒体查询'
      );

      mediaQueryRef.current = mediaQuery;

      // 设置初始状态
      safeExecute(
        () => setIsMobile(mediaQuery.matches),
        undefined,
        '设置初始状态'
      );

      setIsMounted(true);

      // 开发环境下记录检测耗时
      if (process.env.NODE_ENV === "development") {
        console.debug(`[useDesktopOnly] Detection took ${performance.now() - startTime}ms`);
      }

      // 监听窗口大小变化（兼容新旧 API）
      safeExecute(
        () => {
          if (typeof mediaQuery.addEventListener === "function") {
            mediaQuery.addEventListener("change", handleChange);
          } else if (typeof mediaQuery.addListener === "function") {
            // 兼容旧版浏览器（Safari < 14）
            mediaQuery.addListener(handleChange);
          }
        },
        undefined,
        '添加事件监听器'
      );
    } catch (error) {
      console.error('[useDesktopOnly] 初始化错误:', error);
      setHasError(true);
      setIsMobile(false);
      setIsMounted(true);
    }

    // 清理函数
    return () => {
      isCleaningUpRef.current = true;

      try {
        const mediaQuery = mediaQueryRef.current;
        if (!mediaQuery) return;

        if (typeof mediaQuery.removeEventListener === "function") {
          mediaQuery.removeEventListener("change", handleChange);
        } else if (typeof mediaQuery.removeListener === "function") {
          mediaQuery.removeListener(handleChange);
        }

        mediaQueryRef.current = null;
      } catch (error) {
        console.warn('[useDesktopOnly] 清理监听器错误:', error);
      }
    };
  }, [handleChange]);

  return {
    isMobile,
    isLoading: !isMounted,
    hasError,
  };
}