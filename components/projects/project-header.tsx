"use client";

import { Button } from "@/components/ui/button";
import { Plus, Maximize2, Minimize2, Archive } from "lucide-react";

/**
 * 项目页面标题栏组件
 *
 * 优化点：
 * - 独立组件，减少主组件复杂度
 * - 纯展示组件，无状态逻辑
 * - 支持懒加载
 */

interface ProjectHeaderProps {
  showArchived: boolean;
  onToggleArchived: () => void;
  onCreateProject: () => void;
  allExpanded: boolean;
  onToggleAllGroups: () => void;
}

export function ProjectHeader({
  showArchived,
  onToggleArchived,
  onCreateProject,
  allExpanded,
  onToggleAllGroups
}: ProjectHeaderProps) {
  return (
    <div className="space-y-4">
      {/* 页面标题和操作栏 - 响应式优化 */}
      <div className="space-y-4">
        {/* 标题区域 */}
        <div className="flex justify-between items-start gap-4">
          <div className="flex-1 min-w-0">
            {/* 已移除：页面主标题 h2 与副标题 p */}
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            {/* 展开/折叠所有组 */}
            <Button
              variant="outline"
              size="sm"
              onClick={onToggleAllGroups}
              className="border-[#475569] text-gray-300 hover:bg-[#475569] whitespace-nowrap"
            >
              {allExpanded ? (
                <>
                  <Minimize2 className="h-4 w-4 mr-1" />
                  全部折叠
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4 mr-1" />
                  全部展开
                </>
              )}
            </Button>

            {/* 归档项目切换 */}
            <Button
              variant="outline"
              size="sm"
              onClick={onToggleArchived}
              className={`border-[#475569] whitespace-nowrap ${
                showArchived
                  ? 'bg-[#475569] text-white'
                  : 'text-gray-300 hover:bg-[#475569]'
              }`}
            >
              <Archive className="h-4 w-4 mr-1" />
              {showArchived ? '显示活跃项目' : '显示归档项目'}
            </Button>

            {/* 创建项目按钮 */}
            <Button
              onClick={onCreateProject}
              className="bg-[#3b82f6] hover:bg-[#2563eb] text-white whitespace-nowrap"
            >
              <Plus className="h-4 w-4 mr-1" />
              创建项目
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProjectHeader;