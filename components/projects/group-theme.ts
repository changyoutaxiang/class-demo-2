import { Flame, Zap, TrendingUp, Crown, Target } from "lucide-react";

/**
 * 项目组主题系统
 *
 * 优化点：
 * - 纯数据层，无副作用
 * - 主题缓存，避免重复计算
 * - 类型安全
 */

// 主题类型定义
export type GroupThemeType = 'tech' | 'vitality' | 'growth' | 'value' | 'wisdom';

export interface GroupTheme {
  name: string;
  container: string;
  text: string;
  badge: string;
  icon: string;
  bgIcon: React.ComponentType<{ className?: string }>;
  badgeText: string;
}

// 项目组渐变色主题定义（预计算，避免重复创建）
export const GROUP_GRADIENT_THEMES: Record<GroupThemeType, GroupTheme> = {
  tech: {
    name: "紫蓝科技风",
    container: "relative overflow-hidden bg-gradient-to-r from-purple-600/20 via-blue-600/20 to-cyan-600/20 p-[2px] rounded-lg transition-all duration-300",
    text: "text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 font-bold",
    badge: "bg-gradient-to-r from-purple-500/20 to-blue-500/20 border-purple-400/30 text-purple-300",
    icon: "text-purple-400",
    bgIcon: Flame,
    badgeText: "科技风"
  },
  vitality: {
    name: "橙红活力风",
    container: "relative overflow-hidden bg-gradient-to-r from-orange-600/20 via-red-600/20 to-pink-600/20 p-[2px] rounded-lg transition-all duration-300",
    text: "text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-red-400 to-pink-400 font-bold",
    badge: "bg-gradient-to-r from-orange-500/20 to-red-500/20 border-orange-400/30 text-orange-300",
    icon: "text-orange-400",
    bgIcon: Zap,
    badgeText: "活力风"
  },
  growth: {
    name: "绿青成长风",
    container: "relative overflow-hidden bg-gradient-to-r from-green-600/20 via-emerald-600/20 to-teal-600/20 p-[2px] rounded-lg transition-all duration-300",
    text: "text-transparent bg-clip-text bg-gradient-to-r from-green-400 via-emerald-400 to-teal-400 font-bold",
    badge: "bg-gradient-to-r from-green-500/20 to-emerald-500/20 border-green-400/30 text-green-300",
    icon: "text-green-400",
    bgIcon: TrendingUp,
    badgeText: "成长风"
  },
  value: {
    name: "黄金价值风",
    container: "relative overflow-hidden bg-gradient-to-r from-yellow-600/20 via-amber-600/20 to-orange-600/20 p-[2px] rounded-lg transition-all duration-300",
    text: "text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-amber-400 to-orange-400 font-bold",
    badge: "bg-gradient-to-r from-yellow-500/20 to-amber-500/20 border-yellow-400/30 text-yellow-300",
    icon: "text-yellow-400",
    bgIcon: Crown,
    badgeText: "价值风"
  },
  wisdom: {
    name: "蓝靛智慧风",
    container: "relative overflow-hidden bg-gradient-to-r from-blue-600/20 via-indigo-600/20 to-purple-600/20 p-[2px] rounded-lg transition-all duration-300",
    text: "text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 font-bold",
    badge: "bg-gradient-to-r from-blue-500/20 to-indigo-500/20 border-blue-400/30 text-blue-300",
    icon: "text-blue-400",
    bgIcon: Target,
    badgeText: "智慧风"
  }
} as const;

// 主题类型数组（用于循环分配）
export const THEME_TYPES: GroupThemeType[] = ['vitality', 'growth', 'value', 'wisdom'];

// 重要项目组关键词常量
export const IMPORTANT_GROUP_KEYWORDS = [
  '正面战场', '核心', '重点', '战略', 'FSD', '关键', '紧急'
] as const;

/**
 * 判断是否是重要项目组
 */
export function isImportantGroup(groupName: string): boolean {
  return IMPORTANT_GROUP_KEYWORDS.some(keyword =>
    groupName.toLowerCase().includes(keyword.toLowerCase())
  );
}

/**
 * 获取项目组样式（带缓存优化）
 */
const themeCache = new Map<string, GroupTheme>();

export function getGroupTitleStyles(groupName: string, groupIndex: number): GroupTheme {
  const cacheKey = `${groupName}:${groupIndex}`;

  // 检查缓存
  if (themeCache.has(cacheKey)) {
    return themeCache.get(cacheKey)!;
  }

  // 计算主题
  const theme = isImportantGroup(groupName)
    ? GROUP_GRADIENT_THEMES.tech
    : GROUP_GRADIENT_THEMES[THEME_TYPES[groupIndex % THEME_TYPES.length]];

  // 缓存结果
  themeCache.set(cacheKey, theme);

  // 限制缓存大小
  if (themeCache.size > 50) {
    const firstKey = themeCache.keys().next().value;
    if (firstKey) themeCache.delete(firstKey);
  }

  return theme;
}

/**
 * 清除主题缓存（数据更新时调用）
 */
export function clearThemeCache(): void {
  themeCache.clear();
}