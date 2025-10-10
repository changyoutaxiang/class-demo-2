/**
 * 笔记本布局类型定义
 *
 * 用于管理笔记本页面的视图模式和侧边栏状态
 */

/**
 * 视图模式
 *
 * - default: 默认模式 - 项目树折叠 + 笔记列表 + 编辑器
 * - focus: 专注模式 - 全屏编辑器,居中显示
 * - ai-collaborate: AI协作模式 - 编辑器 + AI助手并排
 * - browse: 浏览模式 - 项目树展开 + 笔记列表
 */
export type ViewMode = 'default' | 'focus' | 'ai-collaborate' | 'browse';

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
  // 默认模式: 项目树折叠 + 笔记列表 + 编辑器
  default: {
    projectTree: 'collapsed',
    notebookList: 'visible',
    aiAssistant: 'hidden',
  },

  // 专注模式: 只显示编辑器
  focus: {
    projectTree: 'hidden',
    notebookList: 'hidden',
    aiAssistant: 'hidden',
  },

  // AI协作模式: 项目树折叠 + 编辑器 + AI助手
  'ai-collaborate': {
    projectTree: 'collapsed',
    notebookList: 'hidden',
    aiAssistant: 'visible',
  },

  // 浏览模式: 项目树展开 + 笔记列表
  browse: {
    projectTree: 'expanded',
    notebookList: 'visible',
    aiAssistant: 'hidden',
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
  default: {
    label: '默认视图',
    description: '平衡的工作视图,快速访问笔记',
    icon: 'LayoutGrid',
    shortcut: 'Cmd+1',
  },
  focus: {
    label: '专注模式',
    description: '沉浸式写作,最小化干扰',
    icon: 'Maximize2',
    shortcut: 'Cmd+\\',
  },
  'ai-collaborate': {
    label: 'AI协作',
    description: '编辑器与AI助手并排显示',
    icon: 'Sparkles',
    shortcut: 'Cmd+Shift+A',
  },
  browse: {
    label: '浏览模式',
    description: '组织和导航笔记',
    icon: 'FolderTree',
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
