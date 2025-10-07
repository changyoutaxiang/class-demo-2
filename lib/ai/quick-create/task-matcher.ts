import { createRouteHandlerClient } from '@/lib/supabase/server';
import { OpenRouterClient } from '../openrouter-client';
import { SmartMatching } from '@/types/quick-create';

interface TaskInfo {
  id: string;
  name: string;
  description?: string;
  project_id: string;
  project_name: string;
  project_group_id: string;
  project_group_name: string;
}

interface TaskWithProject {
  id: string;
  name: string;
  description?: string | null;
  project_id: string;
  projects: {
    name: string;
    project_group_id: string;
    project_groups: {
      name: string;
    };
  };
}

export class TaskMatcher {
  private client: OpenRouterClient;

  constructor(apiKey?: string) {
    this.client = new OpenRouterClient(apiKey);
  }

  async matchTask(
    text: string,
    userId: string,
    context?: {
      currentPage?: string;
      projectId?: string;
      projectGroupId?: string;
    }
  ): Promise<SmartMatching | undefined> {
    let tasks: TaskInfo[] = [];

    if (context?.projectId) {
      tasks = await this.getTasksByProjectId(userId, context.projectId);
    } else if (context?.projectGroupId) {
      tasks = await this.getTasksByGroupId(userId, context.projectGroupId);
    } else {
      tasks = await this.getAllTasks(userId);
    }

    if (tasks.length === 0) {
      return undefined;
    }

    const match = await this.aiMatchTask(text, tasks);
    return match;
  }

  private async getTasksByProjectId(userId: string, projectId: string): Promise<TaskInfo[]> {
    try {
      const supabase = await createRouteHandlerClient();

      const { data, error } = await supabase
        .from('tasks')
        .select(
          `
          id,
          name,
          description,
          project_id,
          projects!inner(
            name,
            project_group_id,
            project_groups!inner(name)
          )
        `
        )
        .eq('project_id', projectId)
        .in('status', ['todo', 'in_progress', 'blocked'])
        .order('created_at', { ascending: false })
        .limit(20);

      if (error || !data) {
        console.error('[TaskMatcher] Failed to get tasks by project ID:', error);
        return [];
      }

      return data.map((t: any) => {
        const taskWithProject = t as unknown as TaskWithProject;
        return {
          id: taskWithProject.id,
          name: taskWithProject.name,
          description: taskWithProject.description || undefined,
          project_id: taskWithProject.project_id,
          project_name: taskWithProject.projects.name,
          project_group_id: taskWithProject.projects.project_group_id,
          project_group_name: taskWithProject.projects.project_groups.name,
        };
      });
    } catch (error) {
      console.error('[TaskMatcher] Error in getTasksByProjectId:', error);
      return [];
    }
  }

