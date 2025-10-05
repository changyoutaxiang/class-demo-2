"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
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
  Briefcase,
  type LucideIcon,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
  { name: "工作台", href: "/workspace", icon: Briefcase },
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

// 极简导航项组件
interface NavItemProps {
  item: NavItem;
  isActive: boolean;
}

function NavItem({ item, isActive }: NavItemProps) {
  const content = (
    <>
      {/* 激活状态指示器 */}
      {isActive && (
        <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-white rounded-r-full" />
      )}

      <item.icon className="h-7 w-7 transition-transform duration-200 group-hover:scale-110" />

      {/* 新功能提示点 */}
      {item.showBadge && (
        <div className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full" />
      )}

      {/* 悬停效果 */}
      {!isActive && (
        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#3b82f6]/0 to-[#2563eb]/0 group-hover:from-[#3b82f6]/10 group-hover:to-[#2563eb]/10 transition-all duration-200" />
      )}
    </>
  );

  const className = cn(
    "relative flex items-center justify-center h-16 w-16 mx-auto rounded-lg",
    "text-sm font-medium transition-all duration-200 ease-in-out group",
    isActive
      ? "bg-gradient-to-r from-[#3b82f6] to-[#2563eb] text-white shadow-lg"
      : "text-gray-300 hover:bg-white/5 hover:text-white",
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {item.href ? (
          <Link href={item.href} className={className} prefetch={false}>
            {content}
          </Link>
        ) : (
          <button onClick={item.onClick} className={className}>
            {content}
          </button>
        )}
      </TooltipTrigger>
      <TooltipContent
        side="right"
        className="bg-[#1e293b]/95 backdrop-blur text-white border-[#3b82f6]/20 font-medium"
      >
        <p>{item.name}</p>
      </TooltipContent>
    </Tooltip>
  );
}

// 响应式侧边栏 - 移动端隐藏，桌面端102px宽度
export function Sidebar() {
  const pathname = usePathname();
  const [isAIPanelOpen, setIsAIPanelOpen] = useState(false);
  const { currentProjectId, currentProjectName } = usePageContext();

  // 创建包含AI助手的导航项
  const navigationItems: NavItem[] = [
    ...MAIN_NAVIGATION,
    {
      name: "AI助手",
      icon: Sparkles,
      onClick: () => setIsAIPanelOpen(true),
      showBadge: true
    }
  ];

  return (
    <>
      <aside className="hidden lg:block fixed left-0 top-[60px] bottom-0 w-[102px] bg-gradient-to-b from-[#1e293b] to-[#1a2332] border-r border-[#2d3748] overflow-y-auto z-40 shadow-2xl">
        <TooltipProvider delayDuration={0}>
          <div className="flex flex-col h-full">
            <div className="flex-1 py-4 px-4">
              {/* 主导航 */}
              <nav className="space-y-2">
                {navigationItems.map((item) => (
                  <NavItem
                    key={item.name}
                    item={item}
                    isActive={pathname === item.href}
                  />
                ))}
              </nav>
            </div>

            {/* 底部设置链接 */}
            <div className="border-t border-white/10 py-4 px-4">
              <nav className="space-y-2">
                {SETTINGS_NAVIGATION.map((item) => (
                  <NavItem
                    key={item.href}
                    item={item}
                    isActive={pathname === item.href}
                  />
                ))}
              </nav>
            </div>
          </div>
        </TooltipProvider>
      </aside>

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
