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
  ChevronDown,
  ChevronRight,
  Plus,
  Briefcase,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FIXED_PROJECT_GROUPS } from "@/types/database";

// Sidebar组件 - PRD 3.2.3定义：宽度280px
export function Sidebar() {
  const pathname = usePathname();
  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);

  const toggleGroup = (groupName: string) => {
    setExpandedGroups((prev) =>
      prev.includes(groupName)
        ? prev.filter((g) => g !== groupName)
        : [...prev, groupName]
    );
  };

  const navigation = [
    { name: "仪表盘", href: "/", icon: LayoutDashboard },
    { name: "项目管理", href: "/projects", icon: FolderOpen },
    { name: "看板视图", href: "/kanban", icon: Kanban },
    { name: "甘特图", href: "/gantt", icon: BarChart3 },
    { name: "日历视图", href: "/calendar", icon: Calendar },
    { name: "报表统计", href: "/reports", icon: BarChart3 },
  ];

  return (
    <aside className="fixed left-0 top-[60px] bottom-0 w-[280px] bg-[#1e293b] border-r border-[#475569] overflow-y-auto">
      <div className="p-4">
        {/* 快速操作 */}
        <div className="mb-6">
          <Button className="w-full bg-[#3b82f6] hover:bg-[#2563eb] text-white">
            <Plus className="h-4 w-4 mr-2" />
            新建项目
          </Button>
        </div>

        {/* 主导航 */}
        <nav className="space-y-1 mb-6">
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

        {/* 项目组导航 */}
        <div>
          <h3 className="px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            项目组
          </h3>
          <div className="space-y-1">
            {FIXED_PROJECT_GROUPS.map((group) => {
              const isExpanded = expandedGroups.includes(group.name);
              return (
                <div key={group.name}>
                  <button
                    onClick={() => toggleGroup(group.name)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium text-gray-300 hover:bg-[#475569] hover:text-white transition-colors"
                  >
                    <div className="flex items-center">
                      <Briefcase className="h-4 w-4 mr-2" />
                      {group.name}
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>
                  {isExpanded && (
                    <div className="ml-6 mt-1 space-y-1">
                      <div className="px-3 py-1 text-xs text-gray-400">
                        暂无项目
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 设置 */}
        <div className="mt-8 pt-4 border-t border-[#475569]">
          <Link
            href="/settings"
            className="flex items-center px-3 py-2 rounded-md text-sm font-medium text-gray-300 hover:bg-[#475569] hover:text-white transition-colors"
          >
            <Settings className="h-5 w-5 mr-3" />
            设置
          </Link>
        </div>
      </div>
    </aside>
  );
}