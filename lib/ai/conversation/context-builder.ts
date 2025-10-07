import { createClient } from '@/lib/supabase/server';
import type {
  ProjectContextData,
  TaskContextData,
  TaskWithSubtasks,
  Notebook,
  TimeEntry,
  ProjectBudget,
  Subtask,
} from './types';

/**
 * 上下文构建器
 * 负责从数据库获取完整的项目/任务信息并格式化为 Markdown
 */
export class ContextBuilder {
  /**
   * 构建项目的完整上下文
   */
  async buildProjectContext(projectId: string): Promise<string> {
    const supabase = await createClient();

    // 1. 获取项目基本信息（包括项目组）
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select(`
        id,
        name,
        description,
        goals,
        status,
        priority,
        progress_percentage,
        start_date,
        estimated_end_date,
        actual_end_date,
        project_group:project_groups(name)
      `)
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      throw new Error(`无法获取项目信息: ${projectError?.message}`);
    }

    // 2. 获取所有关联任务及其子任务
    const { data: tasks } = await supabase
      .from('tasks')
      .select(`
        id,
        name,
        description,
        status,
        priority,
        start_date,
        due_date,
        subtasks(
          id,
          name,
          description,
          status,
          priority,
          estimated_hours
        )
      `)
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    // 3. 获取所有项目笔记
    const { data: notebooks } = await supabase
      .from('notebooks')
      .select('id, title, content, type, tags, created_at, updated_at')
      .eq('project_id', projectId)
      .order('updated_at', { ascending: false });

    // 4. 获取时间记录
    const { data: timeEntries } = await supabase
      .from('time_entries')
      .select('id, hours, description, created_at')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .limit(20); // 只获取最近 20 条

    // 5. 获取预算信息
    const { data: budget } = await supabase
      .from('project_budgets')
      .select('id, planned_budget, actual_cost, currency')
      .eq('project_id', projectId)
      .single();

    // 构建数据对象
    const contextData: ProjectContextData = {
      project: {
        ...project,
        project_group: (project as any).project_group,
      },
      tasks: (tasks || []) as TaskWithSubtasks[],
      notebooks: (notebooks || []) as Notebook[],
      timeEntries: (timeEntries || []) as TimeEntry[],
      budget: budget as ProjectBudget | null,
    };

