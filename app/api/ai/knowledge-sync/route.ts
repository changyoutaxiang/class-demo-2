import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

// POST - 同步数据到知识库
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      source_type,
      force_refresh,
      scope_level,
      project_group_id,
      project_id,
      task_id
    } = await request.json();

    console.log('开始知识库同步:', {
      source_type,
      force_refresh,
      scope_level,
      project_group_id,
      project_id,
      task_id
    });

    let syncCount = 0;

    // 如果强制刷新，先清空对应类型的知识库数据
    if (force_refresh && source_type) {
      const { error: deleteError } = await supabase
        .from('knowledge_base')
        .delete()
        .eq('source_type', source_type);

      if (deleteError) {
        console.error('清空知识库失败:', deleteError);
      }
    }

    // 同步项目数据
    if (!source_type || source_type === 'project') {
      let projectQuery = supabase
        .from('projects')
        .select('id, name, description, goals, notes, priority, status, project_group_id');

      // 根据层级过滤项目
      if (scope_level === 'project_group' && project_group_id) {
        projectQuery = projectQuery.eq('project_group_id', project_group_id);
      } else if (scope_level === 'project' && project_id) {
        projectQuery = projectQuery.eq('id', project_id);
      } else if (scope_level === 'task' && project_id) {
        projectQuery = projectQuery.eq('id', project_id);
      }

      const { data: projects, error: projectError } = await projectQuery;

      if (projectError) {
        console.error('获取项目数据失败:', projectError);
      } else if (projects) {
        for (const project of projects) {
          const content = [
            project.description || '',
            project.goals || '',
            project.notes || ''
          ].filter(Boolean).join(' ');

          if (content.trim()) {
            const { error: insertError } = await supabase
              .from('knowledge_base')
              .upsert({
                source_type: 'project',
                source_id: project.id,
                title: project.name,
                content: content,
                tags: [project.priority, project.status].filter(Boolean)
              });

            if (!insertError) {
              syncCount++;
            } else {
              console.error('项目同步失败:', project.id, insertError);
            }
          }
        }
      }
    }

    // 同步任务数据
    if (!source_type || source_type === 'task') {
      let taskQuery = supabase
        .from('tasks')
        .select('id, name, description, notes, priority, status, project_id');

      // 根据层级过滤任务
      if (scope_level === 'project_group' && project_group_id) {
        // 获取项目组下的所有项目ID
        const { data: groupProjects } = await supabase
          .from('projects')
          .select('id')
          .eq('project_group_id', project_group_id);

        if (groupProjects && groupProjects.length > 0) {
          const projectIds = groupProjects.map(p => p.id);
          taskQuery = taskQuery.in('project_id', projectIds);
        }
      } else if (scope_level === 'project' && project_id) {
        taskQuery = taskQuery.eq('project_id', project_id);
      } else if (scope_level === 'task' && task_id) {
        taskQuery = taskQuery.eq('id', task_id);
      }

      const { data: tasks, error: taskError } = await taskQuery;

      if (taskError) {
        console.error('获取任务数据失败:', taskError);
      } else if (tasks) {
        for (const task of tasks) {
          const content = [
            task.description || '',
            task.notes || ''
          ].filter(Boolean).join(' ');

          if (content.trim()) {
            const { error: insertError } = await supabase
              .from('knowledge_base')
              .upsert({
                source_type: 'task',
                source_id: task.id,
                title: task.name,
                content: content,
                tags: [task.priority, task.status].filter(Boolean)
              });

            if (!insertError) {
              syncCount++;
            } else {
              console.error('任务同步失败:', task.id, insertError);
            }
          }
        }
      }
    }

    // 同步子任务数据
    if (!source_type || source_type === 'subtask') {
      const { data: subtasks, error: subtaskError } = await supabase
        .from('subtasks')
        .select('id, title, description, notes, priority, status');

      if (subtaskError) {
        console.error('获取子任务数据失败:', subtaskError);
      } else if (subtasks) {
        for (const subtask of subtasks) {
          const content = [
            subtask.description || '',
            subtask.notes || ''
          ].filter(Boolean).join(' ');

          if (content.trim()) {
            const { error: insertError } = await supabase
              .from('knowledge_base')
              .upsert({
                source_type: 'subtask',
                source_id: subtask.id,
                title: subtask.title,
                content: content,
                tags: [subtask.priority, subtask.status].filter(Boolean)
              });

            if (!insertError) {
              syncCount++;
            } else {
              console.error('子任务同步失败:', subtask.id, insertError);
            }
          }
        }
      }
    }

    // 同步记事本数据
    if (!source_type || source_type === 'notebook') {
      let notebookQuery = supabase
        .from('notebooks')
        .select('id, title, content, tags, task_id');

      // 根据层级过滤记事本
      if (scope_level === 'task' && task_id) {
        notebookQuery = notebookQuery.eq('task_id', task_id);
      } else if (scope_level === 'project' && project_id) {
        // 获取项目下的所有任务ID
        const { data: projectTasks } = await supabase
          .from('tasks')
          .select('id')
          .eq('project_id', project_id);

        if (projectTasks && projectTasks.length > 0) {
          const taskIds = projectTasks.map(t => t.id);
          notebookQuery = notebookQuery.in('task_id', taskIds);
        }
      } else if (scope_level === 'project_group' && project_group_id) {
        // 获取项目组下的所有项目ID，再获取所有任务ID
        const { data: groupProjects } = await supabase
          .from('projects')
          .select('id')
          .eq('project_group_id', project_group_id);

        if (groupProjects && groupProjects.length > 0) {
          const projectIds = groupProjects.map(p => p.id);
          const { data: groupTasks } = await supabase
            .from('tasks')
            .select('id')
            .in('project_id', projectIds);

          if (groupTasks && groupTasks.length > 0) {
            const taskIds = groupTasks.map(t => t.id);
            notebookQuery = notebookQuery.in('task_id', taskIds);
          }
        }
      }

      const { data: notebooks, error: notebookError } = await notebookQuery;

      if (notebookError) {
        console.error('获取记事本数据失败:', notebookError);
      } else if (notebooks) {
        for (const notebook of notebooks) {
          if (notebook.content?.trim()) {
            const { error: insertError } = await supabase
              .from('knowledge_base')
              .upsert({
                source_type: 'notebook',
                source_id: notebook.id,
                title: notebook.title,
                content: notebook.content,
                tags: notebook.tags || []
              });

            if (!insertError) {
              syncCount++;
            } else {
              console.error('记事本同步失败:', notebook.id, insertError);
            }
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      synced_count: syncCount,
      message: `成功同步 ${syncCount} 条记录到知识库`
    });

  } catch (error) {
    console.error('知识库同步错误:', error);
    return NextResponse.json(
      { error: '知识库同步失败' },
      { status: 500 }
    );
  }
}

