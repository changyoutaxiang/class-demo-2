"use client";

import { useRouter } from 'next/navigation';
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Filter, Plus } from "lucide-react";

interface TaskFiltersProps {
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
      {/* 筛选器和新建按钮 */}
      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-start sm:items-center">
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

        {/* 新建按钮 - 移动到下拉菜单右侧 */}
        {projectId && (
          <Button
            onClick={onCreateTask}
            className="bg-[#3b82f6] hover:bg-[#2563eb] text-white min-h-[44px] min-w-[44px] sm:min-w-auto whitespace-nowrap shrink-0 sm:ml-auto"
            aria-label="新建任务"
          >
            <Plus className="h-5 w-5 sm:h-4 sm:w-4 sm:mr-2" />
            <span className="hidden sm:inline">新建任务</span>
          </Button>
        )}
      </div>
    </div>
  );
}