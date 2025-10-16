import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { supabase } from '@/lib/supabase/client';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function GET(request: NextRequest) {
  try {
    // 获取所有数据
    const [
      projectGroups,
      projects,
      tasks,
      subtasks,
      dependencies,
      tags,
      projectTags,
      taskTags,
      timeEntries,
      attachments,
    ] = await Promise.all([
      supabase.from('project_groups').select('*'),
      supabase.from('projects').select('*'),
      supabase.from('tasks').select('*'),
      supabase.from('subtasks').select('*'),
      supabase.from('subtask_dependencies').select('*'),
      supabase.from('tags').select('*'),
      supabase.from('project_tags').select('*'),
      supabase.from('task_tags').select('*'),
      supabase.from('time_entries').select('*'),
      supabase.from('attachments').select('*'),
    ]);

    // 检查错误
    const errors = [
      projectGroups.error,
      projects.error,
      tasks.error,
      subtasks.error,
      dependencies.error,
      tags.error,
      projectTags.error,
      taskTags.error,
      timeEntries.error,
      attachments.error,
    ].filter(Boolean);

    if (errors.length > 0) {
      console.error('Backup errors:', errors);
      return NextResponse.json(
        { error: '备份数据时出错', details: errors },
        { status: 500 }
      );
    }

    // 构建备份数据
    const backupData = {
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      data: {
        project_groups: projectGroups.data || [],
        projects: projects.data || [],
        tasks: tasks.data || [],
        subtasks: subtasks.data || [],
        subtask_dependencies: dependencies.data || [],
        tags: tags.data || [],
        project_tags: projectTags.data || [],
        task_tags: taskTags.data || [],
        time_entries: timeEntries.data || [],
        attachments: attachments.data || [],
      },
      metadata: {
        project_groups_count: projectGroups.data?.length || 0,
        projects_count: projects.data?.length || 0,
        tasks_count: tasks.data?.length || 0,
        subtasks_count: subtasks.data?.length || 0,
        tags_count: tags.data?.length || 0,
        attachments_count: attachments.data?.length || 0,
      },
    };

    // 创建文件名
    const fileName = `project-backup-${new Date().toISOString().split('T')[0]}.json`;

    // 返回JSON文件
    return new NextResponse(JSON.stringify(backupData, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });
  } catch (error) {
    console.error('Backup error:', error);
    return NextResponse.json(
      { error: '备份失败', details: error },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const backupData = await request.json();

    // 验证备份数据格式
    if (!backupData.version || !backupData.data) {
      return NextResponse.json(
        { error: '无效的备份文件格式' },
        { status: 400 }
      );
    }

    // 恢复数据的顺序很重要，要先恢复没有外键依赖的表
    const restoreOrder = [
      'project_groups',
      'projects',
      'tasks',
      'subtasks',
      'subtask_dependencies',
      'tags',
      'project_tags',
      'task_tags',
      'time_entries',
      'attachments',
    ];

    const results = [];

    for (const tableName of restoreOrder) {
      const data = backupData.data[tableName];
      if (data && data.length > 0) {
        // 使用 upsert 以避免重复键错误
        const { error } = await supabase
          .from(tableName as any)
          .upsert(data, { onConflict: 'id' });

        if (error) {
          results.push({
            table: tableName,
            status: 'error',
            error: getErrorMessage(error),
          });
        } else {
          results.push({
            table: tableName,
            status: 'success',
            count: data.length,
          });
        }
      }
    }

    // 检查是否有错误
    const errors = results.filter((r: any) => r.status === 'error');
    if (errors.length > 0) {
      return NextResponse.json(
        {
          message: '部分数据恢复失败',
          results,
        },
        { status: 207 } // 207 Multi-Status
      );
    }

    return NextResponse.json({
      message: '数据恢复成功',
      results,
    });
  } catch (error) {
    console.error('Restore error:', error);
    return NextResponse.json(
      { error: '恢复失败', details: error },
      { status: 500 }
    );
  }
}