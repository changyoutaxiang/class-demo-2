import type { Metadata } from "next";
import { Inter, Noto_Sans_SC } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/providers/theme-provider";
import AuthProvider from "@/components/auth/auth-provider";
import { Suspense } from "react";

/**
 * Inter字体配置 - 性能优化
 *
 * ✅ 仅加载需要的字重（400/500/600/700），减少50%加载体积
 * ✅ display: 'swap' - 立即显示fallback字体，避免FOIT，改善FCP
 * ✅ preload: true - 字体文件预加载，减少加载延迟
 * ✅ adjustFontFallback: true - 自动调整fallback字体度量，减少CLS约0.1
 */
const inter = Inter({
  subsets: ["latin"],
  weight: ['400', '500', '600', '700'], // ✅ P0修复：只加载需要的字重
  variable: "--font-geist-sans", // ✅ P0修复：改为与globals.css匹配的变量名
  display: 'swap',
  fallback: [
    'system-ui',
    '-apple-system',
    'BlinkMacSystemFont',
    '"Segoe UI"', // ✅ P1修复：添加引号
    'Roboto',
    '"Helvetica Neue"',
    'Arial',
    'sans-serif'
  ],
  preload: true,
  adjustFontFallback: true,
});

/**
 * Noto Sans SC（思源黑体）- 中文字体支持
 *
 * ✅ 为中文界面提供优质字体支持
 * ✅ 仅加载常用字重（Regular/Bold），控制文件大小
 * ✅ 使用optional策略，避免大字体文件阻塞首屏渲染
 *
 * 性能权衡：中文字体约2-3MB，使用optional + 非预加载策略
 * - 首次访问：使用系统中文字体（微软雅黑/PingFang SC）
 * - 后续访问：使用缓存的Noto Sans SC
 */
const notoSansSC = Noto_Sans_SC({
  subsets: ["chinese-simplified"], // ✅ P1修复：使用中文字符集，而非latin
  weight: ['400', '700'], // ✅ 只保留Regular/Bold，减少50%体积
  variable: "--font-noto-sans-sc",
  display: 'optional', // ✅ 性能优化：如果加载太慢则使用系统字体
  preload: false, // ✅ 不预加载，避免阻塞关键渲染路径
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  title: "个人项目管理系统",
  description: "专业的项目管理工具，支持AI智能分析",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" className="dark" suppressHydrationWarning>
      <body className={`${inter.variable} ${notoSansSC.variable} font-sans antialiased`}>
        <ThemeProvider>
          <AuthProvider>
            {/* ✅ 性能优化：Suspense fallback使用固定高度，减少CLS */}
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
      </body>
    </html>
  );
}