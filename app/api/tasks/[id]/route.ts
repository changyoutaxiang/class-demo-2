import { NextRequest, NextResponse } from "next/server";
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from "@/lib/supabase/server";
import { insertEmbeddingJob, buildEntityContent, getPriorityByOperation } from '@/lib/services/embedding-queue';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // 验证ID是否有效
    if (!id || id === 'undefined' || id === 'null') {
      return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("tasks")
      .select(`
        *,
        project:projects(id, name, project_group_id),
        subtasks(
          *,
          dependencies:subtask_dependencies!subtask_id(
            *,
            depends_on:subtasks!dependency_id(id, title, status)
          )
        ),
        tags(*),
        attachments(*),
        time_entries(
          *,
          user:profiles(*)
        )
      `)
      .eq("id", id)
      .single();

    if (error) {
      return NextResponse.json(
        { error: getErrorMessage(error) },
        { status: 404 }
      );
    }

    const subtaskStats = {
      total: data.subtasks?.length || 0,
      completed: data.subtasks?.filter((s: any) => s.status === "已完成").length || 0,
      inProgress: data.subtasks?.filter((s: any) => s.status === "进行中").length || 0,
      blocked: data.subtasks?.filter((s: any) => s.status === "阻塞中").length || 0,
    };

    const totalTimeMinutes = data.time_entries?.reduce((sum: number, entry: any) => sum + (entry.duration_minutes || 0), 0
    ) || 0;

    const enrichedTask = {
      ...data,
      progress: subtaskStats.total
        ? Math.round((subtaskStats.completed / subtaskStats.total) * 100)
        : 0,
      subtaskStats,
      timeTracking: {
        totalHours: Math.round(totalTimeMinutes / 60 * 10) / 10,
        totalDays: Math.round(totalTimeMinutes / 480 * 10) / 10,
        entries: data.time_entries?.length || 0,
        lastTracked: data.time_entries?.[0]?.created_at || null
      },
      dependencies: {
        hasBlockedDependencies: data.subtasks?.some((s: any) =>
          s.dependencies?.some((d: any) => d.depends_on?.status !== "已完成")
        ) || false,
        totalDependencies: data.subtasks?.reduce((sum: number, s: any) => sum + (s.dependencies?.length || 0), 0
        ) || 0
      }
    };

    return NextResponse.json(enrichedTask);
  } catch (error) {
    console.error("Error fetching task:", error);
    return NextResponse.json(
      { error: "获取任务详情失败" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // 验证ID是否有效
    if (!id || id === 'undefined' || id === 'null') {
      return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
    }

    const supabase = await createClient();
    const body = await req.json();
    const updateData = { ...body };
    delete updateData.id;
    delete updateData.created_at;
    delete updateData.project;
    delete updateData.subtasks;
    delete updateData.tags;
    delete updateData.attachments;
    delete updateData.time_entries;

    // 将 UUID 字段的空字符串转换为 null，避免数据库错误
    // 注意：user_id 不在此列表中，因为它在创建时设置，不应在更新时修改
    const uuidFields = ['assigned_to', 'created_by', 'project_id'];
    uuidFields.forEach(field => {
      if (updateData[field] === '') {
        updateData[field] = null;
      }
    });

    updateData.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from("tasks")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: getErrorMessage(error) },
        { status: 500 }
      );
    }

    if (body.tags && Array.isArray(body.tags)) {
      await supabase
        .from("task_tags")
        .delete()
        .eq("task_id", id);

      if (body.tags.length > 0) {
        const taskTags = body.tags.map((tagId: string) => ({
          task_id: id,
          tag_id: tagId
        }));

        await supabase
          .from("task_tags")
          .insert(taskTags);
      }
    }

    if (data.project_id) {
      await updateProjectProgress(data.project_id);
    }

    // 获取当前用户
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      console.error('[Tasks API] 用户未认证,跳过向量生成');
    } else {
      // 异步入队向量生成任务 (不阻塞响应)
      insertEmbeddingJob({
        entityType: 'task',
        entityId: id,
        content: buildEntityContent('task', data),
        priority: getPriorityByOperation('update'),
        userId: user.id,
      }).catch(err => {
        console.error('[Tasks API] 入队失败:', err);
        // 不影响主业务流程,仅记录错误
      });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Error updating task:", error);
    return NextResponse.json(
      { error: "更新任务失败" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // 验证ID是否有效
    if (!id || id === 'undefined' || id === 'null') {
      return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: task } = await supabase
      .from("tasks")
      .select("project_id")
      .eq("id", id)
      .single();

    await supabase
      .from("subtasks")
      .delete()
      .eq("task_id", id);

    await supabase
      .from("task_tags")
      .delete()
      .eq("task_id", id);

    await supabase
      .from("time_entries")
      .delete()
      .eq("task_id", id);

    const { error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { error: getErrorMessage(error) },
        { status: 500 }
      );
    }

    if (task?.project_id) {
      await updateProjectProgress(task.project_id);
    }

    return NextResponse.json({ message: "任务删除成功" });
  } catch (error) {
    console.error("Error deleting task:", error);
    return NextResponse.json(
      { error: "删除任务失败" },
      { status: 500 }
    );
  }
}

async function updateProjectProgress(projectId: string) {
  const supabase = await createClient();
  const { data: project } = await supabase
    .from("projects")
    .select("tasks(*)")
    .eq("id", projectId)
    .single();

  if (project) {
    const tasks = project.tasks || [];
    const completedTasks = tasks.filter((t: any) => t.status === "已完成").length;
    const progress = tasks.length > 0
      ? Math.round((completedTasks / tasks.length) * 100)
      : 0;

    await supabase
      .from("projects")
      .update({ progress, updated_at: new Date().toISOString() })
      .eq("id", projectId);
  }
}