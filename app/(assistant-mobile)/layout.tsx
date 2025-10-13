import type { Metadata } from "next";
import "@/styles/mobile-assistant.css";

export const metadata: Metadata = {
  title: "AI 助手 - 项目管理",
  description: "移动端优化的 AI 助手，通过自然语言快速管理项目和任务",
  viewport: {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    viewportFit: "cover", // iPhone 安全区域支持
  },
  themeColor: "#0f172a",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "AI 助手",
  },
};

/**
 * 移动端 AI 助手 Layout
 *
 * 特性：
 * - 独立的移动端 layout，与桌面端完全隔离
 * - 支持 iPhone 安全区域（env(safe-area-inset-*)）
 * - 全屏体验，无导航栏
 * - 优化触控交互
 *
 * 路由结构：
 * /assistant → 移动端 AI 助手主页
 */
export default function AssistantMobileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className="h-screen w-screen overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a]"
      style={{
        // 支持 iPhone 安全区域
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
        paddingLeft: "env(safe-area-inset-left)",
        paddingRight: "env(safe-area-inset-right)",
      }}
    >
      {children}
    </div>
  );
}
