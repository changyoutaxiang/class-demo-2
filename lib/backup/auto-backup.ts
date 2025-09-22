import { BackupManager } from './backup-manager';

export interface AutoBackupConfig {
  enabled: boolean;
  interval: 'hourly' | 'daily' | 'weekly';
  time?: string; // HH:mm format for daily backups
  dayOfWeek?: number; // 0-6 for weekly backups (0 = Sunday)
  maxBackups: number;
}

export class AutoBackupScheduler {
  private backupManager: BackupManager;
  private intervalId: NodeJS.Timeout | null = null;
  private config: AutoBackupConfig;

  constructor() {
    this.backupManager = new BackupManager();
    this.config = this.loadConfig();
  }

  // 加载配置
  private loadConfig(): AutoBackupConfig {
    const stored = localStorage.getItem('auto_backup_config');
    if (stored) {
      return JSON.parse(stored);
    }

    // 默认配置
    return {
      enabled: false,
      interval: 'daily',
      time: '02:00',
      maxBackups: 7,
    };
  }

  // 保存配置
  saveConfig(config: AutoBackupConfig): void {
    this.config = config;
    localStorage.setItem('auto_backup_config', JSON.stringify(config));

    // 重新启动调度
    if (config.enabled) {
      this.start();
    } else {
      this.stop();
    }
  }

  // 启动自动备份
  start(): void {
    this.stop(); // 先停止现有调度

    if (!this.config.enabled) {
      return;
    }

    switch (this.config.interval) {
      case 'hourly':
        this.scheduleHourly();
        break;
      case 'daily':
        this.scheduleDaily();
        break;
      case 'weekly':
        this.scheduleWeekly();
        break;
    }
  }

  // 停止自动备份
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  // 每小时备份
  private scheduleHourly(): void {
    this.performBackup(); // 立即执行一次
    this.intervalId = setInterval(() => {
      this.performBackup();
    }, 60 * 60 * 1000); // 每小时
  }

  // 每日备份
  private scheduleDaily(): void {
    const checkAndBackup = () => {
      const now = new Date();
      const [targetHour, targetMinute] = (this.config.time || '02:00').split(':').map(Number);

      if (now.getHours() === targetHour && now.getMinutes() === targetMinute) {
        this.performBackup();
      }
    };

    checkAndBackup(); // 立即检查一次
    this.intervalId = setInterval(checkAndBackup, 60 * 1000); // 每分钟检查
  }

  // 每周备份
  private scheduleWeekly(): void {
    const checkAndBackup = () => {
      const now = new Date();
      const [targetHour, targetMinute] = (this.config.time || '02:00').split(':').map(Number);

      if (
        now.getDay() === (this.config.dayOfWeek || 0) &&
        now.getHours() === targetHour &&
        now.getMinutes() === targetMinute
      ) {
        this.performBackup();
      }
    };

    checkAndBackup(); // 立即检查一次
    this.intervalId = setInterval(checkAndBackup, 60 * 1000); // 每分钟检查
  }

  // 执行备份
  private async performBackup(): Promise<void> {
    try {
      const backup = await this.backupManager.createBackup(
        `自动备份_${new Date().toISOString().split('T')[0]}`
      );

      await this.backupManager.saveToLocalStorage(backup);

      // 清理旧备份
      this.cleanupOldBackups();

      // 记录最后备份时间
      localStorage.setItem('last_auto_backup', new Date().toISOString());

      // 触发备份成功事件
      window.dispatchEvent(new CustomEvent('autoBackupComplete', { detail: backup }));
    } catch (error) {
      console.error('自动备份失败:', error);

      // 触发备份失败事件
      window.dispatchEvent(new CustomEvent('autoBackupError', { detail: error }));
    }
  }

  // 清理旧备份
  private cleanupOldBackups(): void {
    const backups = this.backupManager.getBackupList();

    // 过滤出自动备份
    const autoBackups = backups
      .filter(b => b.name.includes('自动备份'))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // 删除超出限制的备份
    while (autoBackups.length > this.config.maxBackups) {
      const oldBackup = autoBackups.pop();
      if (oldBackup) {
        this.backupManager.deleteLocalBackup(oldBackup.id);
      }
    }
  }

  // 获取最后备份时间
  getLastBackupTime(): string | null {
    return localStorage.getItem('last_auto_backup');
  }

  // 获取下次备份时间
  getNextBackupTime(): Date | null {
    if (!this.config.enabled) {
      return null;
    }

    const now = new Date();

    switch (this.config.interval) {
      case 'hourly':
        const nextHour = new Date(now);
        nextHour.setHours(nextHour.getHours() + 1);
        nextHour.setMinutes(0);
        nextHour.setSeconds(0);
        return nextHour;

      case 'daily':
        const [hour, minute] = (this.config.time || '02:00').split(':').map(Number);
        const nextDay = new Date(now);
        nextDay.setHours(hour, minute, 0, 0);
        if (nextDay <= now) {
          nextDay.setDate(nextDay.getDate() + 1);
        }
        return nextDay;

      case 'weekly':
        const targetDay = this.config.dayOfWeek || 0;
        const [weekHour, weekMinute] = (this.config.time || '02:00').split(':').map(Number);
        const nextWeek = new Date(now);

        // 计算到目标星期几的天数
        let daysUntilTarget = targetDay - now.getDay();
        if (daysUntilTarget < 0) {
          daysUntilTarget += 7;
        } else if (daysUntilTarget === 0) {
          // 如果是同一天，检查时间
          const targetTime = new Date(now);
          targetTime.setHours(weekHour, weekMinute, 0, 0);
          if (targetTime <= now) {
            daysUntilTarget = 7;
          }
        }

        nextWeek.setDate(nextWeek.getDate() + daysUntilTarget);
        nextWeek.setHours(weekHour, weekMinute, 0, 0);
        return nextWeek;

      default:
        return null;
    }
  }

  // 立即执行备份
  async backupNow(): Promise<void> {
    await this.performBackup();
  }
}