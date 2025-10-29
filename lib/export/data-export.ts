/**
 * 数据导出功能
 */

import { supabase } from "@/lib/supabase/client";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";

export interface ExportData {
  version: string;
  exportDate: string;
  projectGroups: any[];
  projects: any[];
  tasks: any[];
  subtasks: any[];
  tags: any[];
  timeEntries: any[];
  attachments: any[];
}

/**
 * 导出所有项目数据
 */
export async function exportAllData(): Promise<ExportData> {
  try {
    // 获取所有项目组
    const { data: projectGroups } = await supabase
      .from("project_groups")
      .select("*")
      .order("display_order");

    // 获取所有项目
    const { data: projects } = await supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });

    // 获取所有任务
    const { data: tasks } = await supabase
      .from("tasks")
      .select("*")
      .order("position");

    // 获取所有子任务
    const { data: subtasks } = await supabase
      .from("subtasks")
      .select("*")
      .order("position");

    // 获取所有标签
    const { data: tags } = await supabase
      .from("tags")
      .select("*")
      .order("name");

    // 获取所有时间记录
    const { data: timeEntries } = await supabase
      .from("time_entries")
      .select("*")
      .order("created_at", { ascending: false });

    // 获取所有附件信息（不包含实际文件）
    const { data: attachments } = await supabase
      .from("attachments")
      .select("*")
      .order("created_at", { ascending: false });

    return {
      version: "1.0.0",
      exportDate: new Date().toISOString(),
      projectGroups: projectGroups || [],
      projects: projects || [],
      tasks: tasks || [],
      subtasks: subtasks || [],
      tags: tags || [],
      timeEntries: timeEntries || [],
      attachments: attachments || [],
    };
  } catch (error) {
    console.error("导出数据失败:", error);
    throw new Error("导出数据失败");
  }
}

/**
 * 导出单个项目数据
 */
export async function exportProjectData(projectId: string): Promise<ExportData> {
  try {
    // 获取项目信息
    const { data: project } = await (supabase
      .from("projects") as any)
      .select(`
        *,
        project_groups(*)
      `)
      .eq("id", projectId)
      .single();

    if (!project) {
      throw new Error("项目不存在");
    }

    // 获取项目的任务
    const { data: tasks } = await (supabase
      .from("tasks") as any)
      .select("*")
      .eq("project_id", projectId)
      .order("position");

    // 获取任务ID列表
    const taskIds = tasks?.map((t: any) => t.id) || [];

    // 获取所有子任务
    let subtasks: any[] = [];
    if (taskIds.length > 0) {
      const { data } = await (supabase
        .from("subtasks") as any)
        .select("*")
        .in("task_id", taskIds)
        .order("position");
      subtasks = data || [];
    }

    // 获取相关的时间记录
    let timeEntries: any[] = [];
    if (taskIds.length > 0) {
      const { data } = await (supabase
        .from("time_entries") as any)
        .select("*")
        .or(`task_id.in.(${taskIds.join(",")}),subtask_id.in.(${subtasks.map((s: any) => s.id).join(",")})`)
        .order("created_at", { ascending: false });
      timeEntries = data || [];
    }

    // 获取项目相关的标签
    const { data: projectTags } = await (supabase
      .from("project_tags") as any)
      .select("*, tags(*)")
      .eq("project_id", projectId);

    const tags = projectTags?.map((pt: any) => pt.tags).filter(Boolean) || [];

    // 获取附件信息
    const { data: attachments } = await (supabase
      .from("attachments") as any)
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });

    return {
      version: "1.0.0",
      exportDate: new Date().toISOString(),
      projectGroups: [(project as any).project_groups],
      projects: [project],
      tasks: tasks || [],
      subtasks: subtasks || [],
      tags: tags,
      timeEntries: timeEntries || [],
      attachments: attachments || [],
    };
  } catch (error) {
    console.error("导出项目数据失败:", error);
    throw new Error("导出项目数据失败");
  }
}

/**
 * 导出数据为JSON文件
 */
