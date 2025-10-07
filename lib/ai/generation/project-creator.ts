import { SupabaseClient } from '@supabase/supabase-js';
import { AIGeneratedStructure } from '@/types/ai-dialogue';

interface CreateProjectResult {
  success: boolean;
  projectId?: string;
  error?: string;
  createdCounts?: {
    tasks: number;
    subtasks: number;
  };
}

export class ProjectCreator {
  async createProjectFromAI(
    supabase: SupabaseClient,
    structure: AIGeneratedStructure,
    userId: string,
    conversationId: string,
    projectGroupIdOverride?: string
  ): Promise<CreateProjectResult> {
    try {
      const projectGroupId = projectGroupIdOverride || structure.project.projectGroupId;

      if (!projectGroupId) {
        return {
          success: false,
          error: '项目组ID缺失',
        };
      }

      const projectData = {
        user_id: userId,
        project_group_id: projectGroupId,
        name: structure.project.name,
        description: structure.project.description,
        start_date: structure.project.startDate,
        end_date: structure.project.endDate,
        priority: structure.project.priority,
        status: structure.project.status || 'planning',
        progress: 0,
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
      let totalSubtasksCreated = 0;
      const createdTaskIds: string[] = [];

      try {
        for (let taskIndex = 0; taskIndex < structure.tasks.length; taskIndex++) {
          const taskData = structure.tasks[taskIndex];

          const { data: task, error: taskError } = await supabase
            .from('tasks')
            .insert({
              user_id: userId,
              project_id: projectId,
              name: taskData.name,
              description: taskData.description,
              priority: taskData.priority,
              status: 'todo',
              estimated_hours: taskData.estimatedHours,
              order_index: taskIndex,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .select('id')
            .single();

          if (taskError || !task) {
            console.error(`Failed to create task ${taskIndex}:`, taskError);
            throw new Error(`创建任务 "${taskData.name}" 失败: ${taskError?.message || '未知错误'}`);
          }

          createdTaskIds.push(task.id);
          totalTasksCreated++;

          const subtasksToInsert = taskData.subtasks.map((subtaskData, subtaskIndex) => ({
            user_id: userId,
            task_id: task.id,
            title: subtaskData.title,
            description: subtaskData.description,
            estimated_hours: subtaskData.estimatedHours,
            priority: subtaskData.priority,
            status: 'todo',
            order_index: subtaskIndex,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }));

          const { data: subtasks, error: subtasksError } = await supabase
            .from('subtasks')
            .insert(subtasksToInsert)
            .select('id');

          if (subtasksError) {
            console.error(`Failed to create subtasks for task ${task.id}:`, subtasksError);
            throw new Error(
              `创建任务 "${taskData.name}" 的子任务失败: ${subtasksError.message}`
            );
          }

          totalSubtasksCreated += subtasks?.length || 0;
        }

        if (totalTasksCreated === 0) {
          throw new Error('未能创建任何任务');
        }

        await supabase
          .from('ai_conversations')
          .update({ generated_project_id: projectId })
          .eq('id', conversationId);
      } catch (error: unknown) {
        console.error('Task/Subtask creation failed, rolling back...', error);

        try {
          if (createdTaskIds.length > 0) {
            const { error: subtaskDeleteError } = await supabase
              .from('subtasks')
              .delete()
              .in('task_id', createdTaskIds);

            if (subtaskDeleteError) {
              console.error('Failed to rollback subtasks:', subtaskDeleteError);
            }

            const { error: taskDeleteError } = await supabase
              .from('tasks')
              .delete()
              .in('id', createdTaskIds);

            if (taskDeleteError) {
              console.error('Failed to rollback tasks:', taskDeleteError);
            }
          }

          const { error: projectDeleteError } = await supabase
            .from('projects')
            .delete()
            .eq('id', projectId);

          if (projectDeleteError) {
            console.error('Failed to rollback project:', projectDeleteError);
            return {
              success: false,
              error: `创建任务失败，回滚失败！项目ID ${projectId} 可能存在孤立数据。错误: ${(error as any)?.message}`,
            };
          }
        } catch (rollbackError: unknown) {
          console.error('Rollback process failed:', rollbackError);
          return {
            success: false,
            error: `创建失败且回滚失败！可能存在孤立数据。原错误: ${(error as any)?.message}`,
          };
        }

        return {
          success: false,
          error: (error instanceof Error ? error.message : String(error)) || '创建任务失败，已回滚所有更改',
        };
      }

      return {
        success: true,
        projectId,
        createdCounts: {
          tasks: totalTasksCreated,
          subtasks: totalSubtasksCreated,
        },
      };
    } catch (error: unknown) {
      console.error('Project creation failed:', error);
      return {
        success: false,
        error: (error instanceof Error ? error.message : String(error)) || '项目创建过程发生未知错误',
      };
    }
  }

  async saveGenerationLog(
    supabase: SupabaseClient,
    logData: {
      conversationId: string;
      userId: string;
      userInput: string;
      clarifiedRequirements: any;
      generatedStructure: AIGeneratedStructure;
      matchedProjectGroupId: string;
      matchConfidence: number;
      matchReasoning: string;
      executionStatus: 'pending' | 'success' | 'failed';
      createdProjectId?: string;
      errorMessage?: string;
      modelUsed: string;
      tokensUsed: any;
      generationTimeMs: number;
    }
  ): Promise<void> {
    try {
      const { error } = await supabase.from('ai_generation_logs').insert({
        conversation_id: logData.conversationId,
        user_id: logData.userId,
        user_input: logData.userInput,
        clarified_requirements: logData.clarifiedRequirements,
        generated_structure: logData.generatedStructure,
        matched_project_group_id: logData.matchedProjectGroupId,
        match_confidence: logData.matchConfidence,
        match_reasoning: logData.matchReasoning,
        execution_status: logData.executionStatus,
        created_project_id: logData.createdProjectId,
        error_message: logData.errorMessage,
        model_used: logData.modelUsed,
        tokens_used: logData.tokensUsed,
        generation_time_ms: logData.generationTimeMs,
        created_at: new Date().toISOString(),
        executed_at: logData.executionStatus !== 'pending' ? new Date().toISOString() : null,
      });

      if (error) {
        console.error('Failed to save generation log:', error);
      }
    } catch (error) {
      console.error('Error saving generation log:', error);
    }
  }

  async updateGenerationLogStatus(
    supabase: SupabaseClient,
    conversationId: string,
    status: 'success' | 'failed',
    projectId?: string,
    errorMessage?: string
  ): Promise<void> {
    try {
      const updates: any = {
        execution_status: status,
        executed_at: new Date().toISOString(),
      };

      if (projectId) {
        updates.created_project_id = projectId;
      }

      if (errorMessage) {
        updates.error_message = errorMessage;
      }

      const { error } = await supabase
        .from('ai_generation_logs')
        .update(updates)
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error) {
        console.error('Failed to update generation log status:', error);
      }
    } catch (error) {
      console.error('Error updating generation log status:', error);
    }
  }
}

export const projectCreator = new ProjectCreator();