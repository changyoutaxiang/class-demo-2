/**
 * 项目模板定义
 */

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  category: 'development' | 'marketing' | 'design' | 'research' | 'general';
  icon: string;
  structure: {
    goals?: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    estimatedDuration: string;
    tasks: TaskTemplate[];
  };
}

export interface TaskTemplate {
  name: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  estimatedHours: number;
  subtasks?: SubtaskTemplate[];
  dependencies?: string[];
}

export interface SubtaskTemplate {
  name: string;
  description: string;
  estimatedHours: number;
}

/**
 * 预定义的项目模板
 * 注意: 默认模板已移除，用户可通过 UI 界面自定义创建模板
 * 自定义模板存储在数据库的 project_templates 表中
 */
export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  // 空数组 - 未来可通过 UI 添加自定义模板
  // 或从数据库的 project_templates 表动态加载
];

/**
 * 根据模板创建项目结构
 */
export function createProjectFromTemplate(
  template: ProjectTemplate,
  projectName: string,
  projectGroupId: string
) {
  return {
    project: {
      name: projectName,
      description: template.description,
      project_group_id: projectGroupId,
      goals: template.structure.goals,
      priority: template.structure.priority,
      status: 'planning',
      progress_percentage: 0
    },
    tasks: template.structure.tasks.map((task, index) => ({
      ...task,
      status: 'todo',
      position: index,
      actual_hours: 0
    }))
  };
}

/**
 * 获取模板分类
 */
export const TEMPLATE_CATEGORIES = [
  { value: 'development', label: '开发项目', icon: '💻' },
  { value: 'marketing', label: '营销项目', icon: '📣' },
  { value: 'design', label: '设计项目', icon: '🎨' },
  { value: 'research', label: '研究项目', icon: '🔬' },
  { value: 'general', label: '通用项目', icon: '📋' }
];