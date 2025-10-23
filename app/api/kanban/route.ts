import { NextRequest, NextResponse } from "next/server";
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { supabase } from "@/lib/supabase/client";
import { Tables } from "@/lib/supabase/database.types";

// ✅ 定义任务查询返回的类型（简化，移除有问题的嵌套依赖）
// eslint-disable-next-line @typescript-eslint/no-unused-vars
type TaskWithRelations = Tables<'tasks'> & {
  subtasks?: Tables<'subtasks'>[]
  tags?: Tables<'tags'>[]
  attachments?: Array<{ id: string; filename: string; file_size: number | null }>
  time_entries?: Array<{ duration_minutes: number | null }>
}

const STATUS_COLUMNS = [
  { id: "planning", title: "规划中", status: "规划中" },
  { id: "todo", title: "待办", status: "待办" },
  { id: "in_progress", title: "进行中", status: "进行中" },
  { id: "completed", title: "已完成", status: "已完成" },
  { id: "blocked", title: "阻塞中", status: "阻塞中" },
  { id: "on_hold", title: "搁置中", status: "搁置中" },
];

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const projectId = searchParams.get("projectId");
    const includeSubtasks = searchParams.get("includeSubtasks") === "true";

    if (!projectId) {
      return NextResponse.json(
        { error: "项目ID是必需的" },
        { status: 400 }
      );
    }

    // ✅ 优化查询：正确关联 tags，并同时获取项目信息
    const { data: tasks, error: tasksError } = await supabase
      .from("tasks")
      .select(`
        *,
        subtasks(*),
        task_tags(
          tag:tags(id, name, color)
        ),
        attachments(id, filename, file_size),
        time_entries(duration_minutes),
        project:projects!inner(id, name, description, status, progress_percentage)
      `)
      .eq("project_id", projectId)
      .order("position", { ascending: true })  // ✅ 使用数据库实际字段 position
      .order("created_at", { ascending: true });

    if (tasksError) {
      return NextResponse.json(
        { error: tasksError.message },
        { status: 500 }
      );
    }

    // ✅ 从第一个任务中提取项目信息（避免单独查询）
    const project = tasks && tasks.length > 0
      ? Array.isArray((tasks[0] as any).project)
        ? (tasks[0] as any).project[0]
        : (tasks[0] as any).project
      : null;

    const columns = STATUS_COLUMNS.map(column => {
      const columnTasks = tasks?.filter((task: any) => task.status === column.status) || [];

      // ✅ 优化：提取 tags 数据结构
      const items = columnTasks.map((task: any) => {
        const totalTimeMinutes = task.time_entries?.reduce(
          (sum: number, entry: any) => sum + (entry.duration_minutes ?? 0), 0
        ) ?? 0;

        const completedSubtasks = task.subtasks?.filter(
          (s: any) => s.status === "已完成"
        ).length ?? 0;
        const totalSubtasks = task.subtasks?.length ?? 0;

        // ✅ 从 task_tags 中提取 tags（正确的关联结构）
        const tags = (task.task_tags || []).map((tt: any) => tt.tag).filter(Boolean);

        return {
          id: task.id,
          title: task.name,
          description: task.description,
          priority: task.priority,
          status: task.status,
          assignedTo: task.owner,
          dueDate: task.due_date,
          tags: tags,  // ✅ 使用正确提取的 tags
          progress: totalSubtasks > 0
            ? Math.round((completedSubtasks / totalSubtasks) * 100)
            : 0,
          subtasks: includeSubtasks ? task.subtasks : undefined,
          metrics: {
            subtaskCount: totalSubtasks,
            completedSubtasks,
            attachmentCount: task.attachments?.length || 0,
            totalTimeHours: Math.round(totalTimeMinutes / 60 * 10) / 10,
            hasBlockedSubtasks: task.subtasks?.some((s: any) => s.status === "阻塞中") || false,
            // ✅ 移除依赖检查（需要单独查询 subtask_dependencies 表）
            hasUnresolvedDependencies: false
          },
          orderIndex: task.position ?? 0,  // ✅ 使用 position 字段
          createdAt: task.created_at,
          updatedAt: task.updated_at
        };
      });

      return {
        id: column.id,
        title: column.title,
        status: column.status,
        items: items.sort((a, b) => {
          if (a.orderIndex !== b.orderIndex) {
            return (a.orderIndex || 0) - (b.orderIndex || 0);
          }
          return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
        }),
        count: items.length,
        metrics: {
          totalTasks: items.length,
          urgentTasks: items.filter((i: any) => i.priority === "紧急").length,
          overdueTasks: items.filter((i: any) =>
            i.dueDate && new Date(i.dueDate) < new Date()
          ).length,
          totalTimeHours: items.reduce((sum: number, i: any) => sum + i.metrics.totalTimeHours, 0),
          blockedTasks: items.filter((i: any) => i.metrics.hasBlockedSubtasks).length
        }
      };
    });

    // ✅ 项目信息已从任务查询中获取，无需单独查询
    // 如果没有任务，则需要单独查询项目信息
    let projectInfo = project;
    if (!projectInfo) {
      const { data: fallbackProject } = await supabase
        .from("projects")
        .select("id, name, description, status, progress_percentage")
        .eq("id", projectId)
        .single();
      projectInfo = fallbackProject;
    }

    const overview = {
      totalTasks: tasks?.length || 0,
      byStatus: columns.reduce((acc, col) => {
        acc[col.status] = col.count;
        return acc;
      }, {} as Record<string, number>),
      byPriority: {
        urgent: tasks?.filter((t: any) => t.priority === "紧急").length || 0,
        high: tasks?.filter((t: any) => t.priority === "高").length || 0,
        medium: tasks?.filter((t: any) => t.priority === "中").length || 0,
        low: tasks?.filter((t: any) => t.priority === "低").length || 0,
      },
      completionRate: tasks?.length
        ? Math.round((tasks.filter((t: any) => t.status === "已完成").length / tasks.length) * 100)
        : 0,
      blockedCount: tasks?.filter((t: any) => t.status === "阻塞中").length || 0,
      overdueCount: tasks?.filter((t: any) =>
        t.due_date && new Date(t.due_date) < new Date() && t.status !== "已完成"
      ).length || 0
    };

    return NextResponse.json({
      project: projectInfo,
      columns,
      overview,
      lastUpdated: new Date().toISOString()
    });
  } catch (error) {
    console.error("Error fetching kanban data:", error);
    return NextResponse.json(
      { error: "获取看板数据失败" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { taskId, targetStatus, targetIndex, sourceStatus } = await req.json();

    if (!taskId || !targetStatus) {
      return NextResponse.json(
        { error: "任务ID和目标状态是必需的" },
        { status: 400 }
      );
    }

    const { data: task, error: taskError } = await supabase
      .from("tasks")
      .select("project_id, status")
      .eq("id", taskId)
      .single();

    if (taskError) {
      return NextResponse.json(
        { error: taskError.message },
        { status: 404 }
      );
    }

    const taskData = task as any;

    // ✅ 查询目标列的任务，使用 position 字段
    const { data: targetTasks } = await supabase
      .from("tasks")
      .select("id, position")
      .eq("project_id", taskData.project_id!)
      .eq("status", targetStatus)
      .order("position", { ascending: true });

    const targetTasksData = targetTasks as any[] | null;

    // ✅ 计算新的 position 值
    let newPosition: number;
    if (targetIndex === 0) {
      newPosition = (targetTasksData?.[0]?.position ?? 0) - 1000;
    } else if (targetIndex >= (targetTasksData?.length ?? 0)) {
      const lastIndex = targetTasksData?.length ? targetTasksData.length - 1 : 0;
      newPosition = (targetTasksData?.[lastIndex]?.position ?? 0) + 1000;
    } else {
      const prevPosition = targetTasksData?.[targetIndex - 1]?.position ?? 0;
      const nextPosition = targetTasksData?.[targetIndex]?.position ?? prevPosition + 2000;
      newPosition = Math.floor((prevPosition + nextPosition) / 2);
    }

    const { data: updatedTask, error: updateError } = await (supabase
      .from("tasks") as any)
      .update({
        status: targetStatus,
        position: newPosition,  // ✅ 使用 position 字段
        updated_at: new Date().toISOString()
      })
      .eq("id", taskId)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message },
        { status: 500 }
      );
    }

    await updateProjectProgress(taskData.project_id!);

    if (shouldReindexColumn(targetTasksData?.length || 0)) {
      await reindexColumn(taskData.project_id!, targetStatus);
    }

    return NextResponse.json({
      task: updatedTask,
      message: "任务状态更新成功",
      previousStatus: sourceStatus || taskData.status,
      newStatus: targetStatus
    });
  } catch (error) {
    console.error("Error updating task status:", error);
    return NextResponse.json(
      { error: "更新任务状态失败" },
      { status: 500 }
    );
  }
}