  private async getTasksByGroupId(userId: string, projectGroupId: string): Promise<TaskInfo[]> {
    try {
      const supabase = await createRouteHandlerClient();

      const { data, error } = await supabase
        .from('tasks')
        .select(
          `
          id,
          name,
          description,
          project_id,
          projects!inner(
            name,
            project_group_id,
            project_groups!inner(name)
          )
        `
        )
        .eq('projects.project_group_id', projectGroupId)
        .in('status', ['todo', 'in_progress', 'blocked'])
        .order('created_at', { ascending: false})
        .limit(30);

      if (error || !data) {
        console.error('[TaskMatcher] Failed to get tasks by group ID:', error);
        return [];
      }

      return data.map((t: any) => {
        const taskWithProject = t as unknown as TaskWithProject;
        return {
          id: taskWithProject.id,
          name: taskWithProject.name,
          description: taskWithProject.description || undefined,
          project_id: taskWithProject.project_id,
          project_name: taskWithProject.projects.name,
          project_group_id: taskWithProject.projects.project_group_id,
          project_group_name: taskWithProject.projects.project_groups.name,
        };
      });
    } catch (error) {
      console.error('[TaskMatcher] Error in getTasksByGroupId:', error);
      return [];
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private async getAllTasks(userId: string): Promise<TaskInfo[]> {
    try {
      const supabase = await createRouteHandlerClient();

      const { data, error } = await supabase
        .from('tasks')
        .select(
          `
          id,
          name,
          description,
          project_id,
          projects!inner(
            name,
            project_group_id,
            project_groups!inner(name)
          )
        `
        )
        .in('status', ['todo', 'in_progress', 'blocked'])
        .order('updated_at', { ascending: false })
        .limit(50);

      if (error || !data) {
        console.error('[TaskMatcher] Failed to get all tasks:', error);
        return [];
      }

      return data.map((t: any) => {
        const taskWithProject = t as unknown as TaskWithProject;
        return {
          id: taskWithProject.id,
          name: taskWithProject.name,
          description: taskWithProject.description || undefined,
          project_id: taskWithProject.project_id,
          project_name: taskWithProject.projects.name,
          project_group_id: taskWithProject.projects.project_group_id,
          project_group_name: taskWithProject.projects.project_groups.name,
        };
      });
    } catch (error) {
      console.error('[TaskMatcher] Error in getAllTasks:', error);
      return [];
    }
  }

  private async aiMatchTask(
    text: string,
    tasks: TaskInfo[]
  ): Promise<SmartMatching | undefined> {
    const systemPrompt = this.getMatchSystemPrompt();
    const userPrompt = this.getMatchUserPrompt(text, tasks);

    try {
      const { result } = await this.client.analyzeWithRetry<{
        matched_task_id: string | null;
        confidence: number;
        reason: string;
      }>(systemPrompt, userPrompt, {
        temperature: 'understanding',
        maxTokens: 1000,
        parseJson: true,
        maxRetries: 1,
      });

      if (!result.matched_task_id || result.confidence < 0.5) {
        console.warn('[TaskMatcher] Low confidence or no match:', {
          matched_id: result.matched_task_id,
          confidence: result.confidence,
          reason: result.reason,
        });
        return undefined;
      }

      const matchedTask = tasks.find((t) => t.id === result.matched_task_id);
      if (!matchedTask) {
        console.warn('[TaskMatcher] AI returned invalid task ID:', {
          returned_id: result.matched_task_id,
          available_ids: tasks.map((t: any) => t.id),
        });
        return undefined;
      }

      return {
        taskId: matchedTask.id,
        taskName: matchedTask.name,
        projectId: matchedTask.project_id,
        projectName: matchedTask.project_name,
        projectGroupId: matchedTask.project_group_id,
        projectGroupName: matchedTask.project_group_name,
        confidence: result.confidence,
        reason: result.reason,
      };
    } catch (error) {
      console.error('[TaskMatcher] AI matching failed:', error);
      return undefined;
    }
  }

  private getMatchSystemPrompt(): string {
    return `你是一个专业的任务匹配助手。根据用户输入的笔记内容,从候选任务列表中找出最相关的任务。

匹配规则:
1. **关键词匹配**: 检查用户输入中是否包含任务名称的关键词或提到了"关联XXX任务"
2. **语义相关性**: 分析用户输入的主题与任务描述的相关度
3. **上下文推断**: 根据笔记性质推断可能属于哪个任务

置信度评分标准:
- 0.9-1.0: 非常确定,用户输入明确提到了任务名称或"关联XX任务"
- 0.7-0.89: 比较确定,用户输入与任务高度相关
- 0.5-0.69: 一般确定,有一定关联但不明显
- <0.5: 不确定,建议不匹配

注意事项:
- 如果用户输入过于简短或通用(如"开会"、"整理文档"),置信度应该较低
- 如果用户明确说"关联XX任务"、"记录XX任务"、"XX任务的笔记"等,应该高置信度匹配
- 如果找不到明确的匹配,返回 null
- 优先考虑任务名称的直接匹配

返回JSON格式:
{
  "matched_task_id": "任务ID" | null,
  "confidence": 0.8,
  "reason": "匹配理由的简短说明"
}`;
  }

  private getMatchUserPrompt(text: string, tasks: TaskInfo[]): string {
    const taskList = tasks
      .map(
        (t, index) =>
          `${index + 1}. ID: ${t.id}
   任务名称: ${t.name}
   所属项目: ${t.project_name}
   项目组: ${t.project_group_name}
   任务描述: ${t.description || '无'}
`
      )
      .join('\n');

    return `用户输入: ${text}

候选任务列表:
${taskList}

请分析用户输入并返回最匹配的任务ID、置信度和理由。如果没有合适的匹配,返回 null。`;
  }
}