"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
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
  Sparkles,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuickCreatePanel } from "@/components/ai/quick-create-panel";
import { usePageContext } from "@/contexts/page-context";

// 导航项类型定义
interface NavItem {
  name: string;
  href?: string;
  icon: LucideIcon;
  onClick?: () => void;
  showBadge?: boolean;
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

interface MobileSidebarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileSidebar({ open, onOpenChange }: MobileSidebarProps) {
  const pathname = usePathname();
  const [isAIPanelOpen, setIsAIPanelOpen] = useState(false);
  const { currentProjectId, currentProjectName } = usePageContext();

  // AI助手导航项
  const aiAssistantItem: NavItem = {
    name: "AI助手",
    icon: Sparkles,
    onClick: () => {
      setIsAIPanelOpen(true);
      onOpenChange(false); // 关闭侧边栏
    },
    showBadge: true
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="left"
          className="w-[280px] p-0 bg-gradient-to-b from-[#1e293b] to-[#1a2332] border-r border-[#2d3748]"
        >
          {/* 头部 */}
          <SheetHeader className="p-6 pb-4 border-b border-[#2d3748]">
            <div className="flex items-center justify-between">
              <SheetTitle className="text-white text-lg font-bold">
                项目管理系统
              </SheetTitle>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onOpenChange(false)}
                className="h-8 w-8 text-gray-400 hover:text-white hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </SheetHeader>

          {/* 主导航 */}
          <nav className="px-4 py-4 space-y-1">
            {MAIN_NAVIGATION.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href!}
                  onClick={() => onOpenChange(false)}
                  className={`
                    flex items-center gap-3 px-4 py-3 rounded-lg
                    transition-all duration-200
                    ${isActive
                      ? "bg-gradient-to-r from-[#3b82f6] to-[#2563eb] text-white shadow-lg"
                      : "text-gray-300 hover:bg-white/5 hover:text-white"
                    }
                  `}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  <span className="font-medium">{item.name}</span>
                </Link>
              );
            })}

            {/* AI助手按钮 */}
            <button
              onClick={aiAssistantItem.onClick}
              className="
                w-full flex items-center gap-3 px-4 py-3 rounded-lg
                text-gray-300 hover:bg-white/5 hover:text-white
                transition-all duration-200
                relative
              "
            >
              <aiAssistantItem.icon className="h-5 w-5 shrink-0" />
              <span className="font-medium">{aiAssistantItem.name}</span>
              {aiAssistantItem.showBadge && (
                <div className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full" />
              )}
            </button>
          </nav>

          <Separator className="bg-white/10" />

          {/* 设置导航 */}
          <nav className="px-4 py-4 space-y-1">
            {SETTINGS_NAVIGATION.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href!}
                  onClick={() => onOpenChange(false)}
                  className={`
                    flex items-center gap-3 px-4 py-3 rounded-lg
                    transition-all duration-200
                    ${isActive
                      ? "bg-gradient-to-r from-[#3b82f6] to-[#2563eb] text-white shadow-lg"
                      : "text-gray-300 hover:bg-white/5 hover:text-white"
                    }
                  `}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  <span className="font-medium">{item.name}</span>
                </Link>
              );
            })}
          </nav>

          {/* 底部提示 */}
          <div className="absolute bottom-4 left-4 right-4">
            <div className="bg-[#0f172a] rounded-lg p-3 border border-[#3b82f6]/20">
              <p className="text-xs text-gray-400 text-center">
                💡 在桌面端可使用侧边栏快速导航
              </p>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* AI快速创建面板 */}
      <QuickCreatePanel
        type="auto"
        isOpen={isAIPanelOpen}
        onClose={() => setIsAIPanelOpen(false)}
        contextProjectId={currentProjectId}
        contextProjectName={currentProjectName}
      />
    </>
  );
}
