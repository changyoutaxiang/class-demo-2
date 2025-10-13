"use client";

import { useState, useEffect, useCallback } from "react";
import { mediaQueries } from "@/lib/constants/breakpoints";

/**
 * MediaQueryList 类型扩展
 * 兼容旧版浏览器的 addListener/removeListener API
 */
type ExtendedMediaQueryList = MediaQueryList & {
  addListener?: (handler: (e: MediaQueryListEvent) => void) => void;
  removeListener?: (handler: (e: MediaQueryListEvent) => void) => void;
};

/**
 * DesktopOnly Hook
 *
 * 检测设备是否为移动端，用于桌面端页面的访问控制
 *
 * 特性：
 * - SSR 兼容：服务端渲染时默认允许访问，避免水合错误
 * - 响应式：实时监听窗口大小变化
 * - 断点配置：使用统一的 BREAKPOINTS 常量
 * - 类型安全：完整的 TypeScript 类型定义，无 @ts-ignore
 *
 * @returns {Object} 包含 isMobile 和 isLoading 状态
 *
 * @example
 * ```tsx
 * const { isMobile, isLoading } = useDesktopOnly();
 *
 * if (isLoading) return <LoadingSkeleton />;
 * if (isMobile) return <MobileBlockedScreen />;
 * return <DesktopContent />;
 * ```
 */
export function useDesktopOnly() {
  // SSR 时默认非移动端，避免闪烁
  const [isMobile, setIsMobile] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  // 使用 useCallback 缓存处理函数，避免重复创建
  const handleChange = useCallback((e: MediaQueryListEvent) => {
    setIsMobile(e.matches);
  }, []);

  useEffect(() => {
    // 确保在浏览器环境中运行
    if (typeof window === "undefined") return;

    const startTime = process.env.NODE_ENV === "development" ? performance.now() : 0;

    // 初始检测
    const mediaQuery = window.matchMedia(mediaQueries.mobile) as ExtendedMediaQueryList;
    setIsMobile(mediaQuery.matches);
    setIsMounted(true);

    // 开发环境下记录检测耗时
    if (process.env.NODE_ENV === "development") {
      console.debug(`[useDesktopOnly] Detection took ${performance.now() - startTime}ms`);
    }

    // 监听窗口大小变化（兼容新旧 API）
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
    } else if (typeof mediaQuery.addListener === "function") {
      // 兼容旧版浏览器（Safari < 14）
      mediaQuery.addListener(handleChange);
    }

    // 清理监听器
    return () => {
      if (typeof mediaQuery.removeEventListener === "function") {
        mediaQuery.removeEventListener("change", handleChange);
      } else if (typeof mediaQuery.removeListener === "function") {
        mediaQuery.removeListener(handleChange);
      }
    };
  }, [handleChange]);

  return {
    isMobile,
    isLoading: !isMounted, // 使用 isMounted 标记确保 SSR 兼容
  };
}
