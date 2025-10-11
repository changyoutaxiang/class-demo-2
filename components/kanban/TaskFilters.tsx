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
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="flex flex-row gap-3 items-center flex-1">
          <Select
            value={selectedGroup}
            onValueChange={onGroupChange}
            aria-label="选择项目组"
          >
            <SelectTrigger className="flex-1 sm:flex-initial sm:w-auto sm:min-w-[160px] md:min-w-[180px] h-10 bg-[#1e293b] border-[#475569] text-white">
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
            aria-label="选择项目"
          >
            <SelectTrigger className="flex-1 sm:flex-initial sm:w-auto sm:min-w-[180px] md:min-w-[220px] h-10 bg-[#1e293b] border-[#475569] text-white">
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

        {/* 新建按钮 - 小屏幕独占一行，大屏幕紧挨着下拉菜单 */}
        {projectId && (
          <Button
            onClick={onCreateTask}
            className="bg-[#3b82f6] hover:bg-[#2563eb] text-white h-10 px-4 w-full sm:w-auto whitespace-nowrap shrink-0"
            aria-label="新建任务"
          >
            <Plus className="h-4 w-4 mr-2" />
            <span>新建任务</span>
          </Button>
        )}
      </div>
    </div>
  );
}