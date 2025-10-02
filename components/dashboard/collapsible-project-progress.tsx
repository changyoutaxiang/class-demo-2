"use client";

import React, { useState, useCallback, memo, useMemo, useEffect, useRef } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface Project {
  id: string;
  name: string;
  progress_percentage: number;
  completedTasks: number;
  totalTasks: number;
  actualTasks?: number; // 实际任务数(排除planning和pending状态)
}

interface ProjectGroup {
  id: string;
  name: string;
  projects: Project[];
}

interface CollapsibleProjectProgressProps {
  projectGroups: ProjectGroup[];
  onProjectClick?: (projectId: string) => void;
}

// ✅ 使用 React.memo 优化渲染性能,带自定义比较函数
export const CollapsibleProjectProgress = memo(function CollapsibleProjectProgress({
  projectGroups,
  onProjectClick,
}: CollapsibleProjectProgressProps) {
  // 默认全部展开(使用惰性初始化)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    () => new Set(projectGroups.map(g => g.id))
  );

  // ✅ 同步projectGroups变化,确保新项目组默认展开
  useEffect(() => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev);
      // 添加新的项目组ID
      projectGroups.forEach(group => {
        if (!newSet.has(group.id)) {
          newSet.add(group.id);
        }
      });
      // 移除已删除的项目组ID
      const currentGroupIds = new Set(projectGroups.map(g => g.id));
      for (const id of newSet) {
        if (!currentGroupIds.has(id)) {
          newSet.delete(id);
        }
      }
      return newSet;
    });
  }, [projectGroups]);

  // ✅ 缓存统计计算,避免每次渲染都重新计算
  const groupStats = useMemo(() => {
    return projectGroups.map(group => {
      const completedProjects = group.projects.filter(
        p => p.progress_percentage === 100
      ).length;
      const totalProjects = group.projects.length;
      return {
        ...group,
        totalProjects,
        completedProjects,
        completionRate: totalProjects > 0
          ? Math.round((completedProjects / totalProjects) * 100)
          : 0
      };
    });
  }, [projectGroups]);

  // ✅ 使用useRef保持回调引用稳定,避免依赖onProjectClick变化
  const onProjectClickRef = useRef(onProjectClick);
  useEffect(() => {
    onProjectClickRef.current = onProjectClick;
  }, [onProjectClick]);

  // ✅ 使用 useCallback 缓存回调函数，避免子组件不必要的重渲染
  const toggleGroup = useCallback((groupId: string) => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(groupId)) {
        newSet.delete(groupId);
      } else {
        newSet.add(groupId);
      }
      return newSet;
    });
  }, []);

  const handleProjectClick = useCallback((projectId: string) => {
    onProjectClickRef.current?.(projectId);
  }, []);

  return (
    <div className="space-y-4">
      {groupStats.map((group) => {
        const isExpanded = expandedGroups.has(group.id);

        return (
          <div key={group.id} className="space-y-2">
            {/* 项目组标题 - 可折叠 */}
            <button
              onClick={() => toggleGroup(group.id)}
              aria-expanded={isExpanded}
              aria-controls={`group-${group.id}-projects`}
              className="w-full flex items-center justify-between p-3 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] transition-colors"
            >
              <div className="flex items-center gap-2">
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4 text-gray-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-gray-400" />
                )}
                <span className="text-sm font-medium text-gray-300">
                  {group.name}
                </span>
                <span className="text-xs text-gray-500">
                  ({group.completedProjects}/{group.totalProjects})
                </span>
              </div>

              {/* 项目组整体进度 */}
              <div className="flex items-center gap-2">
                <div className="w-24 h-1.5 bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-300"
                    style={{ width: `${group.completionRate}%` }}
                  />
                </div>
                <span className="text-xs text-gray-400 min-w-[3rem] text-right">
                  {group.completionRate}%
                </span>
              </div>
            </button>

            {/* 项目列表 - 折叠内容 */}
            {isExpanded && (
              <div id={`group-${group.id}-projects`} className="ml-6">
                {group.projects.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {group.projects.map((project) => (
                      <div
                        key={project.id}
                        onClick={() => handleProjectClick(project.id)}
                        className="cursor-pointer hover:bg-[#0f172a] p-2 rounded-lg transition-colors"
                      >
                        <div className="flex justify-between items-center text-sm mb-2">
                          <span className="text-gray-300 truncate flex-1">
                            {project.name}
                          </span>
                          <span className="text-gray-400 text-xs ml-4 shrink-0">
                            {project.completedTasks}/{project.actualTasks ?? project.totalTasks} 任务
                          </span>
                        </div>
                        <div className="w-full bg-gray-700 rounded-full h-2 overflow-hidden">
                          <div
                            className={cn(
                              "h-2 rounded-full transition-all duration-300",
                              project.progress_percentage === 100
                                ? "bg-green-500"
                                : project.progress_percentage >= 50
                                ? "bg-blue-500"
                                : "bg-yellow-500"
                            )}
                            style={{ width: `${project.progress_percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-gray-500 text-sm py-2 pl-2">
                    暂无项目
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}, (prevProps, nextProps) => {
  // ✅ 自定义比较函数,深度比较projectGroups关键字段
  if (prevProps.projectGroups.length !== nextProps.projectGroups.length) {
    return false;
  }

  for (let i = 0; i < prevProps.projectGroups.length; i++) {
    const prevGroup = prevProps.projectGroups[i];
    const nextGroup = nextProps.projectGroups[i];

    if (prevGroup.id !== nextGroup.id ||
        prevGroup.name !== nextGroup.name ||
        prevGroup.projects.length !== nextGroup.projects.length) {
      return false;
    }

    // 比较projects数组的关键字段
    for (let j = 0; j < prevGroup.projects.length; j++) {
      const prevProject = prevGroup.projects[j];
      const nextProject = nextGroup.projects[j];

      if (prevProject.id !== nextProject.id ||
          prevProject.name !== nextProject.name ||
          prevProject.progress_percentage !== nextProject.progress_percentage ||
          prevProject.completedTasks !== nextProject.completedTasks ||
          prevProject.totalTasks !== nextProject.totalTasks ||
          prevProject.actualTasks !== nextProject.actualTasks) {
        return false;
      }
    }
  }

  return prevProps.onProjectClick === nextProps.onProjectClick;
});