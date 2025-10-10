"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  Layers,
  Search,
  Star,
  Zap,
  Package,
  Plus,
  Loader2,
  X,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { UserSelector } from "@/components/members/UserSelector";
import { useMembersStore } from "@/lib/stores/members-store";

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
    status: "planning" as "planning" | "in_progress" | "completed" | "on_hold" | "cancelled",
    priority: "medium" as "urgent" | "high" | "medium" | "low",
    start_date: "",
    end_date: "",
    owner: "",
    budget: "",
    actual_cost: "",
    okr_objective: "",
    okr_key_results_text: "",
    risk_register_text: "",
  });
  const [creating, setCreating] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<Array<{ userId: string; role: "admin" | "member" | "viewer" }>>([]);
  const [tempUserId, setTempUserId] = useState<string>('');
  const [tempUserRole, setTempUserRole] = useState<"admin" | "member" | "viewer">('member');

  // 获取 members store 方法
  const { addProjectMember, getUserById } = useMembersStore();

  // 解析关键结果
  const parseKeyResults = (text: string) =>
    text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title, index) => ({ id: `kr-${index}`, title }));

  // 解析风险
  const parseRisks = (text: string) =>
    text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title, index) => ({ id: `risk-${index}`, title }));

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
          isPublic: template.is_public ?? undefined,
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
  const filteredTemplates = templates.filter((template: any) => {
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
      status: "planning",
      priority: "medium",
      start_date: "",
      end_date: "",
      owner: "",
      budget: "",
      actual_cost: "",
      okr_objective: "",
      okr_key_results_text: "",
      risk_register_text: "",
    });
    setSelectedMembers([]);
    setTempUserId('');
    setTempUserRole('member');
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

      // 获取当前用户
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("请先登录");
        return;
      }

      // 创建项目(包含新增字段)
      const { data: project, error: projectError } = await supabase
        .from("projects")
        .insert({
          ...projectData.project,
          description: createForm.description,
          user_id: user.id,
          status: createForm.status,
          priority: createForm.priority,
          start_date: createForm.start_date || null,
          estimated_end_date: createForm.end_date || null,
          owner: createForm.owner || null,
          budget: createForm.budget ? parseFloat(createForm.budget) : null,
          okr_objective: createForm.okr_objective || null,
          okr_key_results: parseKeyResults(createForm.okr_key_results_text),
          risk_register: parseRisks(createForm.risk_register_text),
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
            user_id: user.id,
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
            user_id: user.id,
          }));

          const { error: subtaskError } = await supabase
            .from("subtasks")
            .insert(subtasks);

          if (subtaskError) throw subtaskError;
        }
      }

      // 如果创建成功且有选中的成员，添加成员到项目
      if (project?.id && selectedMembers.length > 0) {
        let successCount = 0;
        const failedMembers: string[] = [];

        for (const member of selectedMembers) {
          try {
            const result = await addProjectMember(project.id, member.userId, member.role);
            if (result) {
              successCount++;
            } else {
              const user = getUserById(member.userId);
              failedMembers.push(user?.name || '未知用户');
            }
          } catch (error) {
            console.error('添加成员失败:', error);
            const user = getUserById(member.userId);
            failedMembers.push(user?.name || '未知用户');
          }
        }

        // 根据结果显示不同的提示
        if (successCount > 0 && failedMembers.length === 0) {
          toast.success(`项目"${createForm.name}"创建成功，已添加 ${successCount} 名成员`);
        } else if (successCount > 0 && failedMembers.length > 0) {
          toast.success(`项目"${createForm.name}"创建成功，已添加 ${successCount} 名成员`);
          toast.error(`以下成员添加失败: ${failedMembers.join(', ')}`);
        } else if (successCount === 0) {
          toast.warning(`项目"${createForm.name}"创建成功，但所有成员添加失败`);
        }
      } else {
        toast.success(`项目"${createForm.name}"创建成功！`);
      }

      setShowCreateDialog(false);
      setSelectedTemplate(null);
      setCreateForm({
        name: "",
        description: "",
        projectGroupId: "",
        status: "planning",
        priority: "medium",
        start_date: "",
        end_date: "",
        owner: "",
        budget: "",
        actual_cost: "",
        okr_objective: "",
        okr_key_results_text: "",
        risk_register_text: "",
      });
      setSelectedMembers([]);
      setTempUserId('');
      setTempUserRole('member');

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
    const subtaskCount = tasks.reduce((acc: number, task: any) => acc + (task.subtasks?.length || 0),
      0
    );
    return { taskCount, subtaskCount };
  };

  const getTotalHours = (template: Template) => {
    const tasks = template.structure?.tasks || [];
    return tasks.reduce((acc: number, task: any) => acc + (task.estimatedHours || 0),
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
      <div className="space-y-8">
        {/* 搜索栏和分类区域 */}
        <div className="space-y-6">
          {/* 搜索栏 */}
          <div className="relative max-w-xl mx-auto">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
            <Input
              type="search"
              placeholder="搜索模板名称或描述..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 py-3 text-lg bg-[#1e293b] border-[#475569] text-white placeholder-gray-400 rounded-xl"
            />
          </div>

          {/* 分类选择 */}
          <div className="flex flex-wrap justify-center gap-3">
            {updatedCategories.map((category: any) => (
              <Button
                key={category.value}
                variant={selectedCategory === category.value ? "default" : "outline"}
                size="lg"
                onClick={() => setSelectedCategory(category.value)}
                className={`
                  ${selectedCategory === category.value
                    ? "bg-[#10b981] hover:bg-[#059669] text-white border-[#10b981] shadow-lg shadow-[#10b981]/25"
                    : "bg-[#1e293b] border-[#475569] text-gray-300 hover:bg-[#475569] hover:text-white hover:border-[#10b981]"
                  }
                  transition-all duration-300 px-6 py-3 text-base
                `}
              >
                <span className="mr-2 text-lg">{category.icon}</span>
                {category.label}
                {category.count > 0 && (
                  <Badge variant="secondary" className="ml-3 bg-[#475569] text-gray-300 text-sm px-2 py-1">
                    {category.count}
                  </Badge>
                )}
              </Button>
            ))}
          </div>
        </div>

        {/* 模板网格 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-8 min-h-0">
          {filteredTemplates.map((template: any) => {
            const { taskCount, subtaskCount } = getTaskCount(template);
            const totalHours = getTotalHours(template);

            return (
              <Card
                key={template.id}
                className="bg-[#1e293b] border-[#475569] hover:border-[#10b981] transition-all duration-300 cursor-pointer group hover:shadow-xl hover:shadow-[#10b981]/20 hover:scale-105 h-full"
                onClick={() => handleTemplateSelect(template)}
              >
                <CardHeader className="pb-4">
                  <div className="space-y-4">
                    {/* 模板图标和标题 */}
                    <div className="flex items-start gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#10b981] to-[#059669] flex items-center justify-center text-3xl shrink-0 shadow-lg">
                        {template.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <CardTitle className="text-white group-hover:text-[#10b981] transition-colors text-xl mb-2 line-clamp-2">
                          {template.name}
                        </CardTitle>
                        <div className="flex items-center gap-2">
                          {template.isBuiltIn ? (
                            <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 text-sm px-3 py-1">
                              <Zap className="h-4 w-4 mr-1" />
                              内置模板
                            </Badge>
                          ) : (
                            <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 text-sm px-3 py-1">
                              <Star className="h-4 w-4 mr-1" />
                              自定义模板
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 模板描述 */}
                    <CardDescription className="text-gray-400 text-base leading-relaxed line-clamp-3">
                      {template.description}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="space-y-6 pt-0">
                  {/* 统计信息 */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="flex flex-col items-center p-4 bg-[#0f172a] rounded-xl border border-[#475569]">
                      <Layers className="h-6 w-6 text-[#10b981] mb-2" />
                      <span className="text-white font-bold text-lg">{taskCount}</span>
                      <span className="text-gray-400 text-sm">任务</span>
                    </div>
                    <div className="flex flex-col items-center p-4 bg-[#0f172a] rounded-xl border border-[#475569]">
                      <CheckCircle className="h-6 w-6 text-blue-400 mb-2" />
                      <span className="text-white font-bold text-lg">{subtaskCount}</span>
                      <span className="text-gray-400 text-sm">子任务</span>
                    </div>
                    <div className="flex flex-col items-center p-4 bg-[#0f172a] rounded-xl border border-[#475569]">
                      <Clock className="h-6 w-6 text-orange-400 mb-2" />
                      <span className="text-white font-bold text-lg">{totalHours}h</span>
                      <span className="text-gray-400 text-sm">预估</span>
                    </div>
                  </div>

                  {/* 任务预览 */}
                  {template.structure?.tasks && template.structure.tasks.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-gray-500" />
                        <p className="text-sm text-gray-500 font-medium">包含任务：</p>
                      </div>
                      <div className="space-y-2 max-h-24 overflow-hidden">
                        {template.structure.tasks.slice(0, 3).map((task: any, index: number) => (
                          <div
                            key={index}
                            className="text-sm text-gray-400 flex items-center gap-3 p-3 bg-[#0f172a] rounded-lg border border-[#475569]"
                          >
                            <ChevronRight className="h-4 w-4 text-[#10b981] shrink-0" />
                            <span className="truncate">{task.name}</span>
                            <Badge variant="outline" className="text-xs text-gray-500 border-gray-600 ml-auto">
                              {task.estimatedHours || 0}h
                            </Badge>
                          </div>
                        ))}
                        {template.structure.tasks.length > 3 && (
                          <div className="text-sm text-gray-500 pl-7 italic">
                            +{template.structure.tasks.length - 3} 更多任务...
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 操作按钮 */}
                  <Button
                    size="lg"
                    className="w-full bg-[#10b981] hover:bg-[#059669] text-white py-3 text-base font-medium shadow-lg hover:shadow-xl transition-all duration-300"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTemplateSelect(template);
                    }}
                  >
                    <Plus className="h-5 w-5 mr-2" />
                    使用此模板创建项目
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* 空状态 */}
        {filteredTemplates.length === 0 && (
          <div className="text-center py-20">
            <div className="max-w-md mx-auto">
              <Package className="h-20 w-20 text-gray-500 mx-auto mb-6" />
              <h3 className="text-xl font-semibold text-gray-300 mb-3">没有找到匹配的模板</h3>
              <p className="text-gray-500 text-base leading-relaxed">
                {searchQuery ? "尝试调整搜索关键词或选择其他分类" : "请选择其他分类查看更多模板"}
              </p>
            </div>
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