'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { ProjectTemplate, TaskTemplate, SubtaskTemplate } from '@/types/template';
import { Plus, X, GripVertical, ChevronDown, ChevronRight } from 'lucide-react';

interface CreateTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTemplateCreated: (template: ProjectTemplate) => void;
  existingProject?: any; // 如果是从现有项目创建模板
}

export function CreateTemplateDialog({
  open,
  onOpenChange,
  onTemplateCreated,
  existingProject
}: CreateTemplateDialogProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [expandedTasks, setExpandedTasks] = useState<Set<number>>(new Set());

  // 表单状态
  const [formData, setFormData] = useState({
    name: existingProject?.name || '',
    description: existingProject?.description || '',
    category: 'custom' as const,
    icon: '📋',
    color: 'blue',
    tasks: existingProject?.tasks || [] as TaskTemplate[]
  });

  // 添加任务
  const addTask = () => {
    setFormData({
      ...formData,
      tasks: [
        ...formData.tasks,
        {
          name: '',
          description: '',
          status: 'planning' as const,
          estimatedHours: 0,
          subtasks: [],
          tags: []
        }
      ]
    });
    // 自动展开新添加的任务
    setExpandedTasks(new Set([...expandedTasks, formData.tasks.length]));
  };

  // 更新任务
  const updateTask = (index: number, updates: Partial<TaskTemplate>) => {
    const newTasks = [...formData.tasks];
    newTasks[index] = { ...newTasks[index], ...updates };
    setFormData({ ...formData, tasks: newTasks });
  };

  // 删除任务
  const removeTask = (index: number) => {
    const newTasks = formData.tasks.filter((_, i) => i !== index);
    setFormData({ ...formData, tasks: newTasks });
    // 移除展开状态
    const newExpanded = new Set(expandedTasks);
    newExpanded.delete(index);
    setExpandedTasks(newExpanded);
  };

  // 添加子任务
  const addSubtask = (taskIndex: number) => {
    const newTasks = [...formData.tasks];
    newTasks[taskIndex].subtasks.push({
      title: '',
      description: '',
      estimatedHours: 0
    });
    setFormData({ ...formData, tasks: newTasks });
  };

  // 更新子任务
  const updateSubtask = (taskIndex: number, subtaskIndex: number, updates: Partial<SubtaskTemplate>) => {
    const newTasks = [...formData.tasks];
    newTasks[taskIndex].subtasks[subtaskIndex] = {
      ...newTasks[taskIndex].subtasks[subtaskIndex],
      ...updates
    };
    setFormData({ ...formData, tasks: newTasks });
  };

  // 删除子任务
  const removeSubtask = (taskIndex: number, subtaskIndex: number) => {
    const newTasks = [...formData.tasks];
    newTasks[taskIndex].subtasks = newTasks[taskIndex].subtasks.filter((_, i) => i !== subtaskIndex);
    setFormData({ ...formData, tasks: newTasks });
  };

  // 切换任务展开状态
  const toggleTaskExpanded = (index: number) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedTasks(newExpanded);
  };

  // 提交表单
  const handleSubmit = async () => {
    // 验证
    if (!formData.name.trim()) {
      toast({
        title: '错误',
        description: '请输入模板名称',
        variant: 'destructive'
      });
      return;
    }

    if (formData.tasks.length === 0) {
      toast({
        title: '错误',
        description: '至少需要添加一个任务',
        variant: 'destructive'
      });
      return;
    }

    // 验证任务名称
    for (let i = 0; i < formData.tasks.length; i++) {
      if (!formData.tasks[i].name.trim()) {
        toast({
          title: '错误',
          description: `任务 ${i + 1} 需要名称`,
          variant: 'destructive'
        });
        return;
      }
    }

    setLoading(true);
    try {
      // 创建模板对象
      const template: Partial<ProjectTemplate> = {
        name: formData.name,
        description: formData.description,
        category: formData.category,
        icon: formData.icon,
        color: formData.color,
        structure: {
          tasks: formData.tasks,
          defaultSettings: {
            priority: 'medium',
            estimatedHours: formData.tasks.reduce((sum, task) =>
              sum + (task.estimatedHours || 0) +
              task.subtasks.reduce((subSum, subtask) => subSum + (subtask.estimatedHours || 0), 0), 0),
            tags: []
          }
        }
      };

      // 调用API创建模板
      const response = await fetch('/api/project-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(template)
      });

      if (!response.ok) {
        throw new Error('Failed to create template');
      }

      const data = await response.json();

      // 确保模板数据存在
      if (!data.template) {
        throw new Error('Invalid response: missing template data');
      }

      // 如果返回了警告（表示保存到本地），仍然处理为成功
      if (data.warning) {
        // 保存到localStorage作为备份
        const savedTemplates = JSON.parse(localStorage.getItem('custom_templates') || '[]');
        savedTemplates.push(data.template);
        localStorage.setItem('custom_templates', JSON.stringify(savedTemplates));

        toast({
          title: '模板已创建',
          description: '模板已保存到本地存储'
        });
      } else {
        toast({
          title: '成功',
          description: '模板创建成功'
        });
      }

      // 确保回调函数存在再调用
      if (onTemplateCreated && typeof onTemplateCreated === 'function') {
        onTemplateCreated(data.template);
      }
      onOpenChange(false);

      // 重置表单
      setFormData({
        name: '',
        description: '',
        category: 'custom',
        icon: '📋',
        color: 'blue',
        tasks: []
      });
      setExpandedTasks(new Set());
    } catch (error) {
      console.error('Error creating template:', error);
      toast({
        title: '错误',
        description: '创建模板失败',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>创建项目模板</DialogTitle>
          <DialogDescription>
            创建一个可重复使用的项目模板，包含预定义的任务和子任务结构
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* 基本信息 */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">模板名称 *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="例如：软件开发项目"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">类别</Label>
                <Select
                  value={formData.category}
                  onValueChange={(value: any) => setFormData({ ...formData, category: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="development">软件开发</SelectItem>
                    <SelectItem value="design">UI设计</SelectItem>
                    <SelectItem value="marketing">市场营销</SelectItem>
                    <SelectItem value="management">项目管理</SelectItem>
                    <SelectItem value="custom">自定义</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">描述</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="描述这个模板的用途和特点..."
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="icon">图标</Label>
                <Input
                  id="icon"
                  value={formData.icon}
                  onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                  placeholder="输入emoji图标"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="color">颜色</Label>
                <Select
                  value={formData.color}
                  onValueChange={(value) => setFormData({ ...formData, color: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="blue">蓝色</SelectItem>
                    <SelectItem value="green">绿色</SelectItem>
                    <SelectItem value="yellow">黄色</SelectItem>
                    <SelectItem value="red">红色</SelectItem>
                    <SelectItem value="purple">紫色</SelectItem>
                    <SelectItem value="pink">粉色</SelectItem>
                    <SelectItem value="orange">橙色</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* 任务列表 */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>任务结构</Label>
              <Button type="button" size="sm" onClick={addTask}>
                <Plus className="h-4 w-4 mr-1" />
                添加任务
              </Button>
            </div>

            {formData.tasks.length === 0 ? (
              <div className="text-center py-8 border-2 border-dashed rounded-lg text-muted-foreground">
                点击"添加任务"开始构建模板结构
              </div>
            ) : (
              <div className="space-y-3">
                {formData.tasks.map((task, taskIndex) => (
                  <div key={taskIndex} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        onClick={() => toggleTaskExpanded(taskIndex)}
                        className="mt-1"
                      >
                        {expandedTasks.has(taskIndex) ?
                          <ChevronDown className="h-4 w-4" /> :
                          <ChevronRight className="h-4 w-4" />
                        }
                      </button>
                      <div className="flex-1 space-y-3">
                        <div className="flex gap-2">
                          <Input
                            value={task.name}
                            onChange={(e) => updateTask(taskIndex, { name: e.target.value })}
                            placeholder="任务名称"
                            className="flex-1"
                          />
                          <Select
                            value={task.status}
                            onValueChange={(value: any) => updateTask(taskIndex, { status: value })}
                          >
                            <SelectTrigger className="w-[140px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="planning">规划中</SelectItem>
                              <SelectItem value="todo">待办</SelectItem>
                              <SelectItem value="in_progress">进行中</SelectItem>
                            </SelectContent>
                          </Select>
                          <Input
                            type="number"
                            value={task.estimatedHours || ''}
                            onChange={(e) => updateTask(taskIndex, { estimatedHours: Number(e.target.value) })}
                            placeholder="预估小时"
                            className="w-[100px]"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeTask(taskIndex)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>

                        {expandedTasks.has(taskIndex) && (
                          <>
                            <Textarea
                              value={task.description || ''}
                              onChange={(e) => updateTask(taskIndex, { description: e.target.value })}
                              placeholder="任务描述（可选）"
                              rows={2}
                            />

                            {/* 子任务 */}
                            <div className="ml-6 space-y-2">
                              <div className="flex items-center justify-between">
                                <Label className="text-sm">子任务</Label>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => addSubtask(taskIndex)}
                                >
                                  <Plus className="h-3 w-3 mr-1" />
                                  添加子任务
                                </Button>
                              </div>

                              {task.subtasks.map((subtask, subtaskIndex) => (
                                <div key={subtaskIndex} className="flex gap-2">
                                  <Input
                                    value={subtask.title}
                                    onChange={(e) => updateSubtask(taskIndex, subtaskIndex, { title: e.target.value })}
                                    placeholder="子任务名称"
                                    className="flex-1"
                                  />
                                  <Input
                                    type="number"
                                    value={subtask.estimatedHours || ''}
                                    onChange={(e) => updateSubtask(taskIndex, subtaskIndex, { estimatedHours: Number(e.target.value) })}
                                    placeholder="小时"
                                    className="w-[80px]"
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => removeSubtask(taskIndex, subtaskIndex)}
                                  >
                                    <X className="h-3 w-3" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 操作按钮 */}
          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              取消
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
            >
              {loading ? '创建中...' : '创建模板'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}