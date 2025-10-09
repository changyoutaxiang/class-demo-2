"use client";

/**
 * 用户过滤按钮组件
 *
 * 功能：
 * - 提供"全部项目" / "我创建的"切换按钮
 * - 集成 Zustand store 管理状态
 * - 支持自定义样式和尺寸
 */

import { Button } from "@/components/ui/button";
import { Users, User } from "lucide-react";
import { useFilterStore } from "@/lib/stores/filter-store";

interface UserFilterProps {
  // 按钮尺寸
  size?: "sm" | "default" | "lg";
  // 自定义类名
  className?: string;
  // 是否显示图标
  showIcon?: boolean;
  // 是否显示文字
  showText?: boolean;
}

export function UserFilter({
  size = "sm",
  className = "",
  showIcon = true,
  showText = true,
}: UserFilterProps) {
  const { showOnlyMyProjects, toggleFilter } = useFilterStore();

  return (
    <Button
      variant="outline"
      size={size}
      onClick={toggleFilter}
      className={`border-[#475569] ${
        showOnlyMyProjects
          ? "text-blue-400 bg-blue-500/10 hover:bg-blue-500/20"
          : "text-gray-300 hover:bg-[#475569]"
      } ${className}`}
      title={showOnlyMyProjects ? "显示全部项目" : "只显示我创建的项目"}
    >
      {showIcon && (
        showOnlyMyProjects ? (
          <User className="h-4 w-4 mr-2" />
        ) : (
          <Users className="h-4 w-4 mr-2" />
        )
      )}
      {showText && (
        <span className="hidden md:inline">
          {showOnlyMyProjects ? "我创建的" : "全部项目"}
        </span>
      )}
    </Button>
  );
}
