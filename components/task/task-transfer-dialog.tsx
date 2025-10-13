"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, ChevronRight, Package } from "lucide-react";
import { Task, Project, ProjectGroup } from "@/types";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface TaskTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task & {
    project?: {
      id: string;
      name: string;
      project_group_id: string;
    };
    subtasks?: any[];
  };
  onTransferSuccess: () => void;
}

interface ProjectWithGroup extends Project {
  project_group?: ProjectGroup;
}

export function TaskTransferDialog({
  open,
  onOpenChange,
  task,
  onTransferSuccess,
}: TaskTransferDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [targetProjectId, setTargetProjectId] = useState("");
  const [projects, setProjects] = useState<ProjectWithGroup[]>([]);
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([]);
  const [currentProject, setCurrentProject] = useState<{ name: string } | null>(null);

  // 加载当前任务所在的项目信息
  useEffect(() => {
    if (open && task.project_id) {
      loadCurrentProject();
    }
  }, [open, task.project_id]);

  // 加载项目列表
  useEffect(() => {
    if (open) {
      loadProjects();
    }
  }, [open]);

  const loadCurrentProject = async () => {
    try {
      const response = await fetch(`/api/projects/${task.project_id}`);
      if (response.ok) {
        const result = await response.json();
        // API 返回格式: { data: { ...projectData } }
        const project = result.data || result;
        console.log('当前项目数据:', project);
        setCurrentProject({ name: project.name });
      }
    } catch (error) {
      console.error('加载当前项目失败:', error);
    }
  };

  const loadProjects = async () => {
    setIsLoadingProjects(true);
    try {
      // 先获取项目组列表
      const groupsResponse = await fetch('/api/project-groups');
      if (!groupsResponse.ok) {
        throw new Error('获取项目组列表失败');
      }
      const groupsData = await groupsResponse.json();
      console.log('项目组 API 原始返回:', groupsData);

      // 项目组 API 返回格式: {success: true, data: {groups: [...]}}
      const groupList = groupsData.data?.groups || groupsData.groups || groupsData.data || groupsData;
      const finalGroupList = Array.isArray(groupList) ? groupList : [];
      console.log('项目组列表:', finalGroupList);
      setProjectGroups(finalGroupList);

      // 获取所有项目
      // 注意：limit 最大值为 100（API 验证限制）
      const response = await fetch('/api/projects?page=1&limit=100');
      if (!response.ok) {
        throw new Error('获取项目列表失败');
      }
      const result = await response.json();

      // API 返回格式: { data: { projects: [], pagination: {} } }
      const projectList = result.data?.projects || result.projects || [];

      console.log('加载的项目列表:', projectList);
      console.log('项目数量:', projectList.length);

      // 过滤掉当前任务所在的项目，并补充项目组信息
      const availableProjects = projectList
        .filter((p: ProjectWithGroup) => p.id !== task.project_id)
        .map((p: ProjectWithGroup) => {
          // 从项目组列表中查找对应的项目组
          const group = finalGroupList.find((g: ProjectGroup) => g.id === p.project_group_id);
          return {
            ...p,
            project_group: group
          };
        });

      console.log('可用项目数量:', availableProjects.length);
      console.log('补充项目组信息后的项目:', availableProjects);
      setProjects(availableProjects);
    } catch (error) {
      console.error('加载项目列表失败:', error);
      toast.error('加载项目列表失败');
    } finally {
      setIsLoadingProjects(false);
    }
  };

  const handleTransfer = async () => {
    if (!targetProjectId) {
      toast.error('请选择目标项目');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`/api/tasks/${task.id}/transfer`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_project_id: targetProjectId
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || '转移失败');
      }

      const result = await response.json();

      // 显示成功提示
      const subtasksInfo = result.affected_subtasks > 0
        ? `，包含 ${result.affected_subtasks} 个子任务`
        : '';

      toast.success(
        `任务已从「${result.source_project.group_name} > ${result.source_project.name}」转移到「${result.target_project.group_name} > ${result.target_project.name}」${subtasksInfo}`
      );

      // 关闭对话框并通知父组件刷新
      onOpenChange(false);
      onTransferSuccess();
    } catch (error) {
      console.error('转移任务失败:', error);
      const errorMessage = error instanceof Error ? error.message : '转移任务失败';
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // 按项目组分组项目
  const projectsByGroup = projectGroups.map(group => ({
    group,
    projects: projects.filter(p => p.project_group_id === group.id)
  })).filter(item => item.projects.length > 0);

  // 未分组项目
  const ungroupedProjects = projects.filter(p => !p.project_group_id);

  // 调试输出
  console.log('=== 下拉菜单数据检查 ===');
  console.log('projects 数组:', projects);
  console.log('projectGroups 数组:', projectGroups);
  console.log('projectsByGroup:', projectsByGroup);
  console.log('ungroupedProjects:', ungroupedProjects);
  console.log('总可选项目数:', projectsByGroup.reduce((acc, g) => acc + g.projects.length, 0) + ungroupedProjects.length);

  const subtasksCount = task.subtasks?.length || 0;
  const currentProjectName = currentProject?.name || task.project?.name || '加载中...';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">转移任务</DialogTitle>
          <DialogDescription className="text-gray-400">
            将任务转移到其他项目
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* 当前位置 */}
          <div className="bg-[#0f172a] rounded-lg p-3 border border-[#475569]">
            <Label className="text-sm text-gray-400 mb-1 block">当前项目</Label>
            <div className="flex items-center gap-2 text-sm">
              <Package className="h-4 w-4 text-gray-400" />
              <span className="text-white">{currentProjectName}</span>
            </div>
          </div>

          {/* 目标项目选择 */}
          <div>
            <Label className="text-sm text-gray-300 mb-2 block">
              选择目标项目 <span className="text-red-400">*</span>
            </Label>
            <Select
              value={targetProjectId}
              onValueChange={setTargetProjectId}
              disabled={isLoadingProjects}
            >
              <SelectTrigger className="bg-[#0f172a] border-[#475569] text-white">
                <SelectValue placeholder="请选择目标项目" />
              </SelectTrigger>
              <SelectContent className="bg-[#1e293b] border-[#475569] max-h-[300px]">
                {isLoadingProjects ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                    <span className="ml-2 text-gray-400 text-sm">加载中...</span>
                  </div>
                ) : projects.length === 0 ? (
                  <div className="flex items-center justify-center py-6 text-gray-400 text-sm">
                    暂无可转移的项目
                  </div>
                ) : (
                  <>
                    {/* 按项目组分组显示 */}
                    {projectsByGroup.map(({ group, projects: groupProjects }) => (
                      <SelectGroup key={group.id}>
                        <SelectLabel className="text-gray-400">
                          {group.name}
                        </SelectLabel>
                        {groupProjects.map(project => (
                          <SelectItem
                            key={project.id}
                            value={project.id}
                            className="text-white hover:bg-[#475569] pl-6"
                          >
                            <div className="flex items-center gap-2">
                              <ChevronRight className="h-3 w-3 text-gray-400" />
                              <span>{project.name}</span>
                              <Badge
                                variant="outline"
                                className="text-xs border-gray-500"
                              >
                                {project.status === 'planning' && '规划中'}
                                {project.status === 'in_progress' && '进行中'}
                                {project.status === 'completed' && '已完成'}
                                {project.status === 'archived' && '已归档'}
                              </Badge>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}

                    {/* 未分组项目 */}
                    {ungroupedProjects.length > 0 && (
                      <SelectGroup>
                        <SelectLabel className="text-gray-400">未分组</SelectLabel>
                        {ungroupedProjects.map(project => (
                          <SelectItem
                            key={project.id}
                            value={project.id}
                            className="text-white hover:bg-[#475569] pl-6"
                          >
                            <div className="flex items-center gap-2">
                              <ChevronRight className="h-3 w-3 text-gray-400" />
                              <span>{project.name}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}

                    {projects.length === 0 && (
                      <div className="text-center py-4 text-gray-400 text-sm">
                        暂无可用项目
                      </div>
                    )}
                  </>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* 警告提示 */}
          {subtasksCount > 0 && (
            <div className="bg-amber-900/20 border border-amber-700/50 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5 flex-shrink-0" />
                <div className="text-sm">
                  <p className="text-amber-200 font-medium">注意</p>
                  <p className="text-amber-300/80 mt-1">
                    将同时转移 <span className="font-semibold">{subtasksCount}</span> 个子任务
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 说明文字 */}
          <p className="text-xs text-gray-500">
            转移后，任务的项目组归属将自动更新为目标项目所在的项目组
          </p>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
            className="border-gray-400 text-gray-300 hover:bg-[#475569]"
          >
            取消
          </Button>
          <Button
            onClick={handleTransfer}
            disabled={isLoading || !targetProjectId || isLoadingProjects}
            className="bg-[#3b82f6] hover:bg-[#2563eb]"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                转移中...
              </>
            ) : (
              '确认转移'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