// GET - 获取知识库统计信息
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const scopeLevel = searchParams.get('scope_level');
    const projectGroupId = searchParams.get('project_group_id');
    const projectId = searchParams.get('project_id');
    const taskId = searchParams.get('task_id');

    let query = supabase
      .from('knowledge_base')
      .select('source_type, source_id');

    // 根据层级过滤统计
    if (scopeLevel && scopeLevel !== 'all') {
      const sourceIds: string[] = [];

      if (scopeLevel === 'task' && taskId) {
        sourceIds.push(taskId);
        query = query.eq('source_type', 'task').in('source_id', sourceIds);
      } else if (scopeLevel === 'project' && projectId) {
        // 获取项目相关的所有数据
        sourceIds.push(projectId);

        // 获取项目下的任务
        const { data: projectTasks } = await supabase
          .from('tasks')
          .select('id')
          .eq('project_id', projectId);

        if (projectTasks) {
          sourceIds.push(...projectTasks.map(t => t.id));
        }

        query = query.in('source_id', sourceIds);
      } else if (scopeLevel === 'project_group' && projectGroupId) {
        // 获取项目组下的所有项目
        const { data: groupProjects } = await supabase
          .from('projects')
          .select('id')
          .eq('project_group_id', projectGroupId);

        if (groupProjects) {
          sourceIds.push(...groupProjects.map(p => p.id));

          // 获取这些项目下的所有任务
          const { data: groupTasks } = await supabase
            .from('tasks')
            .select('id')
            .in('project_id', groupProjects.map(p => p.id));

          if (groupTasks) {
            sourceIds.push(...groupTasks.map(t => t.id));
          }

          query = query.in('source_id', sourceIds);
        }
      }
    }

    const { data: stats, error } = await query.order('source_type');

    if (error) {
      throw error;
    }

    const sourceStats = stats?.reduce((acc, item) => {
      acc[item.source_type] = (acc[item.source_type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>) || {};

    const totalEntries = stats?.length || 0;

    return NextResponse.json({
      total_entries: totalEntries,
      source_breakdown: sourceStats
    });

  } catch (error) {
    console.error('获取知识库统计失败:', error);
    return NextResponse.json(
      { error: '获取知识库统计失败' },
      { status: 500 }
    );
  }
}