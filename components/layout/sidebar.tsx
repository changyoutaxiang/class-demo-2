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

function NavItemComponent({ item, isActive, isCollapsed }: NavItemComponentProps) {
  const linkContent = (
    <Link
      href={item.href}
      className={cn(
        "flex items-center rounded-md text-sm font-medium transition-colors",
        isCollapsed ? "justify-center px-2 py-2" : "px-3 py-2",
        isActive
          ? "bg-[#3b82f6] text-white"
          : "text-gray-300 hover:bg-[#475569] hover:text-white"
      )}
    >
      <item.icon className={cn("h-5 w-5", !isCollapsed && "mr-3")} />
      {!isCollapsed && (
        <span className="truncate">{item.name}</span>
      )}
    </Link>
  );

  // 折叠时显示工具提示
  if (isCollapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          {linkContent}
        </TooltipTrigger>
        <TooltipContent side="right" className="bg-[#1e293b] text-white border-[#475569]">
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
        "fixed left-0 top-[60px] bottom-0 bg-[#1e293b] border-r border-[#475569] overflow-y-auto transition-all duration-300 ease-in-out z-40 will-change-[width]",
        sidebarCollapsed ? "w-[80px]" : "w-[280px]"
      )}
    >
      <TooltipProvider delayDuration={0}>
        {/* 折叠按钮 */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleSidebarCollapse}
              className={cn(
                "absolute -right-3 top-4 z-50 h-6 w-6 rounded-full bg-[#3b82f6] hover:bg-[#2563eb] text-white shadow-md transition-all",
                sidebarCollapsed && "rotate-180"
              )}
              aria-label={sidebarCollapsed ? "展开侧边栏" : "折叠侧边栏"}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side={sidebarCollapsed ? "right" : "left"}>
            <p>{sidebarCollapsed ? "展开侧边栏" : "折叠侧边栏"} (⌘B)</p>
          </TooltipContent>
        </Tooltip>
        <div className="flex flex-col h-full">
          <div className={cn("flex-1", sidebarCollapsed ? "p-2" : "p-4")}>
            {/* 主导航 */}
            <nav className="space-y-1">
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
          <div className={cn("border-t border-[#475569]", sidebarCollapsed ? "p-2" : "p-4")}>
            <nav className="space-y-1">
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