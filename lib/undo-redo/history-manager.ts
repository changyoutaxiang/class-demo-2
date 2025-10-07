export interface HistoryAction {
  id: string;
  type: string;
  description: string;
  data: any;
  timestamp: number;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
}

export class HistoryManager {
  private history: HistoryAction[] = [];
  private currentIndex = -1;
  private maxHistorySize = 50;
  private listeners: Set<(state: HistoryState) => void> = new Set();

  constructor(maxSize?: number) {
    if (maxSize) {
      this.maxHistorySize = maxSize;
    }
  }

  // 添加新操作
  push(action: HistoryAction) {
    // 如果当前不在历史末尾，删除后续历史
    if (this.currentIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.currentIndex + 1);
    }

    // 添加新操作
    this.history.push(action);
    this.currentIndex++;

    // 限制历史大小
    if (this.history.length > this.maxHistorySize) {
      this.history.shift();
      this.currentIndex--;
    }

    this.notifyListeners();
  }

  // 撤销
  async undo(): Promise<boolean> {
    if (!this.canUndo()) {
      return false;
    }

    const action = this.history[this.currentIndex];
    try {
      await action.undo();
      this.currentIndex--;
      this.notifyListeners();
      return true;
    } catch (error) {
      console.error('Undo failed:', error);
      return false;
    }
  }

  // 重做
  async redo(): Promise<boolean> {
    if (!this.canRedo()) {
      return false;
    }

    const action = this.history[this.currentIndex + 1];
    try {
      await action.redo();
      this.currentIndex++;
      this.notifyListeners();
      return true;
    } catch (error) {
      console.error('Redo failed:', error);
      return false;
    }
  }

  // 批量撤销
  async undoMultiple(count: number): Promise<number> {
    let undoneCount = 0;
    for (let i = 0; i < count && this.canUndo(); i++) {
      if (await this.undo()) {
        undoneCount++;
      } else {
        break;
      }
    }
    return undoneCount;
  }

  // 批量重做
  async redoMultiple(count: number): Promise<number> {
    let redoneCount = 0;
    for (let i = 0; i < count && this.canRedo(); i++) {
      if (await this.redo()) {
        redoneCount++;
      } else {
        break;
      }
    }
    return redoneCount;
  }

  // 是否可以撤销
  canUndo(): boolean {
    return this.currentIndex >= 0;
  }

  // 是否可以重做
  canRedo(): boolean {
    return this.currentIndex < this.history.length - 1;
  }

  // 获取当前操作
  getCurrentAction(): HistoryAction | null {
    if (this.currentIndex >= 0 && this.currentIndex < this.history.length) {
      return this.history[this.currentIndex];
    }
    return null;
  }

  // 获取下一个重做操作
  getNextAction(): HistoryAction | null {
    if (this.canRedo()) {
      return this.history[this.currentIndex + 1];
    }
    return null;
  }

  // 获取历史记录
  getHistory(): HistoryAction[] {
    return [...this.history];
  }

  // 获取可撤销的历史
  getUndoHistory(): HistoryAction[] {
    return this.history.slice(0, this.currentIndex + 1);
  }

  // 获取可重做的历史
  getRedoHistory(): HistoryAction[] {
    return this.history.slice(this.currentIndex + 1);
  }

  // 清空历史
  clear() {
    this.history = [];
    this.currentIndex = -1;
    this.notifyListeners();
  }

  // 跳转到指定历史位置
  async goTo(index: number): Promise<boolean> {
    if (index < 0 || index >= this.history.length) {
      return false;
    }

    while (this.currentIndex > index) {
      if (!(await this.undo())) {
        return false;
      }
    }

    while (this.currentIndex < index) {
      if (!(await this.redo())) {
        return false;
      }
    }

    return true;
  }

  // 添加监听器
  addListener(listener: (state: HistoryState) => void) {
    this.listeners.add(listener);
  }

  // 移除监听器
  removeListener(listener: (state: HistoryState) => void) {
    this.listeners.delete(listener);
  }

  // 通知监听器
  private notifyListeners() {
    const state = this.getState();
    this.listeners.forEach(listener => listener(state));
  }

  // 获取当前状态
  getState(): HistoryState {
    return {
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      currentIndex: this.currentIndex,
      historyLength: this.history.length,
      currentAction: this.getCurrentAction(),
      nextAction: this.getNextAction(),
    };
  }
}

export interface HistoryState {
  canUndo: boolean;
  canRedo: boolean;
  currentIndex: number;
  historyLength: number;
  currentAction: HistoryAction | null;
  nextAction: HistoryAction | null;
}

// 创建操作的辅助函数
export function createAction(
  type: string,
  description: string,
  data: unknown,
  undo: () => Promise<void>,
  redo: () => Promise<void>
): HistoryAction {
  return {
    id: `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type,
    description,
    data,
    timestamp: Date.now(),
    undo,
    redo,
  };
}

// 全局历史管理器实例
export const globalHistory = new HistoryManager();