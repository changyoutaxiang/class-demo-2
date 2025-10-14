'use client';

import { useState, useEffect } from 'react';
import { ProjectTemplate } from '@/types/template';
import { TemplateCard } from './template-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/lib/supabase/client';
import { Plus, Search, Filter } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { CreateTemplateDialog } from './create-template-dialog';

export function TemplateManager() {
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [customTemplates, setCustomTemplates] = useState<ProjectTemplate[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [selectedTemplate, setSelectedTemplate] = useState<ProjectTemplate | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreatingProject, setIsCreatingProject] = useState(false);

  const { toast } = useToast();
  const router = useRouter();

  useEffect(() => {
    loadPresetTemplates();
    loadCustomTemplates();
  }, []);

  const loadPresetTemplates = async () => {
    try {
      // 动态导入模板文件以避免 hydration 问题
      const [softwareDev, uiDesign, marketing] = await Promise.all([
        import('@/templates/software-development.json'),
        import('@/templates/ui-design-project.json'),
        import('@/templates/marketing-campaign.json')
      ]);

      const presetTemplates: ProjectTemplate[] = [
        softwareDev.default as ProjectTemplate,
        uiDesign.default as ProjectTemplate,
        marketing.default as ProjectTemplate
      ];

      setTemplates(presetTemplates);
    } catch (error) {
      console.error('Failed to load preset templates:', error);
      setTemplates([]);
    }
  };

  const loadCustomTemplates = async () => {
    try {
      const response = await fetch('/api/project-templates');
      if (response.ok) {
        const data = await response.json();
        setCustomTemplates(data.templates || []);
      } else {
        console.error('Failed to fetch templates');
        setCustomTemplates([]);
      }
    } catch (error) {
      console.error('Failed to load custom templates:', error);
      setCustomTemplates([]);
    }
  };

  const handleUseTemplate = async (template: ProjectTemplate) => {
    if (isCreatingProject) return; // 防止重复点击

    setIsCreatingProject(true);
    try {
      // 获取当前用户
      const { data: { user }, error: userError } = await supabase.auth.getUser();

      console.log('获取用户结果:', { user, userError });

      if (userError || !user || !user.id) {
        console.error('用户验证失败:', { user, userError });
        toast({
          title: '错误',
          description: '请先登录',
          variant: 'destructive',
        });
        return;
      }

      console.log('当前用户ID:', user.id);

      // 获取项目组列表
      const { data: projectGroups, error: groupError } = await (supabase
        .from('project_groups') as any)
        .select('*')
        .order('display_order');

      if (groupError) throw groupError;
      if (!projectGroups || projectGroups.length === 0) {
        toast({
          title: '错误',
          description: '未找到项目组，请先创建项目组',
          variant: 'destructive',
        });
        return;
      }

      // 创建新项目
      const { data: project, error: projectError } = await (supabase
        .from('projects') as any)
        .insert({
          name: `${template.name} - ${new Date().toLocaleDateString()}`,
          description: template.description,
          project_group_id: projectGroups[0].id,
          status: 'planning',
          priority: template.structure.defaultSettings.priority,
          user_id: user.id, // 必填字段
          created_by: user.id, // 必填字段
          owner: user.email || user.id,
        })
        .select()
        .single();

      if (projectError) throw projectError;

      // 创建任务和子任务
      for (const taskTemplate of template.structure.tasks) {
        const { data: task, error: taskError } = await (supabase
          .from('tasks') as any)
          .insert({
            project_id: project.id,
            name: taskTemplate.name,
            description: taskTemplate.description,
            status: taskTemplate.status || 'planning',
            estimated_hours: taskTemplate.estimatedHours || 0,
            user_id: user.id, // 必填字段
            created_by: user.id, // 必填字段
            owner: user.email || user.id,
          })
          .select()
          .single();

        if (taskError) throw taskError;

        // 创建子任务
        if (taskTemplate.subtasks && taskTemplate.subtasks.length > 0) {
          const subtasks = taskTemplate.subtasks.map(subtask => ({
            task_id: task.id,
            name: subtask.title,
            description: subtask.description,
            status: 'todo',
            estimated_hours: subtask.estimatedHours || 0,
            user_id: user.id, // 必填字段
            created_by: user.id, // 必填字段
            owner: user.email || user.id,
          }));

          const { error: subtaskError } = await (supabase
            .from('subtasks') as any)
            .insert(subtasks);

          if (subtaskError) throw subtaskError;
        }
      }

      toast({
        title: '成功',
        description: `已基于模板"${template.name}"创建新项目`,
      });

      // 跳转到项目页面
      router.push(`/projects?id=${project.id}`);
    } catch (error) {
      console.error('Error using template:', error);

      // 提供更详细的错误信息
      let errorMessage = '创建项目失败';
      if (error instanceof Error) {
        if (error.message.includes('duplicate')) {
          errorMessage = '项目名称已存在,请修改后重试';
        } else if (error.message.includes('foreign key')) {
          errorMessage = '数据关联错误,请联系管理员';
        } else {
          errorMessage = `创建失败: ${error.message}`;
        }
      }

      toast({
        title: '错误',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsCreatingProject(false);
    }
  };

  const handleCreateTemplate = () => {
    setIsCreateDialogOpen(true);
  };

  const handleTemplateCreated = (template: ProjectTemplate) => {
    // 添加到自定义模板列表
    const updatedTemplates = [...customTemplates, template];
    setCustomTemplates(updatedTemplates);
    // 也可以重新加载以确保同步
    loadCustomTemplates();
  };

  const handleEditTemplate = (template: ProjectTemplate) => {
    // 跳转到模板编辑页面
    router.push(`/templates/edit?id=${template.id}`);
  };

  const handleDeleteTemplate = async (template: ProjectTemplate) => {
    // 添加删除确认
    const confirmed = window.confirm(`确定要删除模板"${template.name}"吗?\n此操作无法撤销。`);
    if (!confirmed) return;

    try {
      const response = await fetch(`/api/project-templates?id=${template.id}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to delete template');
      }

      // 从列表中移除
      const updatedTemplates = customTemplates.filter(t => t.id !== template.id);
      setCustomTemplates(updatedTemplates);

      toast({
        title: '成功',
        description: '模板已删除',
      });
    } catch (error) {
      console.error('Error deleting template:', error);

      // 发生错误时重新加载列表以确保数据同步
      loadCustomTemplates();

      toast({
        title: '错误',
        description: error instanceof Error ? error.message : '删除模板失败',
        variant: 'destructive',
      });
    }
  };

  // 过滤模板
  const filterTemplates = (templates: ProjectTemplate[]) => {
    return templates.filter(template => {
      const matchesSearch = template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        template.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = categoryFilter === 'all' || template.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  };

  const filteredPresetTemplates = filterTemplates(templates);
  const filteredCustomTemplates = filterTemplates(customTemplates);

  return (
    <div className="space-y-6">
      {/* 工具栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="搜索模板..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 w-[300px]"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[150px]">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder="筛选类别" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部类别</SelectItem>
              <SelectItem value="development">软件开发</SelectItem>
              <SelectItem value="design">UI设计</SelectItem>
              <SelectItem value="marketing">市场营销</SelectItem>
              <SelectItem value="management">项目管理</SelectItem>
              <SelectItem value="custom">自定义</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={handleCreateTemplate}>
          <Plus className="w-4 h-4 mr-2" />
          创建模板
        </Button>
      </div>

      {/* 模板列表 */}
      <Tabs defaultValue="preset">
        <TabsList>
          <TabsTrigger value="preset">预设模板 ({filteredPresetTemplates.length})</TabsTrigger>
          <TabsTrigger value="custom">自定义模板 ({filteredCustomTemplates.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="preset" className="mt-6">
          {filteredPresetTemplates.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              没有找到匹配的预设模板
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPresetTemplates.map(template => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  onUse={handleUseTemplate}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="custom" className="mt-6">
          {filteredCustomTemplates.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p>还没有自定义模板</p>
              <Button variant="link" onClick={handleCreateTemplate}>
                创建第一个模板
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCustomTemplates.map(template => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  onUse={handleUseTemplate}
                  onEdit={handleEditTemplate}
                  onDelete={handleDeleteTemplate}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* 创建模板对话框 */}
      <CreateTemplateDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onTemplateCreated={handleTemplateCreated}
      />
    </div>
  );
}