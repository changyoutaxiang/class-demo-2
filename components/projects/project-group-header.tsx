"use client";

import { ChevronRight, FolderOpen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getGroupTitleStyles, isImportantGroup } from "@/components/projects/group-theme";

/**
 * 项目组标题组件
 *
 * 优化点：
 * - 纯展示组件，无状态逻辑
 * - 主题样式预计算缓存
 * - 支持动画和交互
 */

interface ProjectGroupHeaderProps {
  group: any;
  groupIndex: number;
  isExpanded: boolean;
  projectCount: number;
  onToggle: () => void;
  onCreateProject: () => void;
  theme: ReturnType<typeof getGroupTitleStyles>;
}

export function ProjectGroupHeader({
  group,
  groupIndex,
  isExpanded,
  projectCount,
  onToggle,
  onCreateProject,
  theme
}: ProjectGroupHeaderProps) {
  // 重要项目组的特殊处理
  const isImportant = isImportantGroup(group.name);
  const BgIcon = theme.bgIcon;

  return (
    <div className={`group relative ${theme.container}`}>
      {/* 背景装饰图标 */}
      <div className="absolute inset-0 opacity-5 pointer-events-none">
        <BgIcon className="absolute top-4 right-4 w-16 h-16 text-white/10" />
      </div>

      {/* 标题栏 */}
      <div
        className="flex items-center justify-between p-4 cursor-pointer"
        onClick={onToggle}
        role="button"
        aria-expanded={isExpanded}
        aria-label={`${isExpanded ? '折叠' : '展开'}项目组 ${group.name}`}
      >
        <div className="flex items-center gap-3">
          {/* 展开/折叠图标 */}
          <ChevronRight
            className={`h-5 w-5 text-gray-400 transition-transform duration-200 ${
              isExpanded ? 'rotate-90' : ''
            }`}
          />

          {/* 文件夹图标 */}
          <FolderOpen className={`h-5 w-5 ${theme.icon}`} />

          {/* 组名称 */}
          <h3 className={`text-lg font-semibold ${theme.text}`}>{group.name}</h3>

          {/* 项目数量徽章 */}
          <div className={`px-2 py-1 rounded-full text-xs font-medium border ${theme.badge}`}>
            {projectCount}
          </div>

          {/* 重要标记 */}
          {isImportant && (
            <div className="ml-2 px-2 py-0.5 rounded text-xs bg-purple-500/20 text-purple-300 border border-purple-400/30">
              重要
            </div>
          )}
        </div>

        {/* 创建项目按钮（仅展开时显示） */}
        {isExpanded && (
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onCreateProject();
            }}
            className="bg-[#3b82f6] hover:bg-[#2563eb] text-white"
          >
            <Plus className="h-3 w-3 mr-1" />
            在此组创建项目
          </Button>
        )}
      </div>
    </div>
  );
}

export default ProjectGroupHeader;