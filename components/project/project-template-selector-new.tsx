"use client";

import { useState, useEffect } from "react";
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
  PROJECT_TEMPLATES as BUILT_IN_TEMPLATES,
  createProjectFromTemplate
} from "@/lib/templates/project-templates";
import {
  FileText,
  Clock,
  ChevronRight,
  CheckCircle,
  Sparkles,
  Layers,
  Search,
  Star,
  StarOff,
  Zap,
  Package,
  User,
  Calendar,
  ArrowLeft,
  Plus,
  Loader2,
  BookTemplate,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";

interface ProjectTemplateSelectorProps {
  projectGroups: Array<{ id: string; name: string }>;
  onProjectCreated?: (projectId: string) => void;
}

interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  color?: string;
  structure: any;
  isBuiltIn?: boolean;
  createdAt?: string;
  updatedAt?: string;
  isPublic?: boolean;
}

export function ProjectTemplateSelectorNew({
  projectGroups,
  onProjectCreated,
}: ProjectTemplateSelectorProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [createForm, setCreateForm] = useState({
    name: "",
    description: "",
    projectGroupId: "",
  });
  const [creating, setCreating] = useState(false);

  // 分类定义（包含自定义分类）
  const categories = [
    { value: "all", label: "全部模板", icon: "📋", count: 0 },
    { value: "development", label: "开发项目", icon: "💻", count: 0 },
    { value: "design", label: "设计项目", icon: "🎨", count: 0 },
    { value: "marketing", label: "营销项目", icon: "📣", count: 0 },
    { value: "research", label: "研究项目", icon: "🔬", count: 0 },
    { value: "custom", label: "自定义模板", icon: "⭐", count: 0 },
  ];

  // 加载模板数据
  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      // 获取内置模板
      const builtInTemplates: Template[] = BUILT_IN_TEMPLATES.map(template => ({
        ...template,
        isBuiltIn: true,
      }));

      // 获取自定义模板
      const { data: customTemplates, error } = await supabase
        .from('project_templates')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('获取自定义模板失败:', error);
        setTemplates(builtInTemplates);
      } else {
        const formattedCustomTemplates: Template[] = (customTemplates || []).map(template => ({
          id: template.id,
          name: template.name,
          description: template.description || '',
          category: 'custom',
          icon: template.icon || '📁',
          color: template.color || 'blue',
          structure: template.structure,
          isBuiltIn: false,
          createdAt: template.created_at,
          updatedAt: template.updated_at,
          isPublic: template.is_public,
        }));

        setTemplates([...builtInTemplates, ...formattedCustomTemplates]);
      }
    } catch (error) {
      console.error('加载模板失败:', error);
      toast.error('加载模板失败');
    } finally {
      setLoading(false);
    }
  };

  // 过滤模板
  const filteredTemplates = templates.filter((template) => {
    const matchesCategory = selectedCategory === "all" || template.category === selectedCategory;
    const matchesSearch = searchQuery === "" ||
      template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // 更新分类计数
  const updatedCategories = categories.map(category => ({
    ...category,
    count: category.value === "all"
      ? templates.length
      : templates.filter(t => t.category === category.value).length
  }));

  const handleTemplateSelect = (template: Template) => {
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
      let projectData;

      if (selectedTemplate.isBuiltIn) {
        // 使用内置模板创建逻辑
        projectData = createProjectFromTemplate(
          selectedTemplate as any,
          createForm.name,
          createForm.projectGroupId
        );
      } else {
        // 使用自定义模板创建逻辑
        projectData = {
          project: {
            name: createForm.name,
            description: createForm.description,
            project_group_id: createForm.projectGroupId,
            goals: selectedTemplate.structure.goals || '',
            priority: selectedTemplate.structure.defaultSettings?.priority || 'medium',
            status: 'planning',
            progress_percentage: 0
          },
          tasks: selectedTemplate.structure.tasks?.map((task: any, index: number) => ({
            name: task.name,
            description: task.description || '',
            priority: task.priority || 'medium',
            estimatedHours: task.estimatedHours || 0,
            status: 'todo',
            position: index,
            actual_hours: 0,
            subtasks: task.subtasks || []
          })) || []
        };
      }

      // 创建项目
      const { data: project, error: projectError } = await supabase
        .from("projects")
        .insert({
          ...projectData.project,
          description: createForm.description,
        })
        .select()
        .single();

      if (projectError) throw projectError;

      // 创建任务
      for (const task of projectData.tasks) {
        const { data: createdTask, error: taskError } = await supabase
          .from("tasks")
          .insert({
            project_id: project.id,
            name: task.name,
            description: task.description,
            priority: task.priority,
            estimated_hours: task.estimatedHours,
            status: task.status,
            position: task.position,
          })
          .select()
          .single();

        if (taskError) throw taskError;

        // 创建子任务
        if (task.subtasks && task.subtasks.length > 0) {
          const subtasks = task.subtasks.map((subtask: any, index: number) => ({
            task_id: createdTask.id,
            name: subtask.name || subtask.title,
            description: subtask.description,
            estimated_hours: subtask.estimatedHours,
            status: "todo",
            priority: "medium",
            position: index,
          }));

          const { error: subtaskError } = await supabase
            .from("subtasks")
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

  const getTaskCount = (template: Template) => {
    const tasks = template.structure?.tasks || [];
    const taskCount = tasks.length;
    const subtaskCount = tasks.reduce(
      (acc: number, task: any) => acc + (task.subtasks?.length || 0),
      0
    );
    return { taskCount, subtaskCount };
  };

  const getTotalHours = (template: Template) => {
    const tasks = template.structure?.tasks || [];
    return tasks.reduce(
      (acc: number, task: any) => acc + (task.estimatedHours || 0),
      0
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 text-[#3b82f6] animate-spin mr-2" />
        <span className="text-gray-400">加载模板中...</span>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* 标题区域 */}
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2 mb-2">
            <BookTemplate className="h-6 w-6 text-[#10b981]" />
            <h3 className="text-2xl font-bold text-white">项目模板库</h3>
          </div>
          <p className="text-gray-400 max-w-2xl mx-auto">
            选择预设模板或自定义模板，快速创建具有完整任务结构的项目
          </p>
        </div>

        {/* 搜索栏 */}
        <div className="relative max-w-md mx-auto">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            type="search"
            placeholder="搜索模板..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-[#0f172a] border-[#475569] text-white placeholder-gray-400"
          />
        </div>

        {/* 分类选择 */}
        <div className="flex flex-wrap justify-center gap-2">
          {updatedCategories.map((category) => (
            <Button
              key={category.value}
              variant={selectedCategory === category.value ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(category.value)}
              className={`
                ${selectedCategory === category.value
                  ? "bg-[#10b981] hover:bg-[#059669] text-white border-[#10b981]"
                  : "bg-transparent border-[#475569] text-gray-300 hover:bg-[#475569] hover:text-white"
                }
                transition-all duration-200
              `}
            >
              <span className="mr-2">{category.icon}</span>
              {category.label}
              {category.count > 0 && (
                <Badge variant="secondary" className="ml-2 bg-[#475569] text-gray-300 text-xs">
                  {category.count}
                </Badge>
              )}
            </Button>
          ))}
        </div>

        {/* 模板网格 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTemplates.map((template) => {
            const { taskCount, subtaskCount } = getTaskCount(template);
            const totalHours = getTotalHours(template);

            return (
              <Card
                key={template.id}
                className="bg-[#0f172a] border-[#475569] hover:border-[#10b981] transition-all duration-300 cursor-pointer group hover:shadow-lg hover:shadow-[#10b981]/20"
                onClick={() => handleTemplateSelect(template)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#10b981] to-[#059669] flex items-center justify-center text-2xl">
                        {template.icon}
                      </div>
                      <div>
                        <CardTitle className="text-white group-hover:text-[#10b981] transition-colors text-lg">
                          {template.name}
                        </CardTitle>
                        <div className="flex items-center gap-2 mt-1">
                          {template.isBuiltIn ? (
                            <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 text-xs">
                              <Zap className="h-3 w-3 mr-1" />
                              内置
                            </Badge>
                          ) : (
                            <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 text-xs">
                              <Star className="h-3 w-3 mr-1" />
                              自定义
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <CardDescription className="text-gray-400 text-sm mt-3 line-clamp-2">
                    {template.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* 统计信息 */}
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div className="flex flex-col items-center p-2 bg-[#1e293b] rounded-lg">
                      <Layers className="h-4 w-4 text-[#10b981] mb-1" />
                      <span className="text-white font-medium">{taskCount}</span>
                      <span className="text-gray-400 text-xs">任务</span>
                    </div>
                    <div className="flex flex-col items-center p-2 bg-[#1e293b] rounded-lg">
                      <CheckCircle className="h-4 w-4 text-blue-400 mb-1" />
                      <span className="text-white font-medium">{subtaskCount}</span>
                      <span className="text-gray-400 text-xs">子任务</span>
                    </div>
                    <div className="flex flex-col items-center p-2 bg-[#1e293b] rounded-lg">
                      <Clock className="h-4 w-4 text-orange-400 mb-1" />
                      <span className="text-white font-medium">{totalHours}h</span>
                      <span className="text-gray-400 text-xs">预估</span>
                    </div>
                  </div>

                  {/* 任务预览 */}
                  {template.structure?.tasks && template.structure.tasks.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs text-gray-500 font-medium">包含任务：</p>
                      <div className="space-y-1 max-h-16 overflow-hidden">
                        {template.structure.tasks.slice(0, 2).map((task: any, index: number) => (
                          <div
                            key={index}
                            className="text-xs text-gray-400 flex items-center gap-2 p-1 bg-[#1e293b] rounded"
                          >
                            <ChevronRight className="h-3 w-3 text-[#10b981]" />
                            <span className="truncate">{task.name}</span>
                          </div>
                        ))}
                        {template.structure.tasks.length > 2 && (
                          <div className="text-xs text-gray-500 pl-5">
                            +{template.structure.tasks.length - 2} 更多任务...
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 操作按钮 */}
                  <Button
                    size="sm"
                    className="w-full bg-[#10b981] hover:bg-[#059669] text-white"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTemplateSelect(template);
                    }}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    使用此模板
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* 空状态 */}
        {filteredTemplates.length === 0 && (
          <div className="text-center py-12">
            <Package className="h-12 w-12 text-gray-500 mx-auto mb-4" />
            <p className="text-gray-400 text-lg mb-2">没有找到匹配的模板</p>
            <p className="text-gray-500 text-sm">
              {searchQuery ? "尝试调整搜索关键词" : "请选择其他分类查看更多模板"}
            </p>
          </div>
        )}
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
                  {projectGroups.map((group) => (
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
                <h4 className="text-sm font-medium text-white mb-2 flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  项目结构预览
                </h4>
                <ScrollArea className="h-[200px]">
                  <div className="space-y-2">
                    {selectedTemplate.structure?.tasks?.map((task: any, index: number) => (
                      <div key={index} className="text-sm">
                        <div className="flex items-center gap-2 text-gray-300">
                          <ChevronRight className="h-4 w-4" />
                          <span className="font-medium">{task.name}</span>
                          <Badge
                            variant="outline"
                            className="text-xs text-gray-400 border-gray-600"
                          >
                            {task.estimatedHours || 0}h
                          </Badge>
                        </div>
                        {task.subtasks && (
                          <div className="ml-6 mt-1 space-y-1">
                            {task.subtasks.map((subtask: any, subIndex: number) => (
                              <div
                                key={subIndex}
                                className="text-xs text-gray-500 flex items-center gap-1"
                              >
                                <span>•</span>
                                <span>{subtask.name || subtask.title}</span>
                                <span className="text-gray-600">
                                  ({subtask.estimatedHours || 0}h)
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )) || (
                      <p className="text-gray-500 text-sm">此模板暂无任务结构</p>
                    )}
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
              className="bg-[#10b981] hover:bg-[#059669]"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  创建中...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  创建项目
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}