export function downloadJSON(data: ExportData, filename?: string) {
  const jsonString = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonString], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename || `project-data-${format(new Date(), "yyyy-MM-dd-HHmmss")}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 导出为CSV格式（仅任务列表）
 */
export function exportTasksToCSV(tasks: any[]): string {
  const headers = [
    "任务名称",
    "状态",
    "优先级",
    "负责人",
    "预估工时",
    "实际工时",
    "开始日期",
    "完成日期",
    "描述",
  ];

  const rows = tasks.map((task: any) => [
    task.name || "",
    getStatusLabel(task.status),
    getPriorityLabel(task.priority),
    task.owner || "未分配",
    task.estimated_hours || "0",
    task.actual_hours || "0",
    task.start_date ? format(new Date(task.start_date), "yyyy-MM-dd", { locale: zhCN }) : "",
    task.due_date ? format(new Date(task.due_date), "yyyy-MM-dd", { locale: zhCN }) : "",
    (task.description || "").replace(/,/g, "，").replace(/\n/g, " "),
  ]);

  const csvContent = [
    headers.join(","),
    ...rows.map((row: any) => row.map((cell: any) => `"${cell}"`).join(",")),
  ].join("\n");

  // 添加BOM以支持Excel正确识别UTF-8编码
  const BOM = "\uFEFF";
  return BOM + csvContent;
}

/**
 * 下载CSV文件
 */
export function downloadCSV(csvContent: string, filename?: string) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename || `tasks-${format(new Date(), "yyyy-MM-dd-HHmmss")}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 生成项目报告（Markdown格式）
 */
export function generateProjectReport(data: ExportData): string {
  const project = data.projects[0];
  const tasks = data.tasks;
  const completedTasks = tasks.filter((t: any) => t.status === "done");
  const inProgressTasks = tasks.filter((t: any) => t.status === "in_progress");
  const totalEstimatedHours = tasks.reduce((sum, t) => sum + (t.estimated_hours || 0), 0);
  const totalActualHours = tasks.reduce((sum, t) => sum + (t.actual_hours || 0), 0);

  const report = `# 项目报告：${project.name}

## 项目概览
- **创建时间**: ${format(new Date(project.created_at), "yyyy年MM月dd日", { locale: zhCN })}
- **状态**: ${getStatusLabel(project.status)}
- **优先级**: ${getPriorityLabel(project.priority)}
- **进度**: ${project.progress_percentage || 0}%

## 项目描述
${project.description || "无描述"}

## 项目目标
${project.goals || "未设定目标"}

## 任务统计
- **总任务数**: ${tasks.length}
- **已完成**: ${completedTasks.length}
- **进行中**: ${inProgressTasks.length}
- **完成率**: ${tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0}%

## 时间统计
- **预估总工时**: ${totalEstimatedHours} 小时
- **实际总工时**: ${totalActualHours} 小时
- **时间效率**: ${totalActualHours > 0 ? Math.round((totalEstimatedHours / totalActualHours) * 100) : 100}%

## 任务列表

### 已完成任务
${completedTasks.map(
  (task) => `- [x] **${task.name}** - ${task.actual_hours || 0}h / ${task.estimated_hours || 0}h`
).join("\n") || "无"}

### 进行中任务
${inProgressTasks.map(
  (task) => `- [ ] **${task.name}** - ${task.actual_hours || 0}h / ${task.estimated_hours || 0}h`
).join("\n") || "无"}

### 其他任务
${tasks
  .filter((t: any) => t.status !== "done" && t.status !== "in_progress")
  .map(
    (task) => `- [ ] **${task.name}** (${getStatusLabel(task.status)}) - ${task.estimated_hours || 0}h`
  )
  .join("\n") || "无"}

## 时间记录
共记录 ${data.timeEntries.length} 条时间记录

---
*报告生成时间: ${format(new Date(), "yyyy年MM月dd日 HH:mm:ss", { locale: zhCN })}*
`;

  return report;
}

/**
 * 下载Markdown文件
 */
export function downloadMarkdown(content: string, filename?: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename || `project-report-${format(new Date(), "yyyy-MM-dd-HHmmss")}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// 辅助函数
function getStatusLabel(status: string): string {
  const statusMap: Record<string, string> = {
    todo: "待办",
    in_progress: "进行中",
    done: "已完成",
    completed: "已完成",
    blocked: "阻塞中",
    archived: "已归档",
  };
  // 向后兼容：将旧的 planning 状态映射为待办
  if (status === 'planning') return '待办';
  return statusMap[status] || status;
}

function getPriorityLabel(priority: string): string {
  const priorityMap: Record<string, string> = {
    urgent: "紧急",
    high: "高",
    medium: "中",
    low: "低",
  };
  return priorityMap[priority] || priority;
}