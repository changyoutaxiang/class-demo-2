import { supabase } from '@/lib/supabase/client';
import { format } from 'date-fns';

export interface BackupMetadata {
  id: string;
  name: string;
  createdAt: string;
  size: number;
  tables: string[];
  recordCount: number;
  version: string;
}

export interface BackupData {
  metadata: BackupMetadata;
  data: {
    project_groups: any[];
    projects: any[];
    tasks: any[];
    subtasks: any[];
    subtask_dependencies: any[];
    tags: any[];
    attachments: any[];
    time_entries: any[];
  };
}

export class BackupManager {
  // ✅ 使用统一的浏览器客户端实例
  private supabase = supabase;

  // 创建备份
  async createBackup(name?: string): Promise<BackupData> {
    try {
      // 获取所有数据
      const [
        projectGroups,
        projects,
        tasks,
        subtasks,
        dependencies,
        tags,
        attachments,
        timeEntries
      ] = await Promise.all([
        this.supabase.from('project_groups').select('*'),
        this.supabase.from('projects').select('*'),
        this.supabase.from('tasks').select('*'),
        this.supabase.from('subtasks').select('*'),
        this.supabase.from('subtask_dependencies').select('*'),
        this.supabase.from('tags').select('*'),
        this.supabase.from('attachments').select('*'),
        this.supabase.from('time_entries').select('*'),
      ]);

      // 检查错误
      const results = [
        projectGroups,
        projects,
        tasks,
        subtasks,
        dependencies,
        tags,
        attachments,
        timeEntries
      ];

      for (const result of results) {
        if (result.error) {
          throw result.error;
        }
      }

      // 计算总记录数
      const recordCount = results.reduce((acc, result) => acc + (result.data?.length || 0), 0);

      // 创建备份数据
      const backup: BackupData = {
        metadata: {
          id: `backup_${Date.now()}`,
          name: name || `备份_${format(new Date(), 'yyyy-MM-dd_HH-mm-ss')}`,
          createdAt: new Date().toISOString(),
          size: JSON.stringify(results).length,
          tables: [
            'project_groups',
            'projects',
            'tasks',
            'subtasks',
            'subtask_dependencies',
            'tags',
            'attachments',
            'time_entries'
          ],
          recordCount,
          version: '1.0.0'
        },
        data: {
          project_groups: projectGroups.data || [],
          projects: projects.data || [],
          tasks: tasks.data || [],
          subtasks: subtasks.data || [],
          subtask_dependencies: dependencies.data || [],
          tags: tags.data || [],
          attachments: attachments.data || [],
          time_entries: timeEntries.data || [],
        }
      };

      return backup;
    } catch (error) {
      console.error('备份失败:', error);
      throw new Error('创建备份失败');
    }
  }

  // 恢复备份
  async restoreBackup(backup: BackupData, options?: { clearExisting?: boolean }): Promise<void> {
    try {
      if (options?.clearExisting) {
        // 清除现有数据（按依赖顺序删除）
        await this.clearAllData();
      }

      // ✅ 按依赖顺序恢复数据 - 使用 as const 保留字面量类型
      const restoreOrder = [
        { table: 'project_groups' as const, data: backup.data.project_groups },
        { table: 'projects' as const, data: backup.data.projects },
        { table: 'tasks' as const, data: backup.data.tasks },
        { table: 'subtasks' as const, data: backup.data.subtasks },
        { table: 'subtask_dependencies' as const, data: backup.data.subtask_dependencies },
        { table: 'tags' as const, data: backup.data.tags },
        { table: 'attachments' as const, data: backup.data.attachments },
        { table: 'time_entries' as const, data: backup.data.time_entries },
      ];

      for (const { table, data } of restoreOrder) {
        if (data && data.length > 0) {
          // 分批插入，避免一次性插入太多数据
          const batchSize = 100;
          for (let i = 0; i < data.length; i += batchSize) {
            const batch = data.slice(i, i + batchSize);
            const { error } = await this.supabase.from(table).insert(batch as any);
            if (error) {
              console.error(`恢复表 ${table} 失败:`, error);
              throw error;
            }
          }
        }
      }
    } catch (error) {
      console.error('恢复失败:', error);
      throw new Error('恢复备份失败');
    }
  }

  // 清除所有数据
  private async clearAllData(): Promise<void> {
    try {
      // 按依赖顺序删除数据
      // ✅ 使用 as const 保留字面量类型
      const tables = [
        'time_entries',
        'attachments',
        'tags',
        'subtask_dependencies',
        'subtasks',
        'tasks',
        'projects',
        'project_groups'
      ] as const;

      for (const table of tables) {
        const { error } = await this.supabase.from(table).delete().neq('id', '00000000-0000-0000-0000-000000000000');
        if (error) {
          console.error(`清除表 ${table} 失败:`, error);
          // 继续清除其他表
        }
      }
    } catch (error) {
      console.error('清除数据失败:', error);
      throw error;
    }
  }

  // 导出备份到文件
  exportToFile(backup: BackupData): void {
    const dataStr = JSON.stringify(backup, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `${backup.metadata.name}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // 从文件导入备份
  async importFromFile(file: File): Promise<BackupData> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (e) => {
        try {
          const backup = JSON.parse(e.target?.result as string) as BackupData;

          // 验证备份格式
          if (!backup.metadata || !backup.data) {
            throw new Error('无效的备份文件格式');
          }

          resolve(backup);
        } catch (error) {
          reject(new Error('解析备份文件失败'));
        }
      };

      reader.onerror = () => {
        reject(new Error('读取文件失败'));
      };

      reader.readAsText(file);
    });
  }

  // 获取备份列表（从localStorage）
  getBackupList(): BackupMetadata[] {
    try {
      const backups = localStorage.getItem('backups_metadata');
      return backups ? JSON.parse(backups) : [];
    } catch {
      return [];
    }
  }

  // 保存备份到localStorage
  async saveToLocalStorage(backup: BackupData): Promise<void> {
    try {
      // 保存备份数据
      localStorage.setItem(`backup_${backup.metadata.id}`, JSON.stringify(backup));

      // 更新备份列表
      const backups = this.getBackupList();
      backups.push(backup.metadata);

      // 限制最多保存10个备份
      if (backups.length > 10) {
        const oldestBackup = backups.shift();
        if (oldestBackup) {
          localStorage.removeItem(`backup_${oldestBackup.id}`);
        }
      }

      localStorage.setItem('backups_metadata', JSON.stringify(backups));
    } catch (error) {
      console.error('保存备份到本地失败:', error);
      throw new Error('保存备份失败，可能超出存储限制');
    }
  }

  // 从localStorage加载备份
  loadFromLocalStorage(backupId: string): BackupData | null {
    try {
      const backupStr = localStorage.getItem(`backup_${backupId}`);
      return backupStr ? JSON.parse(backupStr) : null;
    } catch {
      return null;
    }
  }

  // 删除本地备份
  deleteLocalBackup(backupId: string): void {
    // 删除备份数据
    localStorage.removeItem(`backup_${backupId}`);

    // 更新备份列表
    const backups = this.getBackupList();
    const updatedBackups = backups.filter(b => b.id !== backupId);
    localStorage.setItem('backups_metadata', JSON.stringify(updatedBackups));
  }
}