/**
 * 笔记本布局类型定义
 *
 * 用于管理笔记本页面的视图模式和侧边栏状态
 */

/**
 * 视图模式
 *
 * - browse: 画廊视图 - 项目树展开 + 卡片网格展示(默认)
 * - focus: 专注视图 - 全屏编辑器,居中显示
 */
export type ViewMode = 'browse' | 'focus';

/**
 * 项目树状态
 *
 * - expanded: 展开 (240px)
 * - collapsed: 折叠为图标栏 (48px)
 * - hidden: 完全隐藏
 */
export type ProjectTreeState = 'expanded' | 'collapsed' | 'hidden';

/**
 * 笔记列表状态
 *
 * - visible: 显示 (280px)
 * - hidden: 隐藏
 */
export type NotebookListState = 'visible' | 'hidden';

/**
 * AI助手状态
 *
 * - visible: 显示 (400px)
 * - hidden: 隐藏
 */
export type AIAssistantState = 'visible' | 'hidden';

/**
 * 侧边栏状态
 */
export interface SidebarState {
  /** 项目树状态 */
  projectTree: ProjectTreeState;
  /** 笔记列表状态 */
  notebookList: NotebookListState;
  /** AI助手状态 */
  aiAssistant: AIAssistantState;
}

/**
 * 视图模式配置
 *
 * 定义每种视图模式对应的侧边栏状态
 */
export const VIEW_MODE_CONFIG: Record<ViewMode, SidebarState> = {
  // 画廊视图: 项目树展开 + 卡片网格展示
  browse: {
    projectTree: 'expanded',  // 保留项目树,方便切换项目
    notebookList: 'hidden',   // 画廊视图不需要笔记列表
    aiAssistant: 'hidden',    // 默认隐藏,可通过右侧按钮打开
  },

  // 专注视图: 项目树展开 + 全屏编辑器
  focus: {
    projectTree: 'expanded',  // 保留项目树,与画廊视图保持一致
    notebookList: 'hidden',   // 专注模式不显示笔记列表
    aiAssistant: 'hidden',    // 默认隐藏,可通过右侧按钮打开
  },
};

/**
 * 视图模式元数据
 */
export interface ViewModeMetadata {
  /** 显示名称 */
  label: string;
  /** 描述 */
  description: string;
  /** 图标 (lucide-react 图标名称) */
  icon: string;
  /** 快捷键提示 */
  shortcut?: string;
}

/**
 * 视图模式元数据配置
 */
export const VIEW_MODE_METADATA: Record<ViewMode, ViewModeMetadata> = {
  browse: {
    label: '画廊视图',
    description: '卡片网格展示,快速浏览和组织笔记',
    icon: 'LayoutGrid',
    shortcut: 'Cmd+1',
  },
  focus: {
    label: '专注视图',
    description: '沉浸式写作,最小化干扰',
    icon: 'Maximize2',
    shortcut: 'Cmd+2',
  },
};

/**
 * 布局尺寸常量
 */
export const LAYOUT_SIZES = {
  /** 项目树展开宽度 */
  PROJECT_TREE_EXPANDED: 240,
  /** 项目树折叠宽度 */
  PROJECT_TREE_COLLAPSED: 48,
  /** 笔记列表宽度 */
  NOTEBOOK_LIST: 280,
  /** AI助手宽度 */
  AI_ASSISTANT: 400,
  /** 专注模式编辑器最大宽度 */
  EDITOR_FOCUS_MAX_WIDTH: 900,
  /** 编辑器最小宽度 */
  EDITOR_MIN_WIDTH: 600,
} as const;

/**
 * 动画过渡时长 (ms)
 */
export const TRANSITION_DURATION = {
  /** 侧边栏展开/折叠 */
  SIDEBAR: 300,
  /** 编辑器宽度变化 */
  EDITOR: 300,
  /** 淡入淡出 */
  FADE: 200,
} as const;
