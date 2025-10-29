import { logger } from '@/lib/utils/logger';
// 记事本分类服务 v2 - 使用project关联而不是category字段
import { supabase } from '@/lib/supabase/client';

// 分类图标映射
const CATEGORY_ICON_MAP: Record<string, string> = {
  'AI训战营': '🤖',
  'ai训战营': '🤖',
  'ai': '🤖',
  '团队建设': '👥',
  '团队': '👥',
  'team': '👥',
  'FSD原子场景': '⚛️',
  'fsd原子': '⚛️',
  'atomic': '⚛️',
  'FSD基建': '🏗️',
  'fsd基建': '🏗️',
  'infra': '🏗️',
  '基建': '🏗️',
  '日常项目': '📅',
  '日常': '📅',
  'daily': '📅',
  'project': '📁',
  '项目': '📁',
  'FSD正面战场': '🚀',
  'FSD侧面战场': '⚡',
  '茶叶蛋团队建设': '👥'
};

// 分类颜色映射
const CATEGORY_COLOR_MAP: Record<string, string> = {
  'AI训战营': 'bg-purple-500',
  'ai训战营': 'bg-purple-500',
  'ai': 'bg-purple-500',
  '团队建设': 'bg-blue-500',
  '团队': 'bg-blue-500',
  'team': 'bg-blue-500',
  'FSD原子场景': 'bg-green-500',
  'fsd原子': 'bg-green-500',
  'atomic': 'bg-green-500',
  'FSD基建': 'bg-orange-500',
  'fsd基建': 'bg-orange-500',
  'infra': 'bg-orange-500',
  '基建': 'bg-orange-500',
  '日常项目': 'bg-gray-500',
  '日常': 'bg-gray-500',
  'daily': 'bg-gray-500',
  'project': 'bg-slate-500',
  '项目': 'bg-slate-500',
  'FSD正面战场': 'bg-red-500',
  'FSD侧面战场': 'bg-yellow-500',
  '茶叶蛋团队建设': 'bg-blue-500'
};

// 记事本分类接口
export interface NotebookCategory {
  id: string;
  name: string;
  description?: string;
  icon: string;
  color: string;
  project_group_id: string;
}

// 从项目组名称智能匹配图标
function getIconForName(name: string): string {
  // 优先精确匹配
  if (CATEGORY_ICON_MAP[name]) return CATEGORY_ICON_MAP[name];

  const lowerName = name.toLowerCase();
  // 模糊匹配
  for (const [key, icon] of Object.entries(CATEGORY_ICON_MAP)) {
    if (lowerName.includes(key.toLowerCase()) || key.toLowerCase().includes(lowerName)) {
      return icon;
    }
  }

  return '📁'; // 默认图标
}

// 从项目组名称智能匹配颜色
function getColorForName(name: string): string {
  // 优先精确匹配
  if (CATEGORY_COLOR_MAP[name]) return CATEGORY_COLOR_MAP[name];

  const lowerName = name.toLowerCase();
  // 模糊匹配
  for (const [key, color] of Object.entries(CATEGORY_COLOR_MAP)) {
    if (lowerName.includes(key.toLowerCase()) || key.toLowerCase().includes(lowerName)) {
      return color;
    }
  }

  return 'bg-slate-500'; // 默认颜色
}

// 获取所有记事本分类（从项目组动态生成）
export async function getNotebookCategories(): Promise<NotebookCategory[]> {
  try {
    const { data: projectGroups, error } = await (supabase
      .from('project_groups') as any)
      .select('id, name, description')
      .order('display_order', { ascending: true });

    if (error) {
      logger.error('获取项目组失败:', error);
      return [];
    }

    return (projectGroups || []).map((group: any) => ({
      id: group.id,
      name: group.name,
      description: group.description || `${group.name}相关的记事本`,
      icon: getIconForName(group.name),
      color: getColorForName(group.name),
      project_group_id: group.id
    }));
  } catch (error) {
    logger.error('获取记事本分类失败:', error);
    return [];
  }
}

// 根据项目组ID获取分类信息
export async function getNotebookCategoryById(projectGroupId: string): Promise<NotebookCategory | null> {
  try {
    const { data: projectGroup, error } = await (supabase
      .from('project_groups') as any)
      .select('id, name, description')
      .eq('id', projectGroupId)
      .single();

    if (error || !projectGroup) {
      logger.error('获取项目组失败:', error);
      return null;
    }

    return {
      id: (projectGroup as any).id,
      name: (projectGroup as any).name,
      description: (projectGroup as any).description || `${(projectGroup as any).name}相关的记事本`,
      icon: getIconForName((projectGroup as any).name),
      color: getColorForName((projectGroup as any).name),
      project_group_id: (projectGroup as any).id
    };
  } catch (error) {
    logger.error('获取记事本分类失败:', error);
    return null;
  }
}

// 获取分类名称（兼容旧接口）
export async function getCategoryName(categoryId: string): Promise<string> {
  const category = await getNotebookCategoryById(categoryId);
  return category?.name || '未分类';
}

// 获取分类图标（兼容旧接口）
export async function getCategoryIcon(categoryId: string): Promise<string> {
  const category = await getNotebookCategoryById(categoryId);
  return category?.icon || '📁';
}

// 获取分类颜色（兼容旧接口）
export async function getCategoryColor(categoryId: string): Promise<string> {
  const category = await getNotebookCategoryById(categoryId);
  return category?.color || 'bg-slate-500';
}

// 处理项目组名称变更
export async function handleProjectGroupNameChange(projectGroupId: string, newName: string) {
  try {
    logger.info(`项目组 ${projectGroupId} 名称已更新为: ${newName}`);
    clearCategoriesCache();
    return true;
  } catch (error) {
    logger.error('处理项目组名称变更失败:', error);
    return false;
  }
}

// 缓存管理
let categoriesCache: { data: NotebookCategory[]; timestamp: number } | null = null;
const CACHE_TTL = 5 * 60 * 1000; // 5分钟缓存

// 带缓存的分类获取
export async function getNotebookCategoriesWithCache(): Promise<NotebookCategory[]> {
  const now = Date.now();

  if (categoriesCache && (now - categoriesCache.timestamp) < CACHE_TTL) {
    return categoriesCache.data;
  }

  const categories = await getNotebookCategories();
  categoriesCache = {
    data: categories,
    timestamp: now
  };

  return categories;
}

// 清除缓存
export function clearCategoriesCache() {
  categoriesCache = null;
}

// 通过项目关联获取记事本的分类信息
export async function getNotebookCategoryByProject(projectId: string): Promise<NotebookCategory | null> {
  try {
    // 先获取项目信息
    const { data: project, error: projectError } = await (supabase
      .from('projects') as any)
      .select('project_group_id')
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      logger.error('获取项目失败:', projectError);
      return null;
    }

    // 再获取项目组分类信息
    // ✅ 处理 project_group_id 可能为 null 的情况
    if (!(project as any).project_group_id) {
      return null;
    }
    return await getNotebookCategoryById((project as any).project_group_id);
  } catch (error) {
    logger.error('通过项目获取分类失败:', error);
    return null;
  }
}