/**
 * 数据导入功能
 */

import { supabase } from "@/lib/supabase/client";
import { ExportData } from "@/lib/export/data-export";

export interface ImportOptions {
  overwrite?: boolean; // 是否覆盖已存在的数据
  skipExisting?: boolean; // 是否跳过已存在的数据
  projectGroupMapping?: Record<string, string>; // 项目组ID映射
}

export interface ImportResult {
  success: boolean;
  message: string;
  imported: {
    projects: number;
    tasks: number;
    subtasks: number;
    tags: number;
    timeEntries: number;
  };
  errors: string[];
}

/**
 * 验证导入数据格式
 */
export function validateImportData(data: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // 类型守卫：检查 data 是否为对象
  if (!data || typeof data !== 'object') {
    errors.push("数据格式无效");
    return { valid: false, errors };
  }

  const dataObj = data as Record<string, any>;

  // 检查必要字段
  if (!dataObj.version) errors.push("缺少版本信息");
  if (!dataObj.exportDate) errors.push("缺少导出日期");
  if (!Array.isArray(dataObj.projects)) errors.push("项目数据格式错误");
  if (!Array.isArray(dataObj.tasks)) errors.push("任务数据格式错误");

  // 检查版本兼容性
  if (dataObj.version && !isVersionCompatible(dataObj.version)) {
    errors.push(`不支持的数据版本: ${dataObj.version}`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * 导入项目数据
 */
export async function importProjectData(
  data: ExportData,
  options: ImportOptions = {}
): Promise<ImportResult> {
  const result: ImportResult = {
    success: false,
    message: "",
    imported: {
      projects: 0,
      tasks: 0,
      subtasks: 0,
      tags: 0,
      timeEntries: 0,
    },
    errors: [],
  };

  try {
    // 验证数据格式
    const validation = validateImportData(data);
    if (!validation.valid) {
      result.errors = validation.errors;
      result.message = "数据格式验证失败";
      return result;
    }

    // ✅ 获取当前用户
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      result.message = "用户未登录";
      result.errors.push("必须登录才能导入数据");
      return result;
    }

    // 开始导入事务
    const importedProjectIds: Record<string, string> = {}; // 旧ID -> 新ID映射
    const importedTaskIds: Record<string, string> = {};
    const importedSubtaskIds: Record<string, string> = {};
    const importedTagIds: Record<string, string> = {};

    // 1. 导入项目
    for (const project of data.projects) {
      try {
        // 检查项目是否已存在
        if (!options.overwrite) {
          const { data: existing } = await (supabase
            .from("projects") as any)
            .select("id")
            .eq("name", project.name)
            .single();

          if (existing && options.skipExisting) {
            importedProjectIds[project.id] = (existing as any).id;
            continue;
          }
        }

        // 创建新项目
        const projectData = {
          user_id: user.id,  // ✅ 添加必需的 user_id 字段
          name: project.name,
          description: project.description,
          goals: project.goals,
          owner: project.owner,
          status: project.status || "planning",
          priority: project.priority || "medium",
          project_group_id:
            options.projectGroupMapping?.[project.project_group_id] ||
            project.project_group_id,
          start_date: project.start_date,
          estimated_end_date: project.estimated_end_date,
          actual_end_date: project.actual_end_date,
          progress_percentage: project.progress_percentage || 0,
        };

        const { data: newProject, error } = await (supabase
          .from("projects") as any)
          .insert(projectData)
          .select()
          .single();

        if (error) throw error;

        importedProjectIds[project.id] = (newProject as any).id;
        result.imported.projects++;
      } catch (error) {
        result.errors.push(`导入项目 "${project.name}" 失败: ${error}`);
      }
    }

    // 2. 导入任务
    for (const task of data.tasks) {
      try {
        const projectId = importedProjectIds[task.project_id];
        if (!projectId) continue; // 跳过没有对应项目的任务

        const taskData = {
          user_id: user.id,  // ✅ 添加必需的 user_id 字段
          project_id: projectId,
          name: task.name,
          description: task.description,
          status: task.status || "todo",
          priority: task.priority || "medium",
          owner: task.owner,
          estimated_hours: task.estimated_hours || 0,
          actual_hours: task.actual_hours || 0,
          start_date: task.start_date,
          due_date: task.due_date,
          position: task.position || 0,
        };

        const { data: newTask, error } = await (supabase
          .from("tasks") as any)
          .insert(taskData)
          .select()
          .single();

        if (error) throw error;

        importedTaskIds[task.id] = (newTask as any).id;
        result.imported.tasks++;
      } catch (error) {
        result.errors.push(`导入任务 "${task.name}" 失败: ${error}`);
      }
    }

    // 3. 导入子任务
    for (const subtask of data.subtasks || []) {
      try {
        const taskId = importedTaskIds[subtask.task_id];
        if (!taskId) continue; // 跳过没有对应任务的子任务

        const subtaskData = {
          task_id: taskId,
          name: subtask.name,
          description: subtask.description,
          status: subtask.status || "todo",
          priority: subtask.priority || "medium",
          owner: subtask.owner,
          estimated_hours: subtask.estimated_hours || 0,
          actual_hours: subtask.actual_hours || 0,
          start_date: subtask.start_date,
          due_date: subtask.due_date,
          position: subtask.position || 0,
        };

        const { data: newSubtask, error } = await (supabase
          .from("subtasks") as any)
          .insert(subtaskData)
          .select()
          .single();

        if (error) throw error;

        importedSubtaskIds[subtask.id] = newSubtask.id;
        result.imported.subtasks++;
      } catch (error) {
        result.errors.push(`导入子任务 "${subtask.name}" 失败: ${error}`);
      }
    }

    // 4. 导入标签
    for (const tag of data.tags || []) {
      try {
        // 检查标签是否已存在
        const { data: existing } = await (supabase
          .from("tags") as any)
          .select("id")
          .eq("name", tag.name)
          .single();

        if (existing) {
          importedTagIds[tag.id] = (existing as any).id;
          continue;
        }

        const tagData = {
          name: tag.name,
          color: tag.color || "#3b82f6",
        };

        const { data: newTag, error } = await (supabase
          .from("tags") as any)
          .insert(tagData)
          .select()
          .single();

        if (error) throw error;

        importedTagIds[tag.id] = (newTag as any).id;
        result.imported.tags++;
      } catch (error) {
        result.errors.push(`导入标签 "${tag.name}" 失败: ${error}`);
      }
    }

    // 5. 导入时间记录（可选）
    if (data.timeEntries && data.timeEntries.length > 0) {
      for (const entry of data.timeEntries) {
        try {
          const timeEntryData: any = {
            start_time: entry.start_time,
            end_time: entry.end_time,
            duration_minutes: entry.duration_minutes,
            description: entry.description,
          };

          // 映射任务ID或子任务ID
          if (entry.task_id) {
            timeEntryData.task_id = importedTaskIds[entry.task_id];
            if (!timeEntryData.task_id) continue;
          } else if (entry.subtask_id) {
            timeEntryData.subtask_id = importedSubtaskIds[entry.subtask_id];
            if (!timeEntryData.subtask_id) continue;
          } else {
            continue; // 跳过没有关联的时间记录
          }

          const { error } = await (supabase.from("time_entries") as any).insert(timeEntryData);

          if (error) throw error;

          result.imported.timeEntries++;
        } catch (error) {
          result.errors.push(`导入时间记录失败: ${error}`);
        }
      }
    }

    // 设置成功状态
    result.success = result.errors.length === 0;
    result.message = result.success
      ? `成功导入: ${result.imported.projects} 个项目, ${result.imported.tasks} 个任务, ${result.imported.subtasks} 个子任务`
      : `导入完成，但有 ${result.errors.length} 个错误`;

    return result;
  } catch (error) {
    result.message = `导入失败: ${error}`;
    result.errors.push(String(error));
    return result;
  }
}

/**
 * 从JSON文件导入
 */
export async function importFromJSON(file: File): Promise<ExportData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const data = JSON.parse(content);
        resolve(data);
      } catch {
        reject(new Error("无法解析JSON文件"));
      }
    };

    reader.onerror = () => {
      reject(new Error("读取文件失败"));
    };

    reader.readAsText(file);
  });
}