    return this.formatProjectMarkdown(contextData);
  }

  /**
   * 构建任务的完整上下文
   */
  async buildTaskContext(taskId: string): Promise<string> {
    const supabase = await createClient();

    // 1. 获取任务基本信息（包括所属项目）
    const { data: task, error: taskError } = await supabase
      .from('tasks')
      .select(`
        id,
        name,
        description,
        status,
        priority,
        start_date,
        due_date,
        estimated_hours,
        actual_hours,
        project:projects(id, name)
      `)
      .eq('id', taskId)
      .single();

    if (taskError || !task) {
      throw new Error(`无法获取任务信息: ${taskError?.message}`);
    }

    // 2. 获取所有子任务
    const { data: subtasks } = await supabase
      .from('subtasks')
      .select('id, name, description, status, priority, estimated_hours')
      .eq('task_id', taskId)
      .order('created_at', { ascending: false });

    // 3. 获取任务笔记
    const { data: notebooks } = await supabase
      .from('notebooks')
      .select('id, title, content, type, tags, created_at, updated_at')
      .eq('task_id', taskId)
      .order('updated_at', { ascending: false });

    const contextData: TaskContextData = {
      task: {
        ...task,
        project: (task as any).project,
      },
      subtasks: (subtasks || []) as Subtask[],
      notebooks: (notebooks || []) as Notebook[],
    };

    return this.formatTaskMarkdown(contextData);
  }

  /**
   * 格式化项目上下文为 Markdown
   */
  private formatProjectMarkdown(data: ProjectContextData): string {
    const { project, tasks, notebooks, timeEntries, budget } = data;

    return `
# 📁 项目上下文：${project.name}

## 📊 项目基本信息

- **项目 ID**: \`${project.id}\`
- **所属项目组**: ${project.project_group?.name || '未分组'}
- **状态**: ${this.getStatusDisplay(project.status)}
- **优先级**: ${this.getPriorityDisplay(project.priority)}
- **进度**: ${project.progress_percentage}%
- **开始时间**: ${project.start_date || '未设置'}
- **预计结束**: ${project.estimated_end_date || '未设置'}
${project.actual_end_date ? `- **实际结束**: ${project.actual_end_date}` : ''}

### 📝 项目描述

${project.description || '_无描述_'}

### 🎯 项目目标

${project.goals || '_未设置目标_'}

---

## 📋 关联任务 (${tasks.length} 个)

${tasks.length > 0 ? tasks.map(task => this.formatTaskSection(task)).join('\n\n') : '_暂无任务_'}

---

## 📔 项目笔记 (${notebooks.length} 个)

${notebooks.length > 0 ? notebooks.map(nb => this.formatNotebook(nb)).join('\n\n---\n\n') : '_暂无笔记_'}

---

## 💰 预算信息

${budget ? this.formatBudget(budget) : '_未设置预算_'}

---

## ⏱️ 时间统计

${this.formatTimeEntries(timeEntries)}
`;
  }

  /**
   * 格式化任务上下文为 Markdown
   */
  private formatTaskMarkdown(data: TaskContextData): string {
    const { task, subtasks, notebooks } = data;

    return `
# ✅ 任务上下文：${task.name}

## 📊 任务基本信息

- **任务 ID**: \`${task.id}\`
- **所属项目**: ${task.project ? `${task.project.name} (\`${task.project.id}\`)` : '未关联项目'}
- **状态**: ${this.getStatusDisplay(task.status)}
- **优先级**: ${this.getPriorityDisplay(task.priority)}
- **开始时间**: ${task.start_date || '未设置'}
- **截止时间**: ${task.due_date || '未设置'}
- **预估工时**: ${task.estimated_hours || '未设置'} 小时
- **实际工时**: ${task.actual_hours || 0} 小时

### 📝 任务描述

${task.description || '_无描述_'}

---

## 🔸 子任务 (${subtasks.length} 个)

${subtasks.length > 0 ? subtasks.map(st => this.formatSubtask(st)).join('\n\n') : '_暂无子任务_'}

---

## 📔 任务笔记 (${notebooks.length} 个)

${notebooks.length > 0 ? notebooks.map(nb => this.formatNotebook(nb)).join('\n\n---\n\n') : '_暂无笔记_'}
`;
  }

  /**
   * 格式化单个任务区块
   */
  private formatTaskSection(task: TaskWithSubtasks): string {
    return `
### ${this.getStatusIcon(task.status)} ${task.name}

- **任务 ID**: \`${task.id}\`
- **状态**: ${this.getStatusDisplay(task.status)}
- **优先级**: ${this.getPriorityDisplay(task.priority)}
- **开始时间**: ${task.start_date || '未设置'}
- **截止时间**: ${task.due_date || '未设置'}

${task.description ? `**描述**: ${task.description}` : ''}

${task.subtasks && task.subtasks.length > 0 ? `
**子任务** (${task.subtasks.length} 个):
${task.subtasks.map(st => `  - ${this.getStatusIcon(st.status)} ${st.name}`).join('\n')}
` : ''}`;
  }

  /**
   * 格式化子任务
   */
  private formatSubtask(subtask: Subtask): string {
    return `
### ${this.getStatusIcon(subtask.status)} ${subtask.name}

- **状态**: ${this.getStatusDisplay(subtask.status)}
- **优先级**: ${this.getPriorityDisplay(subtask.priority)}
- **预估工时**: ${subtask.estimated_hours || '未设置'} 小时

${subtask.description ? `**描述**: ${subtask.description}` : ''}`;
  }

  /**
   * 格式化笔记
   */
  private formatNotebook(notebook: Notebook): string {
    return `
### 📄 ${notebook.title}

**类型**: ${notebook.type || '通用'} | **更新时间**: ${new Date(notebook.updated_at).toLocaleString('zh-CN')}

${notebook.tags && notebook.tags.length > 0 ? `**标签**: ${notebook.tags.join(', ')}\n` : ''}

${notebook.content || '_无内容_'}`;
  }

  /**
   * 格式化预算信息
   */
  private formatBudget(budget: ProjectBudget): string {
    const usage = budget.planned_budget > 0
      ? (budget.actual_cost / budget.planned_budget * 100).toFixed(1)
      : 0;

    return `
- **计划预算**: ${budget.planned_budget} ${budget.currency}
- **实际成本**: ${budget.actual_cost} ${budget.currency}
- **预算使用率**: ${usage}%
`;
  }

  /**
   * 格式化时间记录
   */
  private formatTimeEntries(entries: TimeEntry[]): string {
    if (entries.length === 0) {
      return '_暂无时间记录_';
    }

    const totalHours = entries.reduce((sum, entry) => sum + entry.hours, 0);

    return `
**总计工时**: ${totalHours.toFixed(1)} 小时

**最近记录** (前 ${Math.min(10, entries.length)} 条):

${entries.slice(0, 10).map(entry =>
  `- ${entry.hours}h | ${new Date(entry.created_at).toLocaleDateString('zh-CN')} ${entry.description ? `| ${entry.description}` : ''}`
).join('\n')}
`;
  }

  // ============================================================================
  // 辅助方法
  // ============================================================================

  private getStatusIcon(status: string): string {
    const iconMap: Record<string, string> = {
      planning: '📋',
      todo: '📝',
      in_progress: '🔄',
      done: '✅',
      blocked: '🚫',
      pending: '⏸️',
    };
    return iconMap[status] || '⚪';
  }

  private getStatusDisplay(status: string): string {
    const displayMap: Record<string, string> = {
      planning: '规划中',
      todo: '待办',
      in_progress: '进行中',
      done: '已完成',
      blocked: '阻塞中',
      pending: '搁置中',
    };
    return displayMap[status] || status;
  }

  private getPriorityDisplay(priority: string): string {
    const displayMap: Record<string, string> = {
      urgent: '🔴 紧急',
      high: '🟠 高',
      medium: '🟡 中',
      low: '🟢 低',
    };
    return displayMap[priority] || priority;
  }
}
