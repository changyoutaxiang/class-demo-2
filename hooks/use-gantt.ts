import { useState, useEffect } from "react";
import { Task as GanttTask } from "gantt-task-react";
import { supabase } from "@/lib/supabase/client";
import { format, parseISO, startOfDay, endOfDay, addDays } from "date-fns";

interface TaskData {
  id: string;
  name: string;
  start_date: string | null;
  due_date: string | null;
  status: string | null;
  priority: string | null;
  estimated_hours: number | null;
  actual_hours: number | null;
  project_id: string | null;
  position: number | null;
  subtasks?: SubtaskData[];
}

interface SubtaskData {
  id: string;
  name: string;
  start_date: string | null;
  due_date: string | null;
  status: string | null;
  priority: string | null;
  estimated_hours: number | null;
  actual_hours: number | null;
  task_id: string | null;
  position: number | null;
  dependencies?: Array<{
    predecessor_id: string | null;
    dependency_type: string | null;
  }>;
}

function calculateProgress(status: string): number {
  switch (status) {
    case "done":
    case "completed":
      return 100;
    case "in_progress":
      return 50;
    case "todo":
    case "planning":
      return 0;
    case "blocked":
      return 25;
    default:
      return 0;
  }
}

function getTaskType(priority: string): "task" | "milestone" | "project" {
  // 高优先级的任务可以显示为项目类型（加粗显示）
  if (priority === "urgent") {
    return "project";
  }
  return "task";
}

function convertToGanttTask(
  task: TaskData | SubtaskData,
  isSubtask = false
): GanttTask | null {
  // 如果没有日期，使用默认日期
  const startDate = task.start_date
    ? startOfDay(parseISO(task.start_date))
    : startOfDay(new Date());

  const endDate = task.due_date
    ? endOfDay(parseISO(task.due_date))
    : endOfDay(addDays(startDate, 7));

  // 确保结束日期不早于开始日期
  if (endDate < startDate) {
    endDate.setTime(startDate.getTime() + 24 * 60 * 60 * 1000);
  }

  const ganttTask: GanttTask = {
    id: task.id,
    name: task.name,
    start: startDate,
    end: endDate,
    progress: calculateProgress(task.status || 'todo'),
    type: getTaskType(task.priority || 'medium'),
    isDisabled: task.status === "blocked",
    styles: {
      backgroundColor: getTaskColor(task.status || 'todo', task.priority || 'medium'),
      backgroundSelectedColor: getTaskSelectedColor(task.status || 'todo', task.priority || 'medium'),
      progressColor: getProgressColor(task.status || 'todo'),
      progressSelectedColor: getProgressSelectedColor(task.status || 'todo'),
    },
  };

  // 处理依赖关系
  if ("dependencies" in task && task.dependencies && task.dependencies.length > 0) {
    ganttTask.dependencies = task.dependencies
      .filter((dep: any) => dep.predecessor_id)
      .map((dep: any) => dep.predecessor_id);
  }

  // 如果是子任务，添加项目信息
  if (isSubtask && "task_id" in task && task.task_id) {
    ganttTask.project = task.task_id;
  }

  return ganttTask;
}

function getTaskColor(status: string, priority: string): string {
  if (status === "blocked") return "#ef4444";
  if (status === "done" || status === "completed") return "#10b981";

  switch (priority) {
    case "urgent":
      return "#ef4444";
    case "high":
      return "#f59e0b";
    case "medium":
      return "#3b82f6";
    case "low":
      return "#6b7280";
    default:
      return "#3b82f6";
  }
}

function getTaskSelectedColor(status: string, priority: string): string {
  if (status === "blocked") return "#dc2626";
  if (status === "done" || status === "completed") return "#059669";

  switch (priority) {
    case "urgent":
      return "#dc2626";
    case "high":
      return "#d97706";
    case "medium":
      return "#2563eb";
    case "low":
      return "#4b5563";
    default:
      return "#2563eb";
  }
}

function getProgressColor(status: string): string {
  if (status === "blocked") return "#fca5a5";
  if (status === "done" || status === "completed") return "#34d399";
  return "#60a5fa";
}

