"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "./global-search";
import { UserMenu } from "./user-menu";
import { MobileSidebar } from "./mobile-sidebar";
import { ThemeToggle } from "./theme-toggle";
import { WorkspaceFilter } from "@/app/(dashboard)/workspace/components/workspace-filter";

// 响应式Header - 移动端56px，桌面端60px
export function Header() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  return (
    <>
      <header className="fixed top-0 left-0 right-0 h-14 md:h-[60px] bg-gradient-to-r from-[#1e293b] to-[#1a2332] border-b border-[#2d3748] z-50 shadow-lg">
        <div className="flex items-center justify-between h-full px-3 md:px-4 gap-2 md:gap-4">
          {/* 移动端菜单按钮 */}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden h-10 w-10 shrink-0 text-white hover:bg-white/10"
            onClick={() => setIsMobileSidebarOpen(true)}
            aria-label="打开菜单"
          >
            <Menu className="h-6 w-6" />
          </Button>

          {/* 系统标题 */}
          <h1 className="text-lg md:text-xl font-bold text-white shrink-0">
            <span className="hidden sm:inline">项目管理系统</span>
            <span className="sm:hidden">项目管理</span>
          </h1>

          {/* 全局搜索 */}
          <div className="flex-1 max-w-xl mx-2 md:mx-8">
            <GlobalSearch />
          </div>

          {/* 右侧功能按钮 */}
          <div className="flex items-center space-x-2 md:space-x-4 shrink-0">
            {/* 全部项目过滤按钮 */}
            <WorkspaceFilter />
            {/* 主题切换 */}
            <ThemeToggle />
            {/* 用户菜单 */}
            <UserMenu />
          </div>
        </div>
      </header>

      {/* 移动端侧边栏 */}
      <MobileSidebar
        open={isMobileSidebarOpen}
        onOpenChange={setIsMobileSidebarOpen}
      />
    </>
  );
}