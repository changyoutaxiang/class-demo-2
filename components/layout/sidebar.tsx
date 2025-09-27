"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  FolderOpen,
  Kanban,
  Calendar,
  BarChart3,
  Settings,
  FileText,
  GanttChart,
  BookOpen,
  Shield,
  DollarSign,
  Users,
  Clock,
  Brain,
  Cog,
} from "lucide-react";

// Sidebar组件 - 简化版，移除项目组部分
export function Sidebar() {
  const pathname = usePathname();

  const navigation = [
    { name: "仪表盘", href: "/", icon: LayoutDashboard },
    { name: "项目管理", href: "/projects", icon: FolderOpen },
    { name: "项目模板", href: "/templates", icon: FileText },
    { name: "记事本", href: "/notebooks", icon: BookOpen },
    { name: "看板视图", href: "/kanban", icon: Kanban },
    { name: "甘特图", href: "/gantt", icon: GanttChart },
    { name: "日历视图", href: "/calendar", icon: Calendar },
    { name: "风险管理", href: "/risks", icon: Shield },
    { name: "成本管理", href: "/budgets", icon: DollarSign },
    { name: "资源管理", href: "/resources", icon: Users },
    { name: "时间管理", href: "/time-management", icon: Clock },
    { name: "AI中心", href: "/ai", icon: Brain },
    { name: "报表统计", href: "/reports", icon: BarChart3 },
  ];


  return (
    <aside className="fixed left-0 top-[60px] bottom-0 w-[280px] bg-[#1e293b] border-r border-[#475569] overflow-y-auto">
      <div className="flex flex-col h-full">
        <div className="flex-1 p-4">
          {/* 主导航 */}
          <nav className="space-y-1">
            {navigation.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors",
                    isActive
                      ? "bg-[#3b82f6] text-white"
                      : "text-gray-300 hover:bg-[#475569] hover:text-white"
                  )}
                >
                  <item.icon className="h-5 w-5 mr-3" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* 底部设置链接 */}
        <div className="p-4 border-t border-[#475569]">
          <nav className="space-y-1">
            <Link
              href="/settings/ai-config"
              className={cn(
                "flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors",
                pathname === "/settings/ai-config"
                  ? "bg-[#3b82f6] text-white"
                  : "text-gray-300 hover:bg-[#475569] hover:text-white"
              )}
            >
              <Cog className="h-5 w-5 mr-3" />
              AI配置
            </Link>
            <Link
              href="/settings"
              className={cn(
                "flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors",
                pathname === "/settings"
                  ? "bg-[#3b82f6] text-white"
                  : "text-gray-300 hover:bg-[#475569] hover:text-white"
              )}
            >
              <Settings className="h-5 w-5 mr-3" />
              设置
            </Link>
          </nav>
        </div>
      </div>
    </aside>
  );
}