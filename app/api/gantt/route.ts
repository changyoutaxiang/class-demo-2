import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase/client";
import { addDays, format } from "date-fns";

interface GanttTask {
  id: string;
  name: string;
  type: "task" | "milestone" | "project";
  start: string;
  end: string;
  progress: number;
  dependencies?: string[];
  project?: string;
  hideChildren?: boolean;
  displayOrder?: number;
  styles?: {
    backgroundColor?: string;
    backgroundSelectedColor?: string;
    progressColor?: string;
    progressSelectedColor?: string;
  };
  assignee?: string;
  priority?: string;
  status?: string;
}

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const projectId = searchParams.get("projectId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const includeSubtasks = searchParams.get("includeSubtasks") !== "false";
    const viewMode = searchParams.get("viewMode") || "Day";

    if (!projectId) {
      return NextResponse.json(
        { error: "项目ID是必需的" },
        { status: 400 }
      );
    }

    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select(`
        *,
        tasks(
          *,
          subtasks(
            *,
            dependencies:subtask_dependencies!subtask_id(
              dependency_id
            )
          )
        )
      `)
      .eq("id", projectId)
      .single();

    if (projectError) {
      return NextResponse.json(
        { error: projectError.message },
        { status: 404 }
      );
    }

    const ganttTasks: GanttTask[] = [];
    let displayOrder = 0;

    const projectStart = project.start_date || new Date().toISOString();
    const projectEnd = project.end_date || addDays(new Date(), 30).toISOString();

    ganttTasks.push({
      id: `project_${project.id}`,
      name: project.name,
      type: "project",
      start: projectStart,
      end: projectEnd,
      progress: project.progress || 0,
      hideChildren: false,
      displayOrder: displayOrder++,
      styles: {
        backgroundColor: "#3b82f6",
        backgroundSelectedColor: "#2563eb",
        progressColor: "#10b981",
        progressSelectedColor: "#059669"
      }
    });

    const tasks = project.tasks || [];
    tasks.sort((a: any, b: any) => {
      if (a.priority === "紧急" && b.priority !== "紧急") return -1;
      if (a.priority !== "紧急" && b.priority === "紧急") return 1;
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });

    for (const task of tasks) {
      const taskStart = task.start_date || projectStart;
      const taskEnd = task.due_date || task.end_date || addDays(new Date(taskStart), 7).toISOString();

      const completedSubtasks = task.subtasks?.filter((s: any) => s.status === "已完成").length || 0;
      const totalSubtasks = task.subtasks?.length || 0;
      const taskProgress = totalSubtasks > 0
        ? Math.round((completedSubtasks / totalSubtasks) * 100)
        : task.progress || 0;

      let backgroundColor = "#64748b";
      if (task.priority === "紧急") backgroundColor = "#ef4444";
      else if (task.priority === "高") backgroundColor = "#f59e0b";
      else if (task.priority === "中") backgroundColor = "#3b82f6";
      else if (task.priority === "低") backgroundColor = "#10b981";

      ganttTasks.push({
        id: task.id,
        name: task.title,
        type: task.is_milestone ? "milestone" : "task",
        start: taskStart,
        end: taskEnd,
        progress: taskProgress,
        project: `project_${project.id}`,
        displayOrder: displayOrder++,
        styles: {
          backgroundColor,
          backgroundSelectedColor: adjustColor(backgroundColor, -20),
          progressColor: "#10b981",
          progressSelectedColor: "#059669"
        },
        assignee: task.assigned_to,
        priority: task.priority,
        status: task.status
      });

      if (includeSubtasks && task.subtasks && task.subtasks.length > 0) {
        const subtasks = task.subtasks;
        subtasks.sort((a: any, b: any) => {
          const aOrder = a.order_index || Number.MAX_SAFE_INTEGER;
          const bOrder = b.order_index || Number.MAX_SAFE_INTEGER;
          return aOrder - bOrder;
        });

        for (const subtask of subtasks) {
          const subtaskStart = subtask.start_date || taskStart;
          const subtaskEnd = subtask.due_date || subtask.end_date || addDays(new Date(subtaskStart), 3).toISOString();

          const dependencies = subtask.dependencies?.map((d: any) => d.dependency_id) || [];

          let subtaskColor = "#94a3b8";
          if (subtask.status === "已完成") subtaskColor = "#10b981";
          else if (subtask.status === "进行中") subtaskColor = "#3b82f6";
          else if (subtask.status === "阻塞中") subtaskColor = "#ef4444";

          ganttTasks.push({
            id: subtask.id,
            name: `  └─ ${subtask.title}`,
            type: "task",
            start: subtaskStart,
            end: subtaskEnd,
            progress: subtask.status === "已完成" ? 100 : subtask.progress || 0,
            dependencies,
            project: task.id,
            displayOrder: displayOrder++,
            styles: {
              backgroundColor: subtaskColor,
              backgroundSelectedColor: adjustColor(subtaskColor, -20),
              progressColor: "#10b981",
              progressSelectedColor: "#059669"
            },
            status: subtask.status
          });
        }
      }
    }

    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      ganttTasks.forEach(task => {
        const taskStart = new Date(task.start);
        const taskEnd = new Date(task.end);
        if (taskStart < start) task.start = start.toISOString();
        if (taskEnd > end) task.end = end.toISOString();
      });
    }

    const criticalPath = calculateCriticalPath(ganttTasks);

    const milestones = ganttTasks.filter(t => t.type === "milestone");
    const blockedTasks = ganttTasks.filter(t => t.status === "阻塞中");
    const overdueTasks = ganttTasks.filter(t => {
      if (t.status === "已完成") return false;
      const end = new Date(t.end);
      return end < new Date();
    });

    const response = {
      tasks: ganttTasks,
      project: {
        id: project.id,
        name: project.name,
        description: project.description,
        startDate: projectStart,
        endDate: projectEnd,
        progress: project.progress || 0
      },
      metadata: {
        totalTasks: ganttTasks.length - 1,
        milestones: milestones.length,
        criticalPathTasks: criticalPath.length,
        blockedTasks: blockedTasks.length,
        overdueTasks: overdueTasks.length,
        viewMode,
        dateRange: {
          start: ganttTasks.reduce((min, task) =>
            new Date(task.start) < new Date(min) ? task.start : min, ganttTasks[0]?.start
          ),
          end: ganttTasks.reduce((max, task) =>
            new Date(task.end) > new Date(max) ? task.end : max, ganttTasks[0]?.end
          )
        }
      },
      criticalPath,
      lastUpdated: new Date().toISOString()
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error fetching gantt data:", error);
    return NextResponse.json(
      { error: "获取甘特图数据失败" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { taskId, updates } = await req.json();

    if (!taskId || !updates) {
      return NextResponse.json(
        { error: "任务ID和更新数据是必需的" },
        { status: 400 }
      );
    }

    let table = "tasks";
    let actualId = taskId;

    if (taskId.startsWith("project_")) {
      table = "projects";
      actualId = taskId.replace("project_", "");
    }

    const { data: existing } = await supabase
      .from(table)
      .select("*")
      .eq("id", actualId)
      .single();

    if (!existing) {
      table = "subtasks";
      actualId = taskId;
    }

    const updateData: any = {};
    if (updates.start) {
      updateData.start_date = updates.start;
    }
    if (updates.end) {
      if (table === "tasks" || table === "subtasks") {
        updateData.due_date = updates.end;
      } else {
        updateData.end_date = updates.end;
      }
    }
    if (updates.progress !== undefined) {
      updateData.progress = updates.progress;
    }
    if (updates.name) {
      updateData[table === "projects" ? "name" : "title"] = updates.name;
    }

    updateData.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from(table)
      .update(updateData)
      .eq("id", actualId)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    if (table === "tasks" && existing?.project_id) {
      await updateProjectProgress(existing.project_id);
    } else if (table === "subtasks" && existing?.task_id) {
      const { data: task } = await supabase
        .from("tasks")
        .select("project_id")
        .eq("id", existing.task_id)
        .single();

      if (task?.project_id) {
        await updateProjectProgress(task.project_id);
      }
    }

    return NextResponse.json({
      message: "更新成功",
      data,
      table,
      id: actualId
    });
  } catch (error) {
    console.error("Error updating gantt task:", error);
    return NextResponse.json(
      { error: "更新任务失败" },
      { status: 500 }
    );
  }
}

function adjustColor(color: string, percent: number): string {
  const num = parseInt(color.replace("#", ""), 16);
  const amt = Math.round(2.55 * percent);
  const R = (num >> 16) + amt;
  const G = (num >> 8 & 0x00FF) + amt;
  const B = (num & 0x0000FF) + amt;
  return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
    (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
    (B < 255 ? B < 1 ? 0 : B : 255))
    .toString(16).slice(1);
}

function calculateCriticalPath(tasks: GanttTask[]): string[] {
  const taskMap = new Map(tasks.map(t => [t.id, t]));
  const criticalPath: string[] = [];

  for (const task of tasks) {
    if (!task.dependencies || task.dependencies.length === 0) continue;

    let maxEndDate = new Date(0);
    let criticalDependency: string | null = null;

    for (const depId of task.dependencies) {
      const depTask = taskMap.get(depId);
      if (depTask) {
        const depEnd = new Date(depTask.end);
        if (depEnd > maxEndDate) {
          maxEndDate = depEnd;
          criticalDependency = depId;
        }
      }
    }

    if (criticalDependency && new Date(task.start) <= maxEndDate) {
      if (!criticalPath.includes(criticalDependency)) {
        criticalPath.push(criticalDependency);
      }
      if (!criticalPath.includes(task.id)) {
        criticalPath.push(task.id);
      }
    }
  }

  return criticalPath;
}

async function updateProjectProgress(projectId: string) {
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