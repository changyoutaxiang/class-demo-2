"use client";

import { useRouter } from 'next/navigation';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Filter, Plus, X } from "lucide-react";

interface TaskFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedGroup: string;
  onGroupChange: (group: string) => void;
  projectGroups: any[];
  selectedProject: string;
  onProjectChange: (projectId: string) => void;
  projects: any[];
  projectId: string | null;
  onCreateTask: () => void;
}

export function TaskFilters({
  searchQuery,
  onSearchChange,
  selectedGroup,
  onGroupChange,
  projectGroups,
  selectedProject,
  onProjectChange,
  projects,
  projectId,
  onCreateTask,
}: TaskFiltersProps) {
  const router = useRouter();

  return (
    <div className="space-y-3">
      {/* 第一行：搜索框 + 新建按钮 */}
      <div className="flex gap-3 items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4 pointer-events-none" />
          <Input
            type="search"
            placeholder="搜索任务..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10 pr-10 bg-[#1e293b] border-[#475569] text-white placeholder-gray-400 transition-colors focus:border-[#3b82f6] focus:ring-1 focus:ring-[#3b82f6]"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
              aria-label="清除搜索"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {projectId && (
          <Button
            onClick={onCreateTask}
            className="bg-[#3b82f6] hover:bg-[#2563eb] text-white min-h-[44px] min-w-[44px] sm:min-w-auto whitespace-nowrap shrink-0"
            aria-label="新建任务"
          >
            <Plus className="h-5 w-5 sm:h-4 sm:w-4 sm:mr-2" />
            <span className="hidden sm:inline">新建任务</span>
          </Button>
        )}
      </div>

      {/* 第二行：筛选器 */}
      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
        <Select value={selectedGroup} onValueChange={onGroupChange}>
          <SelectTrigger className="w-full sm:w-auto sm:min-w-[180px] bg-[#1e293b] border-[#475569] text-white">
            <Filter className="h-4 w-4 mr-2 shrink-0" />
            <SelectValue placeholder="选择项目组" />
          </SelectTrigger>
          <SelectContent className="bg-[#1e293b] border-[#475569]">
            <SelectItem value="all" className="text-white">所有项目组</SelectItem>
            {projectGroups.map((group: any) => (
              <SelectItem key={group.id} value={group.name} className="text-white">
                {group.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={selectedProject || "none"}
          onValueChange={(value) => {
            if (value === "none") {
              onProjectChange("");
              router.push('/kanban');
            } else {
              onProjectChange(value);
              router.push(`/kanban?projectId=${value}`);
            }
          }}
        >
          <SelectTrigger className="w-full sm:w-auto sm:min-w-[220px] bg-[#1e293b] border-[#475569] text-white">
            <SelectValue placeholder="选择项目查看任务" />
          </SelectTrigger>
          <SelectContent className="bg-[#1e293b] border-[#475569]">
            <SelectItem value="none" className="text-white">未选择项目</SelectItem>
            {projects.map((project: any) => (
              <SelectItem key={project.id} value={project.id} className="text-white">
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}