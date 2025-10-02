"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/store/ui-store";
import {
  LayoutDashboard,
  FolderOpen,
  Kanban,
  Settings,
  FileText,
  BookOpen,
  DollarSign,
  Brain,
  Cog,
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// 导航项类型定义
interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
}

// 主导航配置
const MAIN_NAVIGATION: NavItem[] = [
  { name: "仪表盘", href: "/", icon: LayoutDashboard },
  { name: "项目管理", href: "/projects", icon: FolderOpen },
  { name: "项目模板", href: "/templates", icon: FileText },
  { name: "记事本", href: "/notebooks", icon: BookOpen },
  { name: "看板视图", href: "/kanban", icon: Kanban },
  { name: "成本管理", href: "/budgets", icon: DollarSign },
  { name: "AI中心", href: "/ai", icon: Brain },
];

// 设置导航配置
const SETTINGS_NAVIGATION: NavItem[] = [
  { name: "AI配置", href: "/settings/ai-config", icon: Cog },
  { name: "设置", href: "/settings", icon: Settings },
];

// 导航项组件
interface NavItemComponentProps {
  item: NavItem;
  isActive: boolean;
  isCollapsed: boolean;
}

function NavItemComponent({
  item,
  isActive,
  isCollapsed,
}: NavItemComponentProps) {
  const linkContent = (
    <Link
      href={item.href}
      className={cn(
        "relative flex items-center rounded-lg text-sm font-medium",
        "transition-all duration-200 ease-in-out group",
        isCollapsed ? "justify-center h-12 w-12 mx-auto" : "px-3 py-2.5",
        isActive
          ? "bg-gradient-to-r from-[#3b82f6] to-[#2563eb] text-white shadow-lg"
          : "text-gray-300 hover:bg-white/5 hover:text-white",
      )}
    >
      {/* 激活状态指示器 */}
      {isActive && (
        <div
          className={cn(
            "absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-white rounded-r-full",
            isCollapsed ? "-left-2" : "-left-4",
          )}
        />
      )}

      <item.icon
        className={cn(
          "h-5 w-5 transition-transform duration-200",
          !isCollapsed && "mr-3",
          "group-hover:scale-110",
        )}
      />

      {!isCollapsed && (
        <span className="truncate font-medium">{item.name}</span>
      )}

      {/* 悬停效果 - 折叠状态 */}
      {isCollapsed && !isActive && (
        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#3b82f6]/0 to-[#2563eb]/0 group-hover:from-[#3b82f6]/10 group-hover:to-[#2563eb]/10 transition-all duration-200" />
      )}
    </Link>
  );

  // 折叠时显示工具提示
  if (isCollapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
        <TooltipContent
          side="right"
          className="bg-[#1e293b]/95 backdrop-blur text-white border-[#3b82f6]/20 font-medium"
        >
          <p>{item.name}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return linkContent;
}

// Sidebar组件 - 全局导航
export function Sidebar() {
  const pathname = usePathname();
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
    <aside
      className={cn(
        "fixed left-0 top-[60px] bottom-0 bg-gradient-to-b from-[#1e293b] to-[#1a2332] border-r border-[#2d3748] overflow-y-auto transition-all duration-300 ease-in-out z-40 will-change-[width] shadow-2xl",
        sidebarCollapsed ? "w-[68px]" : "w-[280px]",
      )}
    >
      <TooltipProvider delayDuration={0}>
        {/* 折叠按钮 - 更优雅的设计 */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleSidebarCollapse}
              className={cn(
                "absolute -right-4 top-6 z-50 h-8 w-8 rounded-xl",
                "bg-gradient-to-br from-[#3b82f6] to-[#2563eb]",
                "hover:from-[#2563eb] hover:to-[#1d4ed8]",
                "text-white shadow-lg hover:shadow-xl",
                "transition-all duration-200 ease-in-out",
                "border border-white/10",
                "backdrop-blur-sm",
                "group",
              )}
              aria-label={sidebarCollapsed ? "展开侧边栏" : "折叠侧边栏"}
            >
              <ChevronLeft
                className={cn(
                  "h-4 w-4 transition-transform duration-300",
                  sidebarCollapsed && "rotate-180",
                  "group-hover:scale-110",
                )}
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent
            side={sidebarCollapsed ? "right" : "left"}
            className="bg-[#1e293b]/95 backdrop-blur text-white border-[#3b82f6]/20"
          >
            <p className="font-medium">
              {sidebarCollapsed ? "展开侧边栏" : "折叠侧边栏"} (⌘B)
            </p>
          </TooltipContent>
        </Tooltip>
        <div className="flex flex-col h-full">
          <div className={cn("flex-1", sidebarCollapsed ? "py-4 px-3" : "p-4")}>
            {/* Logo区域 - 可选 */}
            <div
              className={cn(
                "mb-6 flex items-center justify-center",
                "h-12 rounded-lg bg-gradient-to-br from-white/5 to-white/10",
                "backdrop-blur-sm border border-white/10",
              )}
            >
              {sidebarCollapsed ? (
                <span className="text-lg font-bold text-white">PM</span>
              ) : (
                <span className="text-sm font-bold text-white">
                  项目管理系统
                </span>
              )}
            </div>

            {/* 主导航 */}
            <nav className="space-y-2">
              {MAIN_NAVIGATION.map((item) => (
                <NavItemComponent
                  key={item.href}
                  item={item}
                  isActive={pathname === item.href}
                  isCollapsed={sidebarCollapsed}
                />
              ))}
            </nav>
          </div>

          {/* 底部设置链接 */}
          <div
            className={cn(
              "border-t border-white/10",
              sidebarCollapsed ? "py-4 px-3" : "p-4",
            )}
          >
            <nav className="space-y-2">
              {SETTINGS_NAVIGATION.map((item) => (
                <NavItemComponent
                  key={item.href}
                  item={item}
                  isActive={pathname === item.href}
                  isCollapsed={sidebarCollapsed}
                />
              ))}
            </nav>
          </div>
        </div>
      </TooltipProvider>
    </aside>
  );
}