function shouldReindexColumn(taskCount: number): boolean {
  return taskCount > 50;
}

async function reindexColumn(projectId: string, status: string) {
  const { data: tasks } = await supabase
    .from("tasks")
    .select("id")
    .eq("project_id", projectId)
    .eq("status", status)
    .order("position", { ascending: true });  // ✅ 使用 position 字段

  if (!tasks || tasks.length === 0) return;

  const updates = tasks.map((task: any, index: number) => ({
    id: task.id,
    position: (index + 1) * 1000  // ✅ 使用 position 字段
  }));

  // ✅ 批量更新，使用正确的字段名
  for (const update of updates) {
    await (supabase
      .from("tasks") as any)
      .update({ position: update.position })
      .eq("id", update.id);
  }
}

// ✅ 优化：使用数据库触发器维护的统计字段，无需查询所有任务
async function updateProjectProgress(projectId: string) {
  // 注意：项目进度应该由数据库触发器自动更新
  // 这里保留手动更新作为备用，但不再查询所有任务

  const { data: project } = await supabase
    .from("projects")
    .select("task_count, completed_task_count, progress_auto")
    .eq("id", projectId)
    .single();

  if (project) {
    const { task_count, completed_task_count, progress_auto } = project;

    // 使用数据库维护的统计字段计算进度
    const progress = task_count && task_count > 0
      ? Math.round((completed_task_count || 0) / task_count * 100)
      : 0;

    // 只有在进度发生变化时才更新
    if (progress !== progress_auto) {
      await (supabase
        .from("projects") as any)
        .update({
          progress_percentage: progress,
          progress_auto: progress,
          updated_at: new Date().toISOString()
        })
        .eq("id", projectId);
    }
  }
}