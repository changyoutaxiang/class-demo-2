"use client";

import { useEffect } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "./global-search";
import { UserMenu } from "./user-menu";
import { useRouter } from "next/navigation";
import { useUIStore } from "@/store/ui-store";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Header组件 - PRD 3.2.2定义：高度60px
export function Header() {
  const router = useRouter();
  const { sidebarCollapsed, toggleSidebarCollapse } = useUIStore();

  // 键盘快捷键支持 (Cmd/Ctrl + B)
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "b") {
        e.preventDefault();
        toggleSidebarCollapse();
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [toggleSidebarCollapse]);

  return (
    <header className="fixed top-0 left-0 right-0 h-[60px] bg-gradient-to-r from-[#1e293b] to-[#1a2332] border-b border-[#2d3748] z-50 shadow-lg">
      <div className="flex items-center justify-between h-full px-4">
        {/* 折叠按钮和标题 */}
        <div className="flex items-center">
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleSidebarCollapse}
                  className="mr-4 h-10 w-10 rounded-lg hover:bg-white/10 text-white transition-all duration-200"
                  aria-label={sidebarCollapsed ? "展开侧边栏" : "折叠侧边栏"}
                >
                  {sidebarCollapsed ? (
                    <Menu className="h-5 w-5" />
                  ) : (
                    <X className="h-5 w-5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                className="bg-[#1e293b]/95 backdrop-blur text-white border-[#3b82f6]/20"
              >
                <p className="font-medium">
                  {sidebarCollapsed ? "展开侧边栏" : "折叠侧边栏"} (⌘B)
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* 动态标题 - 只在侧边栏折叠时显示 */}
          <h1
            className={cn(
              "text-xl font-bold text-white transition-all duration-300",
              sidebarCollapsed
                ? "opacity-100 translate-x-0"
                : "opacity-0 -translate-x-4 pointer-events-none"
            )}
          >
            项目管理系统
          </h1>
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