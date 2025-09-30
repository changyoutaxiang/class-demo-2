"use client";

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
  ChevronRight,
} from "lucide-react";
import { usePageContext } from "@/contexts/page-context";

// Sidebar组件 - 带有动态当前项目显示
export function Sidebar() {
  const pathname = usePathname();
  const { currentProjectId, currentProjectName } = usePageContext();

  const navigation = [
    { name: "仪表盘", href: "/", icon: LayoutDashboard },
    { name: "项目管理", href: "/projects", icon: FolderOpen },
    { name: "项目模板", href: "/templates", icon: FileText },
    { name: "记事本", href: "/notebooks", icon: BookOpen },
    { name: "看板视图", href: "/kanban", icon: Kanban },
    { name: "成本管理", href: "/budgets", icon: DollarSign },
    { name: "AI中心", href: "/ai", icon: Brain },
  ];


  return (
    <aside className="fixed left-0 top-[60px] bottom-0 w-[280px] bg-[#1e293b] border-r border-[#475569] overflow-y-auto">
      <div className="flex flex-col h-full">
        <div className="flex-1 p-4">
          {/* 主导航 */}
          <nav className="space-y-1">
            {navigation.map((item) => {
              const isActive = pathname === item.href;
              const isProjectDetail = pathname.startsWith("/projects/") && !pathname.endsWith("/projects");
              const showCurrentProject = item.href === "/projects" && currentProjectId && currentProjectName;

              return (
                <div key={item.name}>
                  <Link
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

                  {/* 当前项目子菜单 */}
                  {showCurrentProject && (
                    <Link
                      href={`/projects/${currentProjectId}`}
                      className={cn(
                        "flex items-center pl-11 pr-3 py-2 mt-1 rounded-md text-sm transition-colors",
                        isProjectDetail
                          ? "bg-[#3b82f6]/20 text-[#3b82f6] font-medium"
                          : "text-gray-400 hover:bg-[#475569] hover:text-white"
                      )}
                    >
                      <ChevronRight className="h-4 w-4 mr-2" />
                      <span className="truncate">{currentProjectName}</span>
                    </Link>
                  )}
                </div>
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