function getProgressSelectedColor(status: string): string {
  if (status === "blocked") return "#f87171";
  if (status === "done" || status === "completed") return "#10b981";
  return "#3b82f6";
}

export function useGanttData(projectId: string | null) {
  const [tasks, setTasks] = useState<GanttTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchGanttData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const fetchGanttData = async () => {
    setLoading(true);
    setError(null);

    try {
      let query = supabase
        .from("tasks")
        .select(`
          *,
          subtasks (
            *,
            dependencies:subtask_dependencies!successor_id (
              predecessor_id,
              dependency_type
            )
          )
        `)
        .order("position", { ascending: true });

      if (projectId) {
        query = query.eq("project_id", projectId);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) {
        console.error("Supabase query error:", fetchError);
        throw fetchError;
      }

      if (!data || data.length === 0) {
        console.log("No tasks found");
        setTasks([]);
        setLoading(false);
        return;
      }

      console.log("Fetched tasks:", data.length);
      const ganttTasks: GanttTask[] = [];

      // 处理任务和子任务
      data.forEach((task) => {
        // 添加任务
        const ganttTask = convertToGanttTask(task);
        if (ganttTask) {
          ganttTasks.push(ganttTask);
        }

        // 添加子任务
        if (task.subtasks && task.subtasks.length > 0) {
          task.subtasks.forEach((subtask: SubtaskData) => {
            const ganttSubtask = convertToGanttTask(subtask, true);
            if (ganttSubtask) {
              ganttTasks.push(ganttSubtask);
            }
          });
        }
      });

      setTasks(ganttTasks);
    } catch (err: unknown) {
      console.error("Error fetching gantt data:", err);
      const errorMessage = err?.message || err?.error || "加载甘特图数据失败";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const updateTaskDates = async (
    taskId: string,
    start: Date,
    end: Date,
    progress: number
  ) => {
    try {
      // 首先尝试更新任务表
      const { error: taskError } = await supabase
        .from("tasks")
        .update({
          start_date: format(start, "yyyy-MM-dd"),
          due_date: format(end, "yyyy-MM-dd"),
          status: progress === 100 ? "done" : progress > 0 ? "in_progress" : "todo",
          updated_at: new Date().toISOString(),
        })
        .eq("id", taskId);

      if (!taskError) {
        // 更新成功，刷新数据
        await fetchGanttData();
        return;
      }

      // 如果任务表更新失败，尝试更新子任务表
      const { error: subtaskError } = await supabase
        .from("subtasks")
        .update({
          start_date: format(start, "yyyy-MM-dd"),
          due_date: format(end, "yyyy-MM-dd"),
          status: progress === 100 ? "done" : progress > 0 ? "in_progress" : "todo",
          updated_at: new Date().toISOString(),
        })
        .eq("id", taskId);

      if (subtaskError) {
        throw subtaskError;
      }

      // 更新成功，刷新数据
      await fetchGanttData();
    } catch (err) {
      console.error("Error updating task dates:", err);
      throw new Error("更新任务时间失败");
    }
  };

  const deleteTask = async (taskId: string) => {
    try {
      // 首先尝试删除子任务
      const { error: subtaskError } = await supabase
        .from("subtasks")
        .delete()
        .eq("id", taskId);

      if (!subtaskError) {
        // 删除成功，刷新数据
        await fetchGanttData();
        return true;
      }

      // 如果不是子任务，尝试删除主任务
      // 首先删除该任务的所有子任务
      const { error: deleteSubtasksError } = await supabase
        .from("subtasks")
        .delete()
        .eq("task_id", taskId);

      if (deleteSubtasksError) {
        console.error("Error deleting subtasks:", deleteSubtasksError);
      }

      // 然后删除主任务
      const { error: taskError } = await supabase
        .from("tasks")
        .delete()
        .eq("id", taskId);

      if (taskError) {
        throw taskError;
      }

      // 删除成功，刷新数据
      await fetchGanttData();
      return true;
    } catch (err) {
      console.error("Error deleting task:", err);
      throw new Error("删除任务失败");
    }
  };

  return {
    tasks,
    loading,
    error,
    updateTaskDates,
    deleteTask,
    refresh: fetchGanttData,
  };
}