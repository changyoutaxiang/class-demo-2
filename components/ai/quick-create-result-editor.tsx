'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, CheckCircle, Sparkles, AlertCircle } from 'lucide-react';
import { ProjectData, TaskData, NoteData, ContentType, PriorityCN, ProjectStatusCN, TaskStatus, Priority } from '@/types/quick-create';
import { toast } from 'sonner';
import { gradientSaveButtonStyles } from '@/lib/styles/button-styles';

interface ProjectGroup {
  id: string;
  name: string;
  description?: string;
}

interface Project {
  id: string;
  name: string;
  project_group_id: string;
}

interface Task {
  id: string;
  name: string;
  project_id: string;
}

interface QuickCreateResultEditorProps {
  type: ContentType;
  data: ProjectData | TaskData | NoteData | any;
  onCancel: () => void;
  onSuccess: () => void;
  contextProjectId?: string | null;
  contextProjectName?: string | null;
  smartMatching?: {
    projectGroupId?: string;
    projectGroupName?: string;
    projectId?: string;
    projectName?: string;
    taskId?: string;
    taskName?: string;
    confidence: number;
    reason: string;
  };
}

export function QuickCreateResultEditor({
  type,
  data: initialData,
  onCancel,
  onSuccess,
  contextProjectId,
  contextProjectName,
  smartMatching
}: QuickCreateResultEditorProps) {
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('__none__');
  const [selectedTaskId, setSelectedTaskId] = useState<string>('__none__');
  const [editableData, setEditableData] = useState(initialData);
  const [isSaving, setSaving] = useState(false);
  const [isLoadingGroups, setIsLoadingGroups] = useState(true);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [defaultCategoryId, setDefaultCategoryId] = useState<string | null>(null);

  useEffect(() => {
    if (type === 'project') {
      fetchProjectGroups();
    } else if (type === 'task') {
      fetchProjects();
    } else if (type === 'note') {
      fetchProjects();
      fetchProjectGroupsForDefaultCategory();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  useEffect(() => {
    if (type === 'note' && selectedProjectId) {
      fetchTasks(selectedProjectId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, selectedProjectId]);

  const fetchProjectGroups = async () => {
    try {
      setIsLoadingGroups(true);
      const response = await fetch('/api/project-groups');
      if (response.ok) {
        const result = await response.json();
        // 🔧 修复：API 返回格式是 { data: { groups: [...] } }
        const groups = result.data?.groups || result.groups || [];
        setProjectGroups(groups);
        if (groups.length > 0) {
          setSelectedGroupId(groups[0].id);
        }
      }
    } catch (error) {
      console.error('获取项目组失败:', error);
      toast.error('获取项目组列表失败');
    } finally {
      setIsLoadingGroups(false);
    }
  };

  const fetchProjectGroupsForDefaultCategory = async () => {
    try {
      const response = await fetch('/api/project-groups');
      if (response.ok) {
        const result = await response.json();
        // 🔧 修复：API 返回格式是 { data: { groups: [...] } }
        const groups = result.data?.groups || result.groups || [];
        const dailyProjectGroup = groups.find((g: ProjectGroup) =>
          g.name === '日常项目' || g.name.includes('日常')
        );
        if (dailyProjectGroup) {
          setDefaultCategoryId(dailyProjectGroup.id);
        } else if (groups.length > 0) {
          setDefaultCategoryId(groups[groups.length - 1].id);
        }
      }
    } catch (error) {
      console.error('获取默认项目组失败:', error);
    }
  };

  const fetchProjects = async () => {
    try {
      setIsLoadingProjects(true);
      const response = await fetch('/api/projects?limit=100');
      if (response.ok) {
        const result = await response.json();
        console.log('[QuickCreateResultEditor] 获取到的项目数据:', result);
        const projects = result.data?.projects || result.projects || [];
        console.log('[QuickCreateResultEditor] 项目数量:', projects.length);
        setProjects(projects);

        if (smartMatching?.projectId && projects.some((p: Project) => p.id === smartMatching.projectId)) {
          setSelectedProjectId(smartMatching.projectId);
          console.log('[QuickCreateResultEditor] AI智能匹配到项目:', smartMatching.projectName, '(置信度:', smartMatching.confidence, ')');
          console.log('[QuickCreateResultEditor] 匹配理由:', smartMatching.reason);
          if (smartMatching.taskId) {
            console.log('[QuickCreateResultEditor] AI同时匹配到任务:', smartMatching.taskName);
          }
        } else if (contextProjectId && projects.some((p: Project) => p.id === contextProjectId)) {
          setSelectedProjectId(contextProjectId);
          console.log('[QuickCreateResultEditor] 自动选中上下文项目:', contextProjectName || contextProjectId);
        } else if (projects.length > 0 && type === 'task') {
          setSelectedProjectId(projects[0].id);
          console.log('[QuickCreateResultEditor] 默认选中项目ID:', projects[0].id);
        } else if (projects.length === 0) {
          console.warn('[QuickCreateResultEditor] 没有可用项目');
        } else if (type === 'note') {
          setSelectedProjectId('__none__');
        }
      } else {
        console.error('[QuickCreateResultEditor] 获取项目失败,状态码:', response.status);
        toast.error('获取项目列表失败');
      }
    } catch (error) {
      console.error('[QuickCreateResultEditor] 获取项目列表异常:', error);
      toast.error('获取项目列表失败');
    } finally {
      setIsLoadingProjects(false);
    }
  };

  const fetchTasks = async (projectId: string) => {
    try {
      setIsLoadingTasks(true);
      const response = await fetch(`/api/tasks?project_id=${projectId}&limit=100`);
      if (response.ok) {
        const result = await response.json();
        console.log('[QuickCreateResultEditor] 获取到的任务数据:', result);
        const tasks = result.data?.tasks || result.tasks || [];
        console.log('[QuickCreateResultEditor] 任务数量:', tasks.length);
        setTasks(tasks);

        if (smartMatching?.taskId && tasks.some((t: Task) => t.id === smartMatching.taskId)) {
          setSelectedTaskId(smartMatching.taskId);
          console.log('[QuickCreateResultEditor] AI智能匹配到任务:', smartMatching.taskName, '(置信度:', smartMatching.confidence, ')');
        } else {
          setSelectedTaskId('__none__');
        }
      } else {
        console.error('[QuickCreateResultEditor] 获取任务失败,状态码:', response.status);
        toast.error('获取任务列表失败');
      }
    } catch (error) {
      console.error('[QuickCreateResultEditor] 获取任务列表异常:', error);
      toast.error('获取任务列表失败');
    } finally {
      setIsLoadingTasks(false);
    }
  };

  const handleSave = async () => {
    if (type === 'project' && !selectedGroupId) {
      toast.error('请选择项目组');
      return;
    }

    if (type === 'task' && !selectedProjectId) {
      toast.error('请选择项目');
      return;
    }

    setSaving(true);
    try {
      let endpoint = '';
      let body: any = {};

      if (type === 'project') {
        endpoint = '/api/projects';
        const projectData = editableData as ProjectData;
        body = {
          name: projectData.name,
          description: projectData.description || '',
          project_group_id: selectedGroupId,
          priority: projectData.priority,
          status: projectData.status || '规划中',
        };

        if (projectData.owner) {
          body.owner = projectData.owner;
        }
        if (projectData.start_date) {
          body.start_date = projectData.start_date;
        }
        if (projectData.estimated_end_date) {
          body.estimated_end_date = projectData.estimated_end_date;
        }
      } else if (type === 'task') {
        endpoint = '/api/tasks';
        const taskData = editableData as TaskData;

        const statusMapCN: Record<string, string> = {
          'planning': '规划中',
          'todo': '待办',
          'in_progress': '进行中',
          'done': '已完成',
          'blocked': '阻塞中'
        };

        const priorityMapCN: Record<string, string> = {
          'low': '低',
          'medium': '中',
          'high': '高',
          'urgent': '紧急'
        };

        body = {
          title: taskData.title,
          description: taskData.description || '',
          status: statusMapCN[taskData.status] || '待办',
          priority: priorityMapCN[taskData.priority] || '中',
          project_id: selectedProjectId,
        };

        if (taskData.due_date) {
          body.due_date = taskData.due_date;
        }
      } else if (type === 'note') {
        endpoint = '/api/notebooks';
        const noteData = editableData as NoteData;
        body = {
          title: noteData.title,
          content: noteData.content || '',
          tags: noteData.tags || [],
          is_favorite: noteData.is_favorite || false,
        };

        // 🔧 修复：不能同时设置 project_id 和 task_id（违反数据库约束）
        // 优先级：task_id > project_id > 独立笔记
        if (selectedTaskId && selectedTaskId !== '__none__') {
          // 只关联任务，不设置 project_id
          body.task_id = selectedTaskId;

          // 从任务获取项目组ID用于分类
          const selectedTask = tasks.find(t => t.id === selectedTaskId);
          if (selectedTask?.project_id) {
            const taskProject = projects.find(p => p.id === selectedTask.project_id);
            if (taskProject?.project_group_id) {
              body.category = taskProject.project_group_id;
            }
          }
        } else if (selectedProjectId && selectedProjectId !== '__none__') {
          // 只关联项目
          body.project_id = selectedProjectId;

          // 从项目获取项目组ID用于分类
          const selectedProject = projects.find(p => p.id === selectedProjectId);
          if (selectedProject?.project_group_id) {
            body.category = selectedProject.project_group_id;
          }
        } else {
          // 独立笔记，使用默认分类
          if (defaultCategoryId) {
            body.category = defaultCategoryId;
          }
        }
      }

      console.log(`[QuickCreateResultEditor] 准备保存${type},端点:`, endpoint);
      console.log('[QuickCreateResultEditor] 请求体:', JSON.stringify(body, null, 2));

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[QuickCreateResultEditor] HTTP状态:', response.status);
        console.error('[QuickCreateResultEditor] 响应文本:', errorText);

        let errorData: any = {};
        try {
          errorData = JSON.parse(errorText);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (e) {
          console.error('[QuickCreateResultEditor] 无法解析错误响应为JSON');
        }

        console.error('[QuickCreateResultEditor] 解析后的错误数据:', errorData);

        const errorMessage = errorData.error?.message || errorData.error || errorData.message || errorText || '保存失败';
        throw new Error(errorMessage);
      }

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const _result = await response.json();

      toast.success(`${type === 'project' ? '项目' : type === 'task' ? '任务' : '笔记'}创建成功！`, {
        description: `已成功创建"${body.name || body.title}"`,
      });

      onSuccess();
    } catch (error) {
      console.error('保存失败:', error);
      toast.error('保存失败', {
        description: error instanceof Error ? error.message : '请稍后重试',
      });
    } finally {
      setSaving(false);
    }
  };

  const renderProjectEditor = () => {
    const data = editableData as ProjectData;

    return (
      <div className="space-y-4">
        <Alert className="border-purple-200 bg-purple-50">
          <Sparkles className="h-4 w-4 text-purple-600" />
          <AlertDescription className="text-purple-900">
            AI已为您解析项目信息，您可以编辑后保存
          </AlertDescription>
        </Alert>

        {isLoadingGroups ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在加载项目组...
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="project-group">项目组 *</Label>
            <Select value={selectedGroupId} onValueChange={setSelectedGroupId}>
              <SelectTrigger id="project-group">
                <SelectValue placeholder="选择项目组" />
              </SelectTrigger>
              <SelectContent>
                {projectGroups.map((group: any) => (
                  <SelectItem key={group.id} value={group.id}>
                    {group.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="project-name">项目名称 *</Label>
          <Input
            id="project-name"
            value={data.name}
            onChange={(e) => setEditableData({ ...data, name: e.target.value })}
            placeholder="请输入项目名称"
            maxLength={100}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-description">项目描述</Label>
          <Textarea
            id="project-description"
            value={data.description || ''}
            onChange={(e) => setEditableData({ ...data, description: e.target.value })}
            placeholder="请输入项目描述"
            rows={4}
            maxLength={500}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="project-priority">优先级</Label>
            <Select
              value={data.priority}
              onValueChange={(value: PriorityCN) => setEditableData({ ...data, priority: value })}
            >
              <SelectTrigger id="project-priority">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="低">低</SelectItem>
                <SelectItem value="中">中</SelectItem>
                <SelectItem value="高">高</SelectItem>
                <SelectItem value="紧急">紧急</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="project-status">状态</Label>
            <Select
              value={data.status}
              onValueChange={(value: ProjectStatusCN) => setEditableData({ ...data, status: value })}
            >
              <SelectTrigger id="project-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="规划中">规划中</SelectItem>
                <SelectItem value="进行中">进行中</SelectItem>
                <SelectItem value="已暂停">已暂停</SelectItem>
                <SelectItem value="已完成">已完成</SelectItem>
                <SelectItem value="已取消">已取消</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-owner">负责人（可选）</Label>
          <Input
            id="project-owner"
            value={data.owner || ''}
            onChange={(e) => setEditableData({ ...data, owner: e.target.value })}
            placeholder="请输入项目负责人"
            maxLength={100}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="project-start-date">开始日期（可选）</Label>
            <Input
              id="project-start-date"
              type="date"
              value={data.start_date ? data.start_date.split('T')[0] : ''}
              onChange={(e) => setEditableData({ ...data, start_date: e.target.value ? `${e.target.value}T00:00:00.000Z` : undefined })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="project-end-date">预计结束日期（可选）</Label>
            <Input
              id="project-end-date"
              type="date"
              value={data.estimated_end_date ? data.estimated_end_date.split('T')[0] : ''}
              onChange={(e) => setEditableData({ ...data, estimated_end_date: e.target.value ? `${e.target.value}T00:00:00.000Z` : undefined })}
            />
          </div>
        </div>
      </div>
    );
  };

  const renderTaskEditor = () => {
    const data = editableData as TaskData;

    return (
      <div className="space-y-4">
        <Alert className="border-blue-200 bg-blue-50">
          <Sparkles className="h-4 w-4 text-blue-600" />
          <AlertDescription className="text-blue-900">
            AI已为您解析任务信息，您可以编辑后保存
          </AlertDescription>
        </Alert>

        {isLoadingProjects ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在加载项目列表...
          </div>
        ) : projects.length === 0 ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              暂无可用项目，请先创建项目后再添加任务
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="task-project">关联项目 *</Label>
            <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
              <SelectTrigger id="task-project">
                <SelectValue placeholder="选择项目" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((project: any) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="task-title">任务标题 *</Label>
          <Input
            id="task-title"
            value={data.title}
            onChange={(e) => setEditableData({ ...data, title: e.target.value })}
            placeholder="请输入任务标题"
            maxLength={100}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="task-description">任务描述</Label>
          <Textarea
            id="task-description"
            value={data.description || ''}
            onChange={(e) => setEditableData({ ...data, description: e.target.value })}
            placeholder="请输入任务描述"
            rows={4}
            maxLength={1000}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="task-status">状态</Label>
            <Select
              value={data.status || 'todo'}
              onValueChange={(value: TaskStatus) => setEditableData({ ...data, status: value })}
            >
              <SelectTrigger id="task-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="planning">规划中</SelectItem>
                <SelectItem value="todo">待办</SelectItem>
                <SelectItem value="in_progress">进行中</SelectItem>
                <SelectItem value="done">已完成</SelectItem>
                <SelectItem value="blocked">阻塞中</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="task-priority">优先级</Label>
            <Select
              value={data.priority || 'medium'}
              onValueChange={(value: Priority) => setEditableData({ ...data, priority: value })}
            >
              <SelectTrigger id="task-priority">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">低</SelectItem>
                <SelectItem value="medium">中</SelectItem>
                <SelectItem value="high">高</SelectItem>
                <SelectItem value="urgent">紧急</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="task-due-date">完成日期（可选）</Label>
          <Input
            id="task-due-date"
            type="date"
            value={data.due_date ? data.due_date.split('T')[0] : ''}
            onChange={(e) => setEditableData({ ...data, due_date: e.target.value ? `${e.target.value}T00:00:00.000Z` : null })}
          />
        </div>
      </div>
    );
  };

  const renderNoteEditor = () => {
    const data = editableData as NoteData;

    return (
      <div className="space-y-4">
        <Alert className="border-yellow-200 bg-yellow-50">
          <Sparkles className="h-4 w-4 text-yellow-600" />
          <AlertDescription className="text-yellow-900">
            AI已为您解析笔记信息，您可以编辑后保存
          </AlertDescription>
        </Alert>

        {isLoadingProjects ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在加载项目列表...
          </div>
        ) : projects.length > 0 ? (
          <>
            <div className="space-y-2">
              <Label htmlFor="note-project">关联项目（可选）</Label>
              <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                <SelectTrigger id="note-project">
                  <SelectValue placeholder="选择项目（可选）" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">不关联项目</SelectItem>
                  {projects.map((project: any) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedProjectId && selectedProjectId !== '__none__' && (
              isLoadingTasks ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  正在加载任务列表...
                </div>
              ) : tasks.length > 0 ? (
                <div className="space-y-2">
                  <Label htmlFor="note-task">关联任务（可选）</Label>
                  <Select value={selectedTaskId} onValueChange={setSelectedTaskId}>
                    <SelectTrigger id="note-task">
                      <SelectValue placeholder="选择任务（可选）" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">不关联任务</SelectItem>
                      {tasks.map((task: any) => (
                        <SelectItem key={task.id} value={task.id}>
                          {task.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <Alert>
                  <AlertDescription>
                    该项目暂无任务
                  </AlertDescription>
                </Alert>
              )
            )}
          </>
        ) : (
          <Alert>
            <AlertDescription>
              暂无可用项目，笔记将创建为独立笔记
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label htmlFor="note-title">笔记标题 *</Label>
          <Input
            id="note-title"
            value={data.title}
            onChange={(e) => setEditableData({ ...data, title: e.target.value })}
            placeholder="请输入笔记标题"
            maxLength={200}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="note-content">笔记内容</Label>
          <Textarea
            id="note-content"
            value={data.content || ''}
            onChange={(e) => setEditableData({ ...data, content: e.target.value })}
            placeholder="请输入笔记内容"
            rows={8}
            maxLength={50000}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="note-tags">标签</Label>
          <Input
            id="note-tags"
            value={(data.tags || []).join(', ')}
            onChange={(e) => setEditableData({ ...data, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })}
            placeholder="用逗号分隔多个标签"
          />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {type === 'project' && renderProjectEditor()}
      {type === 'task' && renderTaskEditor()}
      {type === 'note' && renderNoteEditor()}

      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button variant="outline" onClick={onCancel} disabled={isSaving}>
          取消
        </Button>
        <Button
          onClick={handleSave}
          disabled={isSaving || (type === 'project' && !selectedGroupId) || (type === 'task' && !selectedProjectId)}
          className={gradientSaveButtonStyles}
        >
          {isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              保存中...
            </>
          ) : (
            <>
              <CheckCircle className="mr-2 h-4 w-4" />
              确认保存
            </>
          )}
        </Button>
      </div>
    </div>
  );
}