"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Filter, Plus } from "lucide-react";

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
  return (
    <div className="flex gap-4 items-center">
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
        <Input
          type="search"
          placeholder="搜索任务..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10 bg-[#1e293b] border-[#475569] text-white placeholder-gray-400"
        />
      </div>

      <Select value={selectedGroup} onValueChange={onGroupChange}>
        <SelectTrigger className="w-[200px] bg-[#1e293b] border-[#475569] text-white">
          <Filter className="h-4 w-4 mr-2" />
          <SelectValue placeholder="选择项目组" />
        </SelectTrigger>
        <SelectContent className="bg-[#1e293b] border-[#475569]">
          <SelectItem value="all" className="text-white">所有项目组</SelectItem>
          {projectGroups.map((group) => (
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
            window.location.href = '/kanban';
          } else {
            onProjectChange(value);
            window.location.href = `/kanban?projectId=${value}`;
          }
        }}
      >
        <SelectTrigger className="w-[250px] bg-[#1e293b] border-[#475569] text-white">
          <SelectValue placeholder="选择项目查看任务" />
        </SelectTrigger>
        <SelectContent className="bg-[#1e293b] border-[#475569]">
          <SelectItem value="none" className="text-white">未选择项目</SelectItem>
          {projects.map((project) => (
            <SelectItem key={project.id} value={project.id} className="text-white">
              {project.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {projectId && (
        <Button
          onClick={onCreateTask}
          className="bg-[#3b82f6] hover:bg-[#2563eb] text-white"
        >
          <Plus className="h-4 w-4 mr-2" />
          新建任务
        </Button>
      )}
    </div>
  );
}