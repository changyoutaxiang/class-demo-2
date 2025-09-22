'use client';

import React, { useState, useEffect } from 'react';
import { useAIStore } from '@/store/aiStore';
import { useProjectStore } from '@/store/project-store';
import { ProjectDecomposeRequest, ProjectStructure } from '@/types/professional';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertCircle,
  Brain,
  CheckCircle,
  Clock,
  Edit,
  Lightbulb,
  Save,
  Sparkles,
  Users,
  Wand2,
  X
} from 'lucide-react';

interface SmartProjectCreatorProps {
  projectGroupId?: string;
  onProjectCreated?: (projectId: string) => void;
  onClose?: () => void;
}

export function SmartProjectCreator({
  projectGroupId,
  onProjectCreated,
  onClose
}: SmartProjectCreatorProps) {
  const {
    isDecomposing,
    decomposeResult,
    decomposeError,
    templates,
    isLoadingTemplates,
    decomposeProject,
    fetchTemplates,
    clearDecomposeResult
  } = useAIStore();

  const { createProject } = useProjectStore();

  // 项目组状态
  const [projectGroups, setProjectGroups] = useState<any[]>([]);

  // 表单状态
  const [description, setDescription] = useState('');
  const [selectedProjectGroupId, setSelectedProjectGroupId] = useState(projectGroupId || '');
  const [constraints, setConstraints] = useState({
    maxDuration: '',
    teamSize: '',
    budget: ''
  });

  // 编辑状态
  const [isEditing, setIsEditing] = useState(false);
  const [editedStructure, setEditedStructure] = useState<ProjectStructure | null>(null);

  // 满意度评分状态
  const [showSatisfactionDialog, setShowSatisfactionDialog] = useState(false);
  const [satisfactionScore, setSatisfactionScore] = useState(0);

  useEffect(() => {
    fetchTemplates();
    fetchProjectGroups();
  }, [fetchTemplates]);

  const fetchProjectGroups = async () => {
    try {
      const response = await fetch('/api/project-groups');
      if (response.ok) {
        const data = await response.json();
        setProjectGroups(data);
      }
    } catch (error) {
      console.error('获取项目组失败:', error);
    }
  };

  // 清理状态
  useEffect(() => {
    return () => {
      clearDecomposeResult();
    };
  }, [clearDecomposeResult]);

  const handleDecompose = async () => {
    if (!description.trim()) {
      return;
    }

    const request: ProjectDecomposeRequest = {
      description: description.trim(),
      projectGroupId: selectedProjectGroupId || undefined,
      constraints: {
        maxDuration: constraints.maxDuration ? parseInt(constraints.maxDuration) : undefined,
        teamSize: constraints.teamSize ? parseInt(constraints.teamSize) : undefined,
        budget: constraints.budget ? parseFloat(constraints.budget) : undefined
      }
    };

    try {
      await decomposeProject(request);
      setIsEditing(false);
    } catch (error) {
      console.error('项目拆解失败:', error);
    }
  };

  const handleCreateProject = async () => {
    if (!decomposeResult) return;

    const structure = editedStructure || decomposeResult.project;

    try {
      // 创建项目
      const projectData = {
        project_group_id: selectedProjectGroupId,
        name: structure.name,
        description: structure.description,
        priority: structure.priority,
        estimated_end_date: new Date(Date.now() + structure.estimated_duration * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        status: 'planning' as const
      };

      const projectId = await createProject(projectData);

      // 创建任务
      for (const task of structure.tasks) {
        const taskData = {
          project_id: projectId,
          name: task.name,
          description: task.description || '',
          priority: task.priority,
          estimated_hours: task.estimated_hours,
          status: 'planning' as const
        };

        // 这里可以调用创建任务的API
        // 由于目前没有任务store，暂时跳过
      }

      // 显示满意度评分对话框
      setShowSatisfactionDialog(true);

      // 通知父组件
      if (onProjectCreated) {
        onProjectCreated(projectId);
      }

    } catch (error) {
      console.error('创建项目失败:', error);
    }
  };

  const handleEdit = () => {
    setEditedStructure(decomposeResult?.project || null);
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setEditedStructure(null);
    setIsEditing(false);
  };

  const updateEditedStructure = (updates: Partial<ProjectStructure>) => {
    if (editedStructure) {
      setEditedStructure({ ...editedStructure, ...updates });
    }
  };

  const currentStructure = editedStructure || decomposeResult?.project;

  return (
    <div className="space-y-6">
      {/* 输入区域 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Brain className="h-5 w-5" />
            <span>智能项目拆解</span>
          </CardTitle>
          <CardDescription>
            用自然语言描述您的项目，AI将为您自动生成详细的项目结构
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="description">项目描述</Label>
            <Textarea
              id="description"
              placeholder="例如：开发一个用户管理系统，包括登录注册、权限管理、用户列表功能，预计2周完成，优先级高"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="mt-1"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="project-group">项目组</Label>
              <Select value={selectedProjectGroupId} onValueChange={setSelectedProjectGroupId}>
                <SelectTrigger>
                  <SelectValue placeholder="选择项目组" />
                </SelectTrigger>
                <SelectContent>
                  {projectGroups?.map((group) => (
                    <SelectItem key={group.id} value={group.id}>
                      {group.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* 约束条件 */}
          <div>
            <Label>约束条件（可选）</Label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
              <div>
                <Label htmlFor="max-duration" className="text-sm">最大工期（天）</Label>
                <Input
                  id="max-duration"
                  type="number"
                  placeholder="30"
                  value={constraints.maxDuration}
                  onChange={(e) => setConstraints(prev => ({ ...prev, maxDuration: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="team-size" className="text-sm">团队规模（人）</Label>
                <Input
                  id="team-size"
                  type="number"
                  placeholder="3"
                  value={constraints.teamSize}
                  onChange={(e) => setConstraints(prev => ({ ...prev, teamSize: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="budget" className="text-sm">预算（万元）</Label>
                <Input
                  id="budget"
                  type="number"
                  placeholder="10"
                  value={constraints.budget}
                  onChange={(e) => setConstraints(prev => ({ ...prev, budget: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-between">
            <Button
              onClick={handleDecompose}
              disabled={!description.trim() || isDecomposing}
              className="flex items-center space-x-2"
            >
              {isDecomposing ? (
                <>
                  <div className="h-4 w-4 animate-spin border-2 border-white border-t-transparent rounded-full" />
                  <span>AI分析中...</span>
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" />
                  <span>智能拆解</span>
                </>
              )}
            </Button>

            {onClose && (
              <Button variant="outline" onClick={onClose}>
                取消
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 模板推荐 */}
      {templates?.length > 0 && !decomposeResult && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Lightbulb className="h-5 w-5" />
              <span>推荐模板</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {templates?.slice(0, 4).map((template) => (
                <div
                  key={template.id}
                  className="p-3 border rounded-lg cursor-pointer hover:bg-gray-50 transition-colors"
                  onClick={() => setDescription(template.name + '相关项目开发')}
                >
                  <div className="font-medium">{template.name}</div>
                  <div className="text-sm text-muted-foreground">
                    {template.category} • 平均{template.avg_duration_days}天
                  </div>
                  <div className="flex items-center space-x-1 mt-1">
                    <Badge variant="outline" className="text-xs">
                      成功率 {Math.round(template.success_rate * 100)}%
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      使用 {template.usage_count} 次
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 错误显示 */}
      {decomposeError && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              <span>{decomposeError}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 结果显示 */}
      {decomposeResult && currentStructure && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center space-x-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <span>项目结构预览</span>
                </CardTitle>
                <CardDescription>
                  置信度: {Math.round(decomposeResult.confidence * 100)}% •
                  处理时间: {decomposeResult.processing_time}ms
                </CardDescription>
              </div>
              <div className="flex items-center space-x-2">
                {!isEditing ? (
                  <Button variant="outline" size="sm" onClick={handleEdit}>
                    <Edit className="h-4 w-4 mr-1" />
                    编辑
                  </Button>
                ) : (
                  <>
                    <Button variant="outline" size="sm" onClick={handleSaveEdit}>
                      <Save className="h-4 w-4 mr-1" />
                      保存
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleCancelEdit}>
                      <X className="h-4 w-4 mr-1" />
                      取消
                    </Button>
                  </>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* 项目基本信息 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>项目名称</Label>
                {isEditing ? (
                  <Input
                    value={currentStructure.name}
                    onChange={(e) => updateEditedStructure({ name: e.target.value })}
                  />
                ) : (
                  <div className="font-medium">{currentStructure.name}</div>
                )}
              </div>
              <div>
                <Label>项目类型</Label>
                <div className="flex items-center space-x-2">
                  <Badge>{currentStructure.category}</Badge>
                  <Badge variant="outline">{currentStructure.priority}</Badge>
                </div>
              </div>
            </div>

            <div>
              <Label>项目描述</Label>
              {isEditing ? (
                <Textarea
                  value={currentStructure.description}
                  onChange={(e) => updateEditedStructure({ description: e.target.value })}
                  rows={2}
                />
              ) : (
                <div className="text-sm text-muted-foreground">{currentStructure.description}</div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center space-x-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">工期: {currentStructure.estimated_duration}天</span>
              </div>
              <div className="flex items-center space-x-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">团队: {currentStructure.team_size}人</span>
              </div>
              <div className="flex items-center space-x-2">
                <Sparkles className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">
                  总工时: {currentStructure.tasks.reduce((sum, task) => sum + task.estimated_hours, 0)}小时
                </span>
              </div>
            </div>

            <div className="h-px bg-border my-4" />

            {/* 任务列表 */}
            <div>
              <Label className="text-base">任务列表 ({currentStructure.tasks?.length || 0}个)</Label>
              <div className="space-y-4 mt-3">
                {currentStructure.tasks?.map((task, taskIndex) => (
                  <div key={taskIndex} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="font-medium">{task.name}</div>
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">{task.priority}</Badge>
                        <Badge variant="outline">{task.estimated_hours}h</Badge>
                      </div>
                    </div>
                    {task.description && (
                      <div className="text-sm text-muted-foreground mb-2">{task.description}</div>
                    )}
                    {task.subtasks?.length > 0 && (
                      <div>
                        <div className="text-sm font-medium mb-1">子任务:</div>
                        <div className="space-y-1">
                          {task.subtasks.map((subtask, subtaskIndex) => (
                            <div key={subtaskIndex} className="flex items-center justify-between text-sm">
                              <span>{subtask.name}</span>
                              <Badge variant="outline" className="text-xs">{subtask.estimated_hours}h</Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 风险和里程碑 */}
            {(currentStructure.risks?.length || currentStructure.milestones?.length) && (
              <>
                <div className="h-px bg-border my-4" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {currentStructure.risks && currentStructure.risks.length > 0 && (
                    <div>
                      <Label>潜在风险</Label>
                      <div className="space-y-1 mt-1">
                        {currentStructure.risks.map((risk, index) => (
                          <div key={index} className="text-sm text-muted-foreground flex items-center">
                            <AlertCircle className="h-3 w-3 mr-1 text-yellow-500" />
                            {risk}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {currentStructure.milestones && currentStructure.milestones.length > 0 && (
                    <div>
                      <Label>关键里程碑</Label>
                      <div className="space-y-1 mt-1">
                        {currentStructure.milestones.map((milestone, index) => (
                          <div key={index} className="text-sm text-muted-foreground flex items-center">
                            <CheckCircle className="h-3 w-3 mr-1 text-green-500" />
                            {milestone}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* 警告信息 */}
            {decomposeResult.warnings && decomposeResult.warnings.length > 0 && (
              <>
                <div className="h-px bg-border my-4" />
                <div>
                  <Label className="text-yellow-600">注意事项</Label>
                  <div className="space-y-1 mt-1">
                    {decomposeResult.warnings.map((warning, index) => (
                      <div key={index} className="text-sm text-yellow-600 flex items-center">
                        <AlertCircle className="h-3 w-3 mr-1" />
                        {warning}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="h-px bg-border my-4" />

            {/* 操作按钮 */}
            <div className="flex justify-end space-x-3">
              <Button variant="outline" onClick={() => clearDecomposeResult()}>
                重新拆解
              </Button>
              <Button onClick={handleCreateProject} className="flex items-center space-x-2">
                <Save className="h-4 w-4" />
                <span>创建项目</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 满意度评分对话框 */}
      <Dialog open={showSatisfactionDialog} onOpenChange={setShowSatisfactionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>项目创建成功！</DialogTitle>
            <DialogDescription>
              请为这次AI拆解的质量打分，帮助我们改进服务
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>满意度评分</Label>
              <div className="flex items-center space-x-2 mt-2">
                {[1, 2, 3, 4, 5].map((score) => (
                  <Button
                    key={score}
                    variant={satisfactionScore === score ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSatisfactionScore(score)}
                  >
                    {score}
                  </Button>
                ))}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                1=很差 2=较差 3=一般 4=较好 5=很好
              </div>
            </div>
            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setShowSatisfactionDialog(false)}>
                跳过
              </Button>
              <Button
                onClick={() => {
                  // 这里可以调用API记录满意度
                  setShowSatisfactionDialog(false);
                }}
                disabled={satisfactionScore === 0}
              >
                提交评分
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}