/**
 * 从CSV文件导入任务（简单导入）
 */
export async function importTasksFromCSV(
  file: File,
  projectId: string
): Promise<ImportResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = async (e) => {
      try {
        const content = e.target?.result as string;
        const lines = content.split("\n").filter((line: any) => line.trim());

        if (lines.length < 2) {
          throw new Error("CSV文件格式错误或为空");
        }

        // 解析CSV（简单实现，不处理复杂的引号转义）
        const headers = lines[0].split(",").map((h: any) => h.trim());
        const tasks = [];

        for (let i = 1; i < lines.length; i++) {
          const values = lines[i].split(",").map((v: any) => v.trim().replace(/^"|"$/g, ""));
          const task: any = {};

          headers.forEach((header, index) => {
            task[header] = values[index] || "";
          });

          tasks.push({
            project_id: projectId,
            name: task["任务名称"] || `任务 ${i}`,
            description: task["描述"] || "",
            status: mapStatus(task["状态"]) || "todo",
            priority: mapPriority(task["优先级"]) || "medium",
            owner: task["负责人"] || "",
            estimated_hours: parseInt(task["预估工时"]) || 0,
            actual_hours: parseInt(task["实际工时"]) || 0,
            start_date: task["开始日期"] || null,
            due_date: task["完成日期"] || null,
          });
        }

        // 获取当前用户
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
          reject(new Error("用户未登录"));
          return;
        }

        // 为任务添加 user_id 字段
        const tasksWithUserId = tasks.map(task => ({
          ...task,
          user_id: user.id,
          created_by: user.id
        }));

        // 批量插入任务
        const { data, error } = await (supabase.from("tasks") as any).insert(tasksWithUserId).select();

        if (error) throw error;

        resolve({
          success: true,
          message: `成功导入 ${data.length} 个任务`,
          imported: {
            projects: 0,
            tasks: data.length,
            subtasks: 0,
            tags: 0,
            timeEntries: 0,
          },
          errors: [],
        });
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => {
      reject(new Error("读取CSV文件失败"));
    };

    reader.readAsText(file);
  });
}

// 辅助函数
function isVersionCompatible(version: string): boolean {
  const [major] = version.split(".");
  return major === "1"; // 目前只支持1.x版本
}

function mapStatus(status: string): string {
  const statusMap: Record<string, string> = {
    规划中: "planning",
    待办: "todo",
    进行中: "in_progress",
    已完成: "done",
    阻塞中: "blocked",
  };
  // 如果是旧数据中的"搁置中"，映射为"blocked"
  if (status === "搁置中" || status === "pending") {
    return "blocked";
  }
  return statusMap[status] || "todo";
}

function mapPriority(priority: string): string {
  const priorityMap: Record<string, string> = {
    紧急: "urgent",
    高: "high",
    中: "medium",
    低: "low",
  };
  return priorityMap[priority] || "medium";
}