import type { Metadata } from "next";
import { ReactNode } from 'react';

export const metadata: Metadata = {
  title: "工作台 - 个人项目管理系统",
  description: "项目工作台，专注于项目管理和任务追踪",
};

interface WorkspaceLayoutProps {
  children: ReactNode;
}

/**
 * 工作台布局组件 (Server Component)
 *
 * 选择 Server Component 的原因：
 * - 纯展示布局，无客户端交互逻辑
 * - 减少客户端 JavaScript 包大小
 * - 提升首屏渲染性能
 *
 * 特点：
 * - 简洁布局，无额外侧边栏
 * - 专注于内容展示
 * - 继承根布局的导航栏
 */
export default function WorkspaceLayout({ children }: WorkspaceLayoutProps) {
  return (
    <div className="min-h-screen bg-[#0f172a]">
      {children}
    </div>
  );
}
