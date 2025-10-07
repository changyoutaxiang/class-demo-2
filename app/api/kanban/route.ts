import { NextRequest, NextResponse } from "next/server";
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

    // ✅ 简化查询，移除有问题的嵌套关系
    const { data: tasks, error: tasksError } = await supabase
      .from("tasks")
      .select(`
        *,
        subtasks(*),
        tags(*),
        attachments(id, filename, file_size),
        time_entries(duration_minutes)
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

    const columns = STATUS_COLUMNS.map(column => {
      const columnTasks = tasks?.filter(task => task.status === column.status) || [];

      // ✅ 移除类型标注，让 TypeScript 自动推断
      const items = columnTasks.map(task => {
        const totalTimeMinutes = task.time_entries?.reduce(
          (sum, entry) => sum + (entry.duration_minutes ?? 0), 0
        ) ?? 0;

        const completedSubtasks = task.subtasks?.filter(
          s => s.status === "已完成"
        ).length ?? 0;
        const totalSubtasks = task.subtasks?.length ?? 0;

        return {
          id: task.id,
          title: task.name,
          description: task.description,
          priority: task.priority,
          status: task.status,
          assignedTo: task.owner,
          dueDate: task.due_date,
          tags: task.tags || [],
          progress: totalSubtasks > 0
            ? Math.round((completedSubtasks / totalSubtasks) * 100)
            : 0,
          subtasks: includeSubtasks ? task.subtasks : undefined,
          metrics: {
            subtaskCount: totalSubtasks,
            completedSubtasks,
            attachmentCount: task.attachments?.length || 0,
            totalTimeHours: Math.round(totalTimeMinutes / 60 * 10) / 10,
            hasBlockedSubtasks: task.subtasks?.some(s => s.status === "阻塞中") || false,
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
          urgentTasks: items.filter(i => i.priority === "紧急").length,
          overdueTasks: items.filter(i =>
            i.dueDate && new Date(i.dueDate) < new Date()
          ).length,
          totalTimeHours: items.reduce((sum, i) => sum + i.metrics.totalTimeHours, 0),
          blockedTasks: items.filter(i => i.metrics.hasBlockedSubtasks).length
        }
      };
    });

    const { data: project } = await supabase
      .from("projects")
      .select("id, name, description, status, progress")
      .eq("id", projectId)
      .single();

    const overview = {
      totalTasks: tasks?.length || 0,
      byStatus: columns.reduce((acc, col) => {
        acc[col.status] = col.count;
        return acc;
      }, {} as Record<string, number>),
      byPriority: {
        urgent: tasks?.filter(t => t.priority === "紧急").length || 0,
        high: tasks?.filter(t => t.priority === "高").length || 0,
        medium: tasks?.filter(t => t.priority === "中").length || 0,
        low: tasks?.filter(t => t.priority === "低").length || 0,
      },
      completionRate: tasks?.length
        ? Math.round((tasks.filter(t => t.status === "已完成").length / tasks.length) * 100)
        : 0,
      blockedCount: tasks?.filter(t => t.status === "阻塞中").length || 0,
      overdueCount: tasks?.filter(t =>
        t.due_date && new Date(t.due_date) < new Date() && t.status !== "已完成"
      ).length || 0
    };

    return NextResponse.json({
      project,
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

    // ✅ 查询目标列的任务，使用 position 字段
    const { data: targetTasks } = await supabase
      .from("tasks")
      .select("id, position")
      .eq("project_id", task.project_id!)
      .eq("status", targetStatus)
      .order("position", { ascending: true });

    // ✅ 计算新的 position 值
    let newPosition: number;
    if (targetIndex === 0) {
      newPosition = (targetTasks?.[0]?.position ?? 0) - 1000;
    } else if (targetIndex >= (targetTasks?.length ?? 0)) {
      const lastIndex = targetTasks?.length ? targetTasks.length - 1 : 0;
      newPosition = (targetTasks?.[lastIndex]?.position ?? 0) + 1000;
    } else {
      const prevPosition = targetTasks?.[targetIndex - 1]?.position ?? 0;
      const nextPosition = targetTasks?.[targetIndex]?.position ?? prevPosition + 2000;
      newPosition = Math.floor((prevPosition + nextPosition) / 2);
    }

    const { data: updatedTask, error: updateError } = await supabase
      .from("tasks")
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

    await updateProjectProgress(task.project_id!);

    if (shouldReindexColumn(targetTasks?.length || 0)) {
      await reindexColumn(task.project_id!, targetStatus);
    }

    return NextResponse.json({
      task: updatedTask,
      message: "任务状态更新成功",
      previousStatus: sourceStatus || task.status,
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

  const updates = tasks.map((task, index) => ({
    id: task.id,
    position: (index + 1) * 1000  // ✅ 使用 position 字段
  }));

  // ✅ 批量更新，使用正确的字段名
  for (const update of updates) {
    await supabase
      .from("tasks")
      .update({ position: update.position })
      .eq("id", update.id);
  }
}

async function updateProjectProgress(projectId: string) {
  const { data: project } = await supabase
    .from("projects")
    .select("tasks(*)")
    .eq("id", projectId)
    .single();

  if (project) {
    // ✅ 使用类型断言，因为 Supabase 嵌套查询返回类型不够精确
    const tasks = (project as any).tasks as Tables<'tasks'>[] || [];
    const completedTasks = tasks.filter(t => t.status === "已完成").length;
    const progress = tasks.length > 0
      ? Math.round((completedTasks / tasks.length) * 100)
      : 0;

    await supabase
      .from("projects")
      .update({ progress_percentage: progress, updated_at: new Date().toISOString() })
      .eq("id", projectId);
  }
}