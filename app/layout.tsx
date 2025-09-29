import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/providers/theme-provider";
import AuthProvider from "@/components/auth/auth-provider";
import { Suspense } from "react";
import dynamic from "next/dynamic";

// 性能监控组件 - 仅在开发环境加载
const PerformanceMonitor = dynamic(
  () => import("@/components/debug/PerformanceMonitor").then(mod => ({ default: mod.PerformanceMonitor })),
  {
    ssr: false,
    loading: () => null
  }
);

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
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
      <body className={`${inter.variable} font-sans antialiased`}>
        <ThemeProvider>
          <AuthProvider>
            <Suspense fallback={
              <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
                <div className="text-white flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  加载中...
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

        {/* 性能监控 - 仅开发环境 */}
        {process.env.NODE_ENV === 'development' && <PerformanceMonitor />}
      </body>
    </html>
  );
}