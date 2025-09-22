import { Shortcut } from './shortcut-manager';

// 默认快捷键配置
export const defaultShortcuts: Record<string, Omit<Shortcut, 'action'>> = {
  // 导航快捷键
  goToProjects: {
    key: 'p',
    ctrlKey: true,
    description: '前往项目列表',
    category: 'navigation',
  },
  goToKanban: {
    key: 'k',
    ctrlKey: true,
    description: '前往看板视图',
    category: 'navigation',
  },
  goToGantt: {
    key: 'g',
    ctrlKey: true,
    description: '前往甘特图',
    category: 'navigation',
  },
  goToCalendar: {
    key: 'l',
    ctrlKey: true,
    description: '前往日历视图',
    category: 'navigation',
  },
  goToReports: {
    key: 'r',
    ctrlKey: true,
    description: '前往报表页面',
    category: 'navigation',
  },
  goToSettings: {
    key: ',',
    ctrlKey: true,
    description: '打开设置',
    category: 'navigation',
  },

  // 创建快捷键
  newTask: {
    key: 't',
    ctrlKey: true,
    description: '新建任务',
    category: 'creation',
  },
  newSubtask: {
    key: 's',
    ctrlKey: true,
    shiftKey: true,
    description: '新建子任务',
    category: 'creation',
  },

  // 编辑快捷键
  edit: {
    key: 'e',
    ctrlKey: true,
    description: '编辑当前项',
    category: 'editing',
  },
  delete: {
    key: 'Delete',
    description: '删除选中项',
    category: 'editing',
  },
  duplicate: {
    key: 'd',
    ctrlKey: true,
    description: '复制当前项',
    category: 'editing',
  },
  save: {
    key: 's',
    ctrlKey: true,
    description: '保存',
    category: 'editing',
  },
  cancel: {
    key: 'Escape',
    description: '取消/关闭',
    category: 'editing',
  },

  // 视图快捷键
  toggleSidebar: {
    key: 'b',
    ctrlKey: true,
    description: '切换侧边栏',
    category: 'view',
  },
  toggleFullscreen: {
    key: 'f',
    ctrlKey: true,
    shiftKey: true,
    description: '全屏模式',
    category: 'view',
  },
  zoomIn: {
    key: '=',
    ctrlKey: true,
    description: '放大',
    category: 'view',
  },
  zoomOut: {
    key: '-',
    ctrlKey: true,
    description: '缩小',
    category: 'view',
  },
  resetZoom: {
    key: '0',
    ctrlKey: true,
    description: '重置缩放',
    category: 'view',
  },

  // 系统快捷键
  search: {
    key: 'k',
    ctrlKey: true,
    shiftKey: true,
    description: '全局搜索',
    category: 'system',
  },
  commandPalette: {
    key: 'p',
    ctrlKey: true,
    shiftKey: true,
    description: '命令面板',
    category: 'system',
  },
  help: {
    key: '/',
    ctrlKey: true,
    description: '显示帮助',
    category: 'system',
  },
  shortcuts: {
    key: '?',
    shiftKey: true,
    description: '显示快捷键列表',
    category: 'system',
  },
  undo: {
    key: 'z',
    ctrlKey: true,
    description: '撤销',
    category: 'system',
  },
  redo: {
    key: 'z',
    ctrlKey: true,
    shiftKey: true,
    description: '重做',
    category: 'system',
  },
  refresh: {
    key: 'r',
    ctrlKey: true,
    shiftKey: true,
    description: '刷新数据',
    category: 'system',
  },
};

// 快捷键类别信息
export const shortcutCategories = {
  navigation: {
    name: '导航',
    icon: '🧭',
    description: '在不同页面间快速切换',
  },
  creation: {
    name: '创建',
    icon: '➕',
    description: '快速创建项目和任务',
  },
  editing: {
    name: '编辑',
    icon: '✏️',
    description: '编辑和管理内容',
  },
  view: {
    name: '视图',
    icon: '👁️',
    description: '控制界面显示',
  },
  system: {
    name: '系统',
    icon: '⚙️',
    description: '系统级功能',
  },
};