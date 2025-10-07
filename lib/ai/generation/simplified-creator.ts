import { SupabaseClient } from '@supabase/supabase-js';
import { SimplifiedStructure } from './simplified-generator';

interface CreateResult {
  success: boolean;
  projectId?: string;
  error?: string;
  createdCounts?: {
    tasks: number;
  };
}

export class SimplifiedProjectCreator {
  private async resolveProjectGroupId(
    supabase: SupabaseClient,
    nameOrId: string
  ): Promise<string | null> {
    // 如果已经是UUID格式，直接返回
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (uuidRegex.test(nameOrId)) {
      return nameOrId;
    }

    // 否则通过名称查询UUID
    const { data, error } = await supabase
      .from('project_groups')
      .select('id')
      .eq('name', nameOrId)
      .single();

    if (error || !data) {
      console.error('Failed to resolve project group:', error);
      return null;
    }

    return data.id;
  }

  async createProject(
    supabase: SupabaseClient,
    structure: SimplifiedStructure,
    userId: string,
    conversationId: string,
    projectGroupIdOverride?: string
  ): Promise<CreateResult> {
    try {
      const projectGroupNameOrId = projectGroupIdOverride || structure.project.projectGroupId;

      if (!projectGroupNameOrId) {
        return {
          success: false,
          error: '项目组ID缺失'
        };
      }

      // 将项目组名称解析为UUID
      const projectGroupId = await this.resolveProjectGroupId(supabase, projectGroupNameOrId);

      if (!projectGroupId) {
        return {
          success: false,
          error: `无法找到项目组: ${projectGroupNameOrId}`
        };
      }

      const projectData = {
        user_id: userId,
        project_group_id: projectGroupId,
        name: structure.project.name,
        description: structure.project.description,
        goals: structure.project.goals,
        start_date: structure.project.startDate,
        estimated_end_date: structure.project.endDate,
        priority: structure.project.priority,
        status: 'planning',
        progress_percentage: 0,
        ai_generated: true,
        ai_conversation_id: conversationId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data: project, error: projectError } = await supabase
        .from('projects')
        .insert(projectData)
        .select('id')
        .single();

      if (projectError || !project) {
        console.error('Failed to create project:', projectError);
        return {
          success: false,
          error: `创建项目失败: ${projectError?.message || '未知错误'}`,
        };
      }

      const projectId = project.id;
      let totalTasksCreated = 0;

      try {
        const tasksData = structure.tasks.map((task, index) => ({
          user_id: userId,
          project_id: projectId,
          name: task.name,
          description: task.description,
          priority: task.priority,
          status: 'todo',
          estimated_hours: task.estimatedHours,
          position: index,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }));

        const { error: tasksError, data: createdTasks } = await supabase
          .from('tasks')
          .insert(tasksData)
          .select('id');

        if (tasksError) {
          console.error('Failed to create tasks:', tasksError);
          throw new Error(`创建任务失败: ${tasksError.message}`);
        }

        totalTasksCreated = createdTasks?.length || 0;

        const { error: updateError } = await supabase
          .from('ai_conversations')
          .update({
            generated_project_id: projectId,
            status: 'completed',
            completed_at: new Date().toISOString()
          })
          .eq('id', conversationId);

        if (updateError) {
          console.warn('Failed to update conversation:', updateError);
        }

        return {
          success: true,
          projectId,
          createdCounts: {
            tasks: totalTasksCreated
          }
        };
      } catch (error: unknown) {
        await supabase.from('projects').delete().eq('id', projectId);

        return {
          success: false,
          error: (error instanceof Error ? error.message : String(error)) || '创建任务时发生错误，已回滚项目创建'
        };
      }
    } catch (error: unknown) {
      console.error('Project creation error:', error);
      return {
        success: false,
        error: (error instanceof Error ? error.message : String(error)) || '创建项目时发生未知错误'
      };
    }
  }
}

export const simplifiedProjectCreator = new SimplifiedProjectCreator();