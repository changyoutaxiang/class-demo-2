"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface Project {
  id: string;
  name: string;
  progress_percentage: number;
  completedTasks: number;
  totalTasks: number;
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

export function CollapsibleProjectProgress({
  projectGroups,
  onProjectClick,
}: CollapsibleProjectProgressProps) {
  // 默认全部展开
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    new Set(projectGroups.map(g => g.id))
  );

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(groupId)) {
        newSet.delete(groupId);
      } else {
        newSet.add(groupId);
      }
      return newSet;
    });
  };

  const handleProjectClick = (projectId: string) => {
    if (onProjectClick) {
      onProjectClick(projectId);
    }
  };

  return (
    <div className="space-y-4">
      {projectGroups.map((group) => {
        const isExpanded = expandedGroups.has(group.id);
        const totalProjects = group.projects.length;
        const completedProjects = group.projects.filter(
          p => p.progress_percentage === 100
        ).length;

        return (
          <div key={group.id} className="space-y-2">
            {/* 项目组标题 - 可折叠 */}
            <button
              onClick={() => toggleGroup(group.id)}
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
                  ({completedProjects}/{totalProjects})
                </span>
              </div>

              {/* 项目组整体进度 */}
              <div className="flex items-center gap-2">
                <div className="w-24 h-1.5 bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-300"
                    style={{
                      width: `${totalProjects > 0
                        ? Math.round((completedProjects / totalProjects) * 100)
                        : 0}%`
                    }}
                  />
                </div>
                <span className="text-xs text-gray-400 min-w-[3rem] text-right">
                  {totalProjects > 0
                    ? Math.round((completedProjects / totalProjects) * 100)
                    : 0}%
                </span>
              </div>
            </button>

            {/* 项目列表 - 折叠内容 */}
            {isExpanded && (
              <div className="ml-6">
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
                            {project.completedTasks}/{project.totalTasks} 任务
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
}