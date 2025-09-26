"use client";

import { Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "./global-search";
import { UserMenu } from "./user-menu";
import { useRouter } from "next/navigation";

// Header组件 - PRD 3.2.2定义：高度60px
export function Header() {
  const router = useRouter();

  return (
    <header className="fixed top-0 left-0 right-0 h-[60px] bg-[#1e293b] border-b border-[#475569] z-50">
      <div className="flex items-center justify-between h-full px-4">
        {/* Logo和标题 */}
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-bold text-white">项目管理系统</h1>
        </div>

        {/* 全局搜索 */}
        <div className="flex-1 max-w-xl mx-8">
          <GlobalSearch />
        </div>

        {/* 右侧功能按钮 */}
        <div className="flex items-center space-x-4">
          {/* 用户菜单 */}
          <UserMenu />
        </div>
      </div>
    </header>
  );
}