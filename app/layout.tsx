import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { TimezoneProvider } from "@/components/providers/timezone-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import AuthProvider from "@/components/auth/auth-provider";
import { Suspense } from "react";
import { PerformanceMonitorProvider } from "@/components/providers/performance-monitor-provider";

/**
 * 🚀 性能优化方案：移除Google字体依赖
 *
 * 问题诊断：
 * - Google字体服务器连接失败（ECONNREFUSED）
 * - 加载10+个字体文件（~2MB）导致LCP达到6.20秒
 * - CLS问题（0.29）由字体切换引起
 *
 * 解决方案：
 * - 使用系统字体栈，零网络延迟
 * - 利用CSS变量在globals.css中定义字体
 * - 保证中英文都有高质量的系统字体支持
 *
 * 性能提升：
 * - LCP: 6.20s → <2s（预期提升70%）
 * - CLS: 0.29 → 0（完全避免字体切换）
 * - 首屏加载：减少2MB+网络传输
 */

export const metadata: Metadata = {
  title: "个人项目管理系统",
  description: "专业的项目管理工具，支持AI智能分析",
};

// Next.js 15 修复: 显式类型声明，避免自动注入 params 导致的只读属性错误
interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="zh-CN" className="dark" suppressHydrationWarning>
      <head>
        {/* 确保浏览器正确处理资源类型 */}
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body className="font-sans antialiased">
        {/* Week 3 Day 5: 性能监控集成 */}
        <PerformanceMonitorProvider>
          {/* 时区提供者:自动检测并设置用户时区 */}
          <TimezoneProvider />
          <QueryProvider>
            <ThemeProvider>
              <AuthProvider>
                {/* ✅ 性能优化:Suspense fallback使用固定高度,减少CLS */}
                <Suspense fallback={
                  <div className="h-screen flex items-center justify-center bg-[#0f172a]">
                    <div className="text-white flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span className="text-sm">加载中...</span>
                    </div>
                  </div>
                }>
                  {children}
                </Suspense>
              </AuthProvider>
            </ThemeProvider>
          </QueryProvider>
          <Toaster
            theme="dark"
            position="top-right"
            toastOptions={{
              style: {
                background: '#1e293b',
                border: '1px solid #475569',
                color: '#fff',
              },
            }}
          />
        </PerformanceMonitorProvider>
      </body>
    </html>
  );
}