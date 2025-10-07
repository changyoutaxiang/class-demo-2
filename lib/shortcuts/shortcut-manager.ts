export interface Shortcut {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  description: string;
  action: () => void;
  category: 'navigation' | 'creation' | 'editing' | 'view' | 'system';
  enabled?: boolean;
}

export class ShortcutManager {
  private shortcuts: Map<string, Shortcut> = new Map();
  private listeners: Map<string, (e: KeyboardEvent) => void> = new Map();
  private isEnabled = true;

  constructor() {
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }

  // 注册快捷键
  register(id: string, shortcut: Shortcut) {
    this.shortcuts.set(id, { ...shortcut, enabled: shortcut.enabled !== false });
  }

  // 批量注册快捷键
  registerBatch(shortcuts: Record<string, Shortcut>) {
    Object.entries(shortcuts).forEach(([id, shortcut]) => {
      this.register(id, shortcut);
    });
  }

  // 注销快捷键
  unregister(id: string) {
    this.shortcuts.delete(id);
  }

  // 启用快捷键系统
  enable() {
    if (this.isEnabled) return;
    this.isEnabled = true;
    window.addEventListener('keydown', this.handleKeyDown);
  }

  // 禁用快捷键系统
  disable() {
    if (!this.isEnabled) return;
    this.isEnabled = false;
    window.removeEventListener('keydown', this.handleKeyDown);
  }

  // 启用/禁用特定快捷键
  setShortcutEnabled(id: string, enabled: boolean) {
    const shortcut = this.shortcuts.get(id);
    if (shortcut) {
      shortcut.enabled = enabled;
    }
  }

  // 处理按键事件
  private handleKeyDown(e: KeyboardEvent) {
    if (!this.isEnabled) return;

    // 忽略输入框中的快捷键
    const target = e.target as HTMLElement;
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.contentEditable === 'true'
    ) {
      // 只允许某些全局快捷键在输入框中工作
      const allowedInInput = ['Escape'];
      if (!allowedInInput.includes(e.key)) {
        return;
      }
    }

    // 查找匹配的快捷键
    for (const [id, shortcut] of this.shortcuts.entries()) {
      if (!shortcut.enabled) continue;

      const matches = this.matchesShortcut(e, shortcut);
      if (matches) {
        e.preventDefault();
        e.stopPropagation();

        try {
          shortcut.action();
        } catch (error) {
          console.error(`Error executing shortcut ${id}:`, error);
        }
        break;
      }
    }
  }

  // 检查按键是否匹配快捷键
  private matchesShortcut(e: KeyboardEvent, shortcut: Shortcut): boolean {
    // 处理修饰键
    const ctrl = navigator.platform.toLowerCase().includes('mac') ? e.metaKey : e.ctrlKey;
    const meta = navigator.platform.toLowerCase().includes('mac') ? e.ctrlKey : e.metaKey;

    return (
      e.key.toLowerCase() === shortcut.key.toLowerCase() &&
      (shortcut.ctrlKey === undefined || shortcut.ctrlKey === ctrl) &&
      (shortcut.metaKey === undefined || shortcut.metaKey === meta) &&
      (shortcut.shiftKey === undefined || shortcut.shiftKey === e.shiftKey) &&
      (shortcut.altKey === undefined || shortcut.altKey === e.altKey)
    );
  }

  // 获取快捷键显示文本
  getShortcutDisplay(id: string): string {
    const shortcut = this.shortcuts.get(id);
    if (!shortcut) return '';

    const parts: string[] = [];
    const isMac = navigator.platform.toLowerCase().includes('mac');

    if (shortcut.ctrlKey) parts.push(isMac ? '⌃' : 'Ctrl');
    if (shortcut.metaKey) parts.push(isMac ? '⌘' : 'Meta');
    if (shortcut.altKey) parts.push(isMac ? '⌥' : 'Alt');
    if (shortcut.shiftKey) parts.push(isMac ? '⇧' : 'Shift');

    // 特殊键名映射
    const keyMap: Record<string, string> = {
      'ArrowUp': '↑',
      'ArrowDown': '↓',
      'ArrowLeft': '←',
      'ArrowRight': '→',
      'Enter': '↵',
      'Escape': 'Esc',
      ' ': 'Space',
    };

    const displayKey = keyMap[shortcut.key] || shortcut.key.toUpperCase();
    parts.push(displayKey);

    return parts.join(isMac ? '' : '+');
  }

  // 获取所有快捷键列表
  getAllShortcuts(): Map<string, Shortcut> {
    return new Map(this.shortcuts);
  }

  // 获取按类别分组的快捷键
  getShortcutsByCategory(): Record<string, Array<{ id: string; shortcut: Shortcut; display: string }>> {
    const grouped: Record<string, Array<{ id: string; shortcut: Shortcut; display: string }>> = {
      navigation: [],
      creation: [],
      editing: [],
      view: [],
      system: [],
    };

    this.shortcuts.forEach((shortcut, id) => {
      grouped[shortcut.category].push({
        id,
        shortcut,
        display: this.getShortcutDisplay(id),
      });
    });

    return grouped;
  }

  // 检查快捷键冲突
  hasConflict(shortcut: Partial<Shortcut>): boolean {
    for (const existing of this.shortcuts.values()) {
      if (
        existing.key === shortcut.key &&
        existing.ctrlKey === shortcut.ctrlKey &&
        existing.metaKey === shortcut.metaKey &&
        existing.shiftKey === shortcut.shiftKey &&
        existing.altKey === shortcut.altKey
      ) {
        return true;
      }
    }
    return false;
  }

  // 重置为默认快捷键
  resetToDefaults(defaults: Record<string, Shortcut>) {
    this.shortcuts.clear();
    this.registerBatch(defaults);
  }

  // 导出快捷键配置
  export(): Record<string, Omit<Shortcut, 'action'>> {
    const config: Record<string, Omit<Shortcut, 'action'>> = {};
    this.shortcuts.forEach((shortcut, id) => {
      const { action, ...rest } = shortcut;
      config[id] = rest;
    });
    return config;
  }

  // 导入快捷键配置
  import(config: Record<string, Omit<Shortcut, 'action'>>, actions: Record<string, () => void>) {
    Object.entries(config).forEach(([id, shortcutConfig]) => {
      const action = actions[id];
      if (typeof action !== 'undefined') {
        this.register(id, { ...shortcutConfig, action });
      }
    });
  }
}

// 创建全局实例
export const shortcutManager = new ShortcutManager();