import { createRouteHandlerClient } from '@/lib/supabase/server';
import { OpenRouterClient } from '../openrouter-client';
import { SmartMatching } from '@/types/quick-create';

interface ProjectInfo {
  id: string;
  name: string;
  description?: string;
  project_group_id: string;
  project_group_name: string;
}

interface ProjectWithGroup {
  id: string;
  name: string;
  description?: string | null;
  project_group_id: string;
  project_groups: {
    name: string;
  };
}

export class ProjectMatcher {
  private client: OpenRouterClient;

  constructor(apiKey?: string) {
    this.client = new OpenRouterClient(apiKey);
  }

  async matchProject(
    text: string,
    userId: string,
    context?: {
      currentPage?: string;
      projectId?: string;
      projectGroupId?: string;
    }
  ): Promise<SmartMatching | undefined> {
    if (context?.projectId) {
      const exactMatch = await this.getProjectById(userId, context.projectId);
      if (exactMatch) {
        return {
          projectId: exactMatch.id,
          projectName: exactMatch.name,
          projectGroupId: exactMatch.project_group_id,
          projectGroupName: exactMatch.project_group_name,
          confidence: 1.0,
          reason: '用户当前正在此项目页面',
        };
      }
    }

    if (context?.projectGroupId) {
      const projects = await this.getProjectsByGroupId(userId, context.projectGroupId);
      if (projects.length === 0) {
        return undefined;
      }

      if (projects.length === 1) {
        return {
          projectId: projects[0].id,
          projectName: projects[0].name,
          projectGroupId: projects[0].project_group_id,
          projectGroupName: projects[0].project_group_name,
          confidence: 0.8,
          reason: '该项目组只有一个项目',
        };
      }

      const match = await this.aiMatchProject(text, projects);
      if (match) {
        return match;
      }
    }

    const allProjects = await this.getAllProjects(userId);
    if (allProjects.length === 0) {
      return undefined;
    }

    const match = await this.aiMatchProject(text, allProjects);
    return match;
  }

  private async getProjectById(userId: string, projectId: string): Promise<ProjectInfo | null> {
    try {
      const supabase = await createRouteHandlerClient();

      const { data, error } = await supabase
        .from('projects')
        .select(
          `
          id,
          name,
          description,
          project_group_id,
          project_groups!inner(name)
        `
        )
        .eq('id', projectId)
        .single();

      if (error || !data) {
        console.error('[ProjectMatcher] Failed to get project by ID:', error);
        return null;
      }

      const projectWithGroup = data as unknown as ProjectWithGroup;

      return {
        id: projectWithGroup.id,
        name: projectWithGroup.name,
        description: projectWithGroup.description || undefined,
        project_group_id: projectWithGroup.project_group_id,
        project_group_name: projectWithGroup.project_groups.name,
      };
    } catch (error) {
      console.error('[ProjectMatcher] Error in getProjectById:', error);
      return null;
    }
  }

