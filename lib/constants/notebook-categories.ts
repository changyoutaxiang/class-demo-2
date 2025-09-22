// 记事本顶级分类（固定分类，不可修改）
export const NOTEBOOK_CATEGORIES = [
  {
    id: 'ai-training',
    name: 'AI训战营',
    description: 'AI相关的学习、训练和项目记录',
    icon: '🤖',
    color: 'bg-purple-500'
  },
  {
    id: 'team-building',
    name: '团队建设',
    description: '团队管理、文化建设和活动记录',
    icon: '👥',
    color: 'bg-blue-500'
  },
  {
    id: 'fsd-atomic',
    name: 'FSD原子场景',
    description: '功能驱动开发的原子场景设计和实现',
    icon: '⚛️',
    color: 'bg-green-500'
  },
  {
    id: 'fsd-infrastructure',
    name: 'FSD基建',
    description: '基础设施、框架和工具链建设',
    icon: '🏗️',
    color: 'bg-orange-500'
  },
  {
    id: 'daily-project',
    name: '日常项目',
    description: '日常工作、临时任务和其他项目',
    icon: '📅',
    color: 'bg-gray-500'
  }
] as const;

export type NotebookCategory = typeof NOTEBOOK_CATEGORIES[number]['id'];

// 获取分类信息的辅助函数
export function getNotebookCategory(categoryId: string) {
  return NOTEBOOK_CATEGORIES.find(cat => cat.id === categoryId);
}

// 获取分类名称
export function getCategoryName(categoryId: string) {
  const category = getNotebookCategory(categoryId);
  return category?.name || '未分类';
}

// 获取分类图标
export function getCategoryIcon(categoryId: string) {
  const category = getNotebookCategory(categoryId);
  return category?.icon || '📁';
}

// 获取分类颜色
export function getCategoryColor(categoryId: string) {
  const category = getNotebookCategory(categoryId);
  return category?.color || 'bg-gray-500';
}