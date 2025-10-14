"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PROJECT_TEMPLATES,
  TEMPLATE_CATEGORIES,
  ProjectTemplate,
  createProjectFromTemplate,
} from "@/lib/templates/project-templates";
import {
  FileText,
  Clock,
  ChevronRight,
  CheckCircle,
  Sparkles,
  Layers,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";

interface ProjectTemplateSelectorProps {
  projectGroups: Array<{ id: string; name: string }>;
  onProjectCreated?: (projectId: string) => void;
}

export function ProjectTemplateSelector({
  projectGroups,
  onProjectCreated,
}: ProjectTemplateSelectorProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedTemplate, setSelectedTemplate] = useState<ProjectTemplate | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    description: "",
    projectGroupId: "",
  });
  const [creating, setCreating] = useState(false);

  const filteredTemplates = PROJECT_TEMPLATES.filter(
    (template) => selectedCategory === "all" || template.category === selectedCategory
  );

  const handleTemplateSelect = (template: ProjectTemplate) => {
    setSelectedTemplate(template);
    setCreateForm({
      name: template.name,
      description: template.description,
      projectGroupId: projectGroups[0]?.id || "",
    });
    setShowCreateDialog(true);
  };

  const handleCreateProject = async () => {
    if (!selectedTemplate || !createForm.name || !createForm.projectGroupId) {
      toast.error("请填写所有必填字段");
      return;
    }

    setCreating(true);

    try {
      // 创建项目结构
      const projectData = createProjectFromTemplate(
        selectedTemplate,
        createForm.name,
        createForm.projectGroupId
      );

      // 获取当前用户
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("请先登录");
        return;
      }

      // 创建项目
      const { data: project, error: projectError } = await (supabase
        .from("projects") as any)
        .insert({
          ...projectData.project,
          description: createForm.description,
          user_id: user.id,
        })
        .select()
        .single();

      if (projectError) throw projectError;

      // 创建任务
      for (const task of projectData.tasks) {
        const { data: createdTask, error: taskError } = await (supabase
          .from("tasks") as any)
          .insert({
            project_id: project.id,
            name: task.name,
            description: task.description,
            priority: task.priority,
            estimated_hours: task.estimatedHours,
            status: task.status,
            position: task.position,
            user_id: user.id,
          })
          .select()
          .single();

        if (taskError) throw taskError;

        // 创建子任务
        if (task.subtasks && task.subtasks.length > 0) {
          const subtasks = task.subtasks.map((subtask, index) => ({
            task_id: createdTask.id,
            name: subtask.name,
            description: subtask.description,
            estimated_hours: subtask.estimatedHours,
            status: "todo",
            priority: "medium",
            position: index,
            user_id: user.id,
          }));

          const { error: subtaskError } = await (supabase
            .from("subtasks") as any)
            .insert(subtasks);

          if (subtaskError) throw subtaskError;
        }
      }

      toast.success(`项目"${createForm.name}"创建成功！`);
      setShowCreateDialog(false);
      setSelectedTemplate(null);
      setCreateForm({ name: "", description: "", projectGroupId: "" });

      if (onProjectCreated) {
        onProjectCreated(project.id);
      }
    } catch (error) {
      console.error("创建项目失败:", error);
      toast.error("创建项目失败，请重试");
    } finally {
      setCreating(false);
    }
  };

  const getTaskCount = (template: ProjectTemplate) => {
    const taskCount = template.structure.tasks.length;
    const subtaskCount = template.structure.tasks.reduce(
      (acc, task) => acc + (task.subtasks?.length || 0),
      0
    );
    return { taskCount, subtaskCount };
  };

  const getTotalHours = (template: ProjectTemplate) => {
    return template.structure.tasks.reduce(
      (acc, task) => acc + task.estimatedHours,
      0
    );
  };

  return (
    <>
      <div className="space-y-6">
        {/* 标题 */}
        <div>
          <h3 className="text-xl font-semibold text-white flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#3b82f6]" />
            项目模板库
          </h3>
          <p className="text-gray-400 mt-1">
            选择预定义的项目模板，快速创建项目结构
          </p>
        </div>

        {/* 分类过滤 */}
        <Tabs
          value={selectedCategory}
          onValueChange={setSelectedCategory}
          className="w-full"
        >
          <TabsList className="bg-[#1e293b] border-[#475569]">
            <TabsTrigger value="all" className="text-gray-300">
              全部模板
            </TabsTrigger>
            {TEMPLATE_CATEGORIES.map((category: any) => (
              <TabsTrigger
                key={category.value}
                value={category.value}
                className="text-gray-300"
              >
                {category.icon} {category.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value={selectedCategory} className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTemplates.map((template: any) => {
                const { taskCount, subtaskCount } = getTaskCount(template);
                const totalHours = getTotalHours(template);

                return (
                  <Card
                    key={template.id}
                    className="bg-[#1e293b] border-[#475569] hover:border-[#3b82f6] transition-all cursor-pointer"
                    onClick={() => handleTemplateSelect(template)}
                  >
                    <CardHeader>
                      <CardTitle className="text-white flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl">{template.icon}</span>
                          <span className="text-base">{template.name}</span>
                        </div>
                        <Badge className="bg-[#475569] text-gray-300">
                          {TEMPLATE_CATEGORIES.find(
                            (c) => c.value === template.category
                          )?.label}
                        </Badge>
                      </CardTitle>
                      <CardDescription className="text-gray-400">
                        {template.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {/* 统计信息 */}
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div className="flex items-center gap-1 text-gray-400">
                            <Layers className="h-4 w-4" />
                            <span>{taskCount} 任务</span>
                          </div>
                          <div className="flex items-center gap-1 text-gray-400">
                            <CheckCircle className="h-4 w-4" />
                            <span>{subtaskCount} 子任务</span>
                          </div>
                          <div className="flex items-center gap-1 text-gray-400">
                            <Clock className="h-4 w-4" />
                            <span>{totalHours} 小时</span>
                          </div>
                          <div className="flex items-center gap-1 text-gray-400">
                            <FileText className="h-4 w-4" />
                            <span>{template.structure.estimatedDuration}</span>
                          </div>
                        </div>

                        {/* 任务预览 */}
                        <div className="pt-2 border-t border-[#475569]">
                          <p className="text-xs text-gray-500 mb-2">包含任务：</p>
                          <div className="space-y-1">
                            {template.structure.tasks.slice(0, 3).map((task: any, index: number) => (
                              <div
                                key={index}
                                className="text-xs text-gray-400 flex items-center gap-1"
                              >
                                <ChevronRight className="h-3 w-3" />
                                {task.name}
                              </div>
                            ))}
                            {template.structure.tasks.length > 3 && (
                              <div className="text-xs text-gray-500">
                                +{template.structure.tasks.length - 3} 更多任务...
                              </div>
                            )}
                          </div>
                        </div>

                        {/* 操作按钮 */}
                        <Button
                          size="sm"
                          className="w-full bg-[#3b82f6] hover:bg-[#2563eb]"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTemplateSelect(template);
                          }}
                        >
                          使用此模板
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* 创建项目对话框 */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="bg-[#1e293b] border-[#475569] max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              {selectedTemplate?.icon} 从模板创建项目
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              基于"{selectedTemplate?.name}"模板创建新项目
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="project-name">项目名称 *</Label>
              <Input
                id="project-name"
                value={createForm.name}
                onChange={(e) =>
                  setCreateForm({ ...createForm, name: e.target.value })
                }
                placeholder="输入项目名称"
                className="bg-[#0f172a] border-[#475569] text-white"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="project-description">项目描述</Label>
              <Textarea
                id="project-description"
                value={createForm.description}
                onChange={(e) =>
                  setCreateForm({ ...createForm, description: e.target.value })
                }
                placeholder="输入项目描述"
                className="bg-[#0f172a] border-[#475569] text-white"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="project-group">项目组 *</Label>
              <Select
                value={createForm.projectGroupId}
                onValueChange={(value) =>
                  setCreateForm({ ...createForm, projectGroupId: value })
                }
              >
                <SelectTrigger className="bg-[#0f172a] border-[#475569] text-white">
                  <SelectValue placeholder="选择项目组" />
                </SelectTrigger>
                <SelectContent className="bg-[#1e293b] border-[#475569]">
                  {projectGroups.map((group: any) => (
                    <SelectItem key={group.id} value={group.id} className="text-white">
                      {group.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 模板结构预览 */}
            {selectedTemplate && (
              <div className="border border-[#475569] rounded-lg p-4 bg-[#0f172a]">
                <h4 className="text-sm font-medium text-white mb-2">
                  项目结构预览
                </h4>
                <ScrollArea className="h-[200px]">
                  <div className="space-y-2">
                    {selectedTemplate.structure.tasks.map((task, index) => (
                      <div key={index} className="text-sm">
                        <div className="flex items-center gap-2 text-gray-300">
                          <ChevronRight className="h-4 w-4" />
                          <span className="font-medium">{task.name}</span>
                          <Badge
                            variant="outline"
                            className="text-xs text-gray-400 border-gray-600"
                          >
                            {task.estimatedHours}h
                          </Badge>
                        </div>
                        {task.subtasks && (
                          <div className="ml-6 mt-1 space-y-1">
                            {task.subtasks.map((subtask, subIndex) => (
                              <div
                                key={subIndex}
                                className="text-xs text-gray-500 flex items-center gap-1"
                              >
                                <span>•</span>
                                <span>{subtask.name}</span>
                                <span className="text-gray-600">
                                  ({subtask.estimatedHours}h)
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setShowCreateDialog(false)}
              disabled={creating}
            >
              取消
            </Button>
            <Button
              onClick={handleCreateProject}
              disabled={creating || !createForm.name || !createForm.projectGroupId}
              className="bg-[#3b82f6] hover:bg-[#2563eb]"
            >
              {creating ? "创建中..." : "创建项目"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}