  private async getProjectsByGroupId(
    userId: string,
    projectGroupId: string
  ): Promise<ProjectInfo[]> {
    try {
      const supabase = await createRouteHandlerClient();

      const { data, error } = await supabase
        .from('projects')
        .select(
          `
          id,
          name,
          description,
          project_group_id,
          project_groups!inner(name)
        `
        )
        .eq('project_group_id', projectGroupId)
        .eq('status', 'in_progress')
        .order('updated_at', { ascending: false });

      if (error || !data) {
        console.error('[ProjectMatcher] Failed to get projects by group ID:', error);
        return [];
      }

      return data.map((p: any) => {
        const projectWithGroup = p as unknown as ProjectWithGroup;
        return {
          id: projectWithGroup.id,
          name: projectWithGroup.name,
          description: projectWithGroup.description || undefined,
          project_group_id: projectWithGroup.project_group_id,
          project_group_name: projectWithGroup.project_groups.name,
        };
      });
    } catch (error) {
      console.error('[ProjectMatcher] Error in getProjectsByGroupId:', error);
      return [];
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private async getAllProjects(userId: string): Promise<ProjectInfo[]> {
    try {
      const supabase = await createRouteHandlerClient();

      const { data, error } = await supabase
        .from('projects')
        .select(
          `
          id,
          name,
          description,
          project_group_id,
          project_groups!inner(name)
        `
        )
        .eq('status', 'in_progress')
        .order('updated_at', { ascending: false })
        .limit(20);

      if (error || !data) {
        console.error('[ProjectMatcher] Failed to get all projects:', error);
        return [];
      }

      return data.map((p: any) => {
        const projectWithGroup = p as unknown as ProjectWithGroup;
        return {
          id: projectWithGroup.id,
          name: projectWithGroup.name,
          description: projectWithGroup.description || undefined,
          project_group_id: projectWithGroup.project_group_id,
          project_group_name: projectWithGroup.project_groups.name,
        };
      });
    } catch (error) {
      console.error('[ProjectMatcher] Error in getAllProjects:', error);
      return [];
    }
  }

  private async aiMatchProject(
    text: string,
    projects: ProjectInfo[]
  ): Promise<SmartMatching | undefined> {
    const systemPrompt = this.getMatchSystemPrompt();
    const userPrompt = this.getMatchUserPrompt(text, projects);

    try {
      const { result } = await this.client.analyzeWithRetry<{
        matched_project_id: string | null;
        confidence: number;
        reason: string;
      }>(systemPrompt, userPrompt, {
        temperature: 'understanding',
        maxTokens: 1000,
        parseJson: true,
        maxRetries: 1,
      });

      if (!result.matched_project_id || result.confidence < 0.5) {
        console.warn('[ProjectMatcher] Low confidence or no match:', {
          matched_id: result.matched_project_id,
          confidence: result.confidence,
          reason: result.reason,
        });
        return undefined;
      }

      const matchedProject = projects.find((p) => p.id === result.matched_project_id);
      if (!matchedProject) {
        console.warn('[ProjectMatcher] AI returned invalid project ID:', {
          returned_id: result.matched_project_id,
          available_ids: projects.map((p: any) => p.id),
        });
        return undefined;
      }

      return {
        projectId: matchedProject.id,
        projectName: matchedProject.name,
        projectGroupId: matchedProject.project_group_id,
        projectGroupName: matchedProject.project_group_name,
        confidence: result.confidence,
        reason: result.reason,
      };
    } catch (error) {
      console.error('[ProjectMatcher] AI matching failed:', error);
      return undefined;
    }
  }

  private getMatchSystemPrompt(): string {
    return `你是一个专业的项目匹配助手。根据用户输入的任务或笔记内容,从候选项目列表中找出最相关的项目。

匹配规则:
1. **关键词匹配**: 检查用户输入中是否包含项目名称的关键词
2. **语义相关性**: 分析用户输入的主题与项目描述的相关度
3. **上下文推断**: 根据任务性质推断可能属于哪个项目

置信度评分标准:
- 0.9-1.0: 非常确定,用户输入明确提到了项目名称
- 0.7-0.89: 比较确定,用户输入与项目高度相关
- 0.5-0.69: 一般确定,有一定关联但不明显
- <0.5: 不确定,建议不匹配

注意事项:
- 如果用户输入过于简短或通用(如"开会"、"整理文档"),置信度应该较低
- 如果找不到明确的匹配,返回 null
- 优先考虑项目名称的直接匹配

返回JSON格式:
{
  "matched_project_id": "项目ID" | null,
  "confidence": 0.8,
  "reason": "匹配理由的简短说明"
}`;
  }

  private getMatchUserPrompt(text: string, projects: ProjectInfo[]): string {
    const projectList = projects
      .map(
        (p, index) =>
          `${index + 1}. ID: ${p.id}
   名称: ${p.name}
   项目组: ${p.project_group_name}
   描述: ${p.description || '无'}
`
      )
      .join('\n');

    return `用户输入: ${text}

候选项目列表:
${projectList}

请分析用户输入并返回最匹配的项目ID、置信度和理由。如果没有合适的匹配,返回 null。`;
  }
}