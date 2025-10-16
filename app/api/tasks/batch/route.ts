import { NextRequest, NextResponse } from "next/server";
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { supabase } from "@/lib/supabase/client";

export async function POST(req: NextRequest) {
  try {
    const { action, taskIds, data } = await req.json();

    if (!action || !taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
      return NextResponse.json(
        { error: "操作类型和任务ID列表是必需的" },
        { status: 400 }
      );
    }

    switch (action) {
      case "update_status":
        return await batchUpdateStatus(taskIds, data.status);

      case "update_priority":
        return await batchUpdatePriority(taskIds, data.priority);

      case "update_assignee":
        return await batchUpdateAssignee(taskIds, data.assignee);

      case "move_to_project":
        return await batchMoveToProject(taskIds, data.projectId);

      case "delete":
        return await batchDelete(taskIds);

      case "add_tags":
        return await batchAddTags(taskIds, data.tags);

      case "remove_tags":
        return await batchRemoveTags(taskIds, data.tags);

      default:
        return NextResponse.json(
          { error: "不支持的批量操作" },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error("Error in batch operation:", error);
    return NextResponse.json(
      { error: "批量操作失败" },
      { status: 500 }
    );
  }
}

async function batchUpdateStatus(taskIds: string[], status: string) {
  const { data, error } = await (supabase
    .from("tasks") as any)
    .update({
      status,
      updated_at: new Date().toISOString()
    })
    .in("id", taskIds)
    .select();

  if (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 }
    );
  }

  const projectIds = [...new Set(data.map((t: any) => t.project_id))] as string[];
  for (const projectId of projectIds) {
    await updateProjectProgress(projectId);
  }

  return NextResponse.json({
    message: `成功更新${data.length}个任务的状态`,
    updatedTasks: data.length,
    taskIds: data.map((t: any) => t.id)
  });
}

async function batchUpdatePriority(taskIds: string[], priority: string) {
  const { data, error } = await (supabase
    .from("tasks") as any)
    .update({
      priority,
      updated_at: new Date().toISOString()
    })
    .in("id", taskIds)
    .select();

  if (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 }
    );
  }

  return NextResponse.json({
    message: `成功更新${data.length}个任务的优先级`,
    updatedTasks: data.length,
    taskIds: data.map((t: any) => t.id)
  });
}

async function batchUpdateAssignee(taskIds: string[], assignee: string) {
  const { data, error } = await (supabase
    .from("tasks") as any)
    .update({
      assigned_to: assignee,
      updated_at: new Date().toISOString()
    })
    .in("id", taskIds)
    .select();

  if (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 }
    );
  }

  return NextResponse.json({
    message: `成功更新${data.length}个任务的负责人`,
    updatedTasks: data.length,
    taskIds: data.map((t: any) => t.id)
  });
}

async function batchMoveToProject(taskIds: string[], projectId: string) {
  const { data: tasks, error: fetchError } = await supabase
    .from("tasks")
    .select("project_id")
    .in("id", taskIds);

  if (fetchError) {
    return NextResponse.json(
      { error: fetchError.message },
      { status: 500 }
    );
  }

  const oldProjectIds = [...new Set(tasks.map((t: any) => t.project_id))];

  const { data, error } = await (supabase
    .from("tasks") as any)
    .update({
      project_id: projectId,
      updated_at: new Date().toISOString()
    })
    .in("id", taskIds)
    .select();

  if (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 }
    );
  }

  for (const oldProjectId of oldProjectIds) {
    await updateProjectProgress(oldProjectId);
  }
  await updateProjectProgress(projectId);

  return NextResponse.json({
    message: `成功将${data.length}个任务移动到新项目`,
    updatedTasks: data.length,
    taskIds: data.map((t: any) => t.id)
  });
}

async function batchDelete(taskIds: string[]) {
  const { data: tasks, error: fetchError } = await supabase
    .from("tasks")
    .select("project_id")
    .in("id", taskIds);

  if (fetchError) {
    return NextResponse.json(
      { error: fetchError.message },
      { status: 500 }
    );
  }

  await supabase
    .from("subtasks")
    .delete()
    .in("task_id", taskIds);

  await supabase
    .from("task_tags")
    .delete()
    .in("task_id", taskIds);

  await supabase
    .from("time_entries")
    .delete()
    .in("task_id", taskIds);

  const { error } = await supabase
    .from("tasks")
    .delete()
    .in("id", taskIds);

  if (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 }
    );
  }

  const projectIds = [...new Set(tasks.map((t: any) => t.project_id))];
  for (const projectId of projectIds) {
    await updateProjectProgress(projectId);
  }

  return NextResponse.json({
    message: `成功删除${taskIds.length}个任务`,
    deletedTasks: taskIds.length
  });
}

async function batchAddTags(taskIds: string[], tags: string[]) {
  const taskTags = [];
  for (const taskId of taskIds) {
    for (const tagId of tags) {
      taskTags.push({ task_id: taskId, tag_id: tagId });
    }
  }

  const { error } = await (supabase
    .from("task_tags") as any)
    .upsert(taskTags, { onConflict: "task_id,tag_id" });

  if (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 }
    );
  }

  return NextResponse.json({
    message: `成功为${taskIds.length}个任务添加标签`,
    updatedTasks: taskIds.length
  });
}

async function batchRemoveTags(taskIds: string[], tags: string[]) {
  const { error } = await supabase
    .from("task_tags")
    .delete()
    .in("task_id", taskIds)
    .in("tag_id", tags);

  if (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 }
    );
  }

  return NextResponse.json({
    message: `成功从${taskIds.length}个任务移除标签`,
    updatedTasks: taskIds.length
  });
}

async function updateProjectProgress(projectId: string) {
  const { data: project } = await supabase
    .from("projects")
    .select("tasks(*)")
    .eq("id", projectId)
    .single();

  if (project) {
    const tasks = (project as any).tasks || [];
    const completedTasks = tasks.filter((t: any) => t.status === "已完成").length;
    const progress = tasks.length > 0
      ? Math.round((completedTasks / tasks.length) * 100)
      : 0;

    await (supabase
      .from("projects") as any)
      .update({ progress, updated_at: new Date().toISOString() })
      .eq("id", projectId);
  }
}