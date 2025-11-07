/**
 * P2优化: 保存调度器
 * 
 * 功能：
 * 1. 合并短时间内的多次更新请求
 * 2. 避免频繁 API 调用
 * 3. 支持取消和立即执行
 */

export interface SaveSchedulerOptions<T> {
  /** 合并窗口时间（毫秒） */
  mergeWindow?: number;
  /** 实际保存函数 */
  onSave: (data: T) => void | Promise<void>;
  /** 保存前的回调 */
  onBeforeSave?: () => void;
  /** 保存后的回调 */
  onAfterSave?: () => void;
}

export class SaveScheduler<T extends Record<string, any>> {
  private pendingData: Partial<T> = {};
  private timer: NodeJS.Timeout | null = null;
  private readonly mergeWindow: number;
  private readonly onSave: (data: T) => void | Promise<void>;
  private readonly onBeforeSave?: () => void;
  private readonly onAfterSave?: () => void;
  private isSaving = false;

  constructor(options: SaveSchedulerOptions<T>) {
    this.mergeWindow = options.mergeWindow || 800;
    this.onSave = options.onSave;
    this.onBeforeSave = options.onBeforeSave;
    this.onAfterSave = options.onAfterSave;
  }

  /**
   * 调度一次保存
   * 如果在合并窗口内已有待保存数据，则合并
   */
  schedule(data: Partial<T>) {
    // 合并数据
    this.pendingData = { ...this.pendingData, ...data };

    // 清除之前的定时器
    if (this.timer) {
      clearTimeout(this.timer);
    }

    // 设置新的定时器
    this.timer = setTimeout(() => {
      this.flush();
    }, this.mergeWindow);
  }

  /**
   * 立即执行保存（不等待合并窗口）
   */
  async flush() {
    if (this.isSaving || Object.keys(this.pendingData).length === 0) {
      return;
    }

    // 清除定时器
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    // 标记正在保存
    this.isSaving = true;

    try {
      // 保存前回调
      this.onBeforeSave?.();

      // 执行保存
      const dataToSave = { ...this.pendingData } as T;
      await this.onSave(dataToSave);

      // 清空待保存数据
      this.pendingData = {};

      // 保存后回调
      this.onAfterSave?.();
    } finally {
      this.isSaving = false;
    }
  }

  /**
   * 取消待保存的更新
   */
  cancel() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pendingData = {};
  }

  /**
   * 检查是否有待保存的数据
   */
  hasPending(): boolean {
    return Object.keys(this.pendingData).length > 0;
  }

  /**
   * 获取待保存的数据
   */
  getPending(): Partial<T> {
    return { ...this.pendingData };
  }

  /**
   * 清理资源
   */
  dispose() {
    this.cancel();
  }
}
