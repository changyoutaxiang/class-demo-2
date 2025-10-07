'use client';

import { useState, useEffect } from 'react';
import { BackupManager, BackupMetadata} from '@/lib/backup/backup-manager';
import { AutoBackupScheduler, AutoBackupConfig } from '@/lib/backup/auto-backup';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Download,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Upload,
  Save,
  RefreshCw,
  Trash2,
  Clock,
  Database,
  Settings,
  Shield,
  AlertTriangle,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  CheckCircle,
  FileDown,
  FileUp
} from 'lucide-react';

export function BackupManagerUI() {
  const [backups, setBackups] = useState<BackupMetadata[]>([]);
  const [selectedBackup, setSelectedBackup] = useState<BackupMetadata | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [showRestoreDialog, setShowRestoreDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [autoBackupConfig, setAutoBackupConfig] = useState<AutoBackupConfig>({
    enabled: false,
    interval: 'daily',
    time: '02:00',
    maxBackups: 7,
  });
  const [lastBackupTime, setLastBackupTime] = useState<string | null>(null);
  const [nextBackupTime, setNextBackupTime] = useState<Date | null>(null);

  const backupManager = new BackupManager();
  const autoBackupScheduler = new AutoBackupScheduler();
  const { toast } = useToast();

  useEffect(() => {
    loadBackups();
    loadAutoBackupConfig();

    // 监听自动备份事件
    const handleAutoBackupComplete = () => {
      loadBackups();
      toast({
        title: '自动备份成功',
        description: '数据已自动备份',
      });
    };

    const handleAutoBackupError = () => {
      toast({
        title: '自动备份失败',
        description: '请检查设置并重试',
        variant: 'destructive',
      });
    };

    window.addEventListener('autoBackupComplete', handleAutoBackupComplete);
    window.addEventListener('autoBackupError', handleAutoBackupError);

    return () => {
      window.removeEventListener('autoBackupComplete', handleAutoBackupComplete);
      window.removeEventListener('autoBackupError', handleAutoBackupError);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadBackups = () => {
    const backupList = backupManager.getBackupList();
    setBackups(backupList.sort((a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ));
  };

  const loadAutoBackupConfig = () => {
    const config = JSON.parse(localStorage.getItem('auto_backup_config') || '{}');
    setAutoBackupConfig({
      enabled: config.enabled || false,
      interval: config.interval || 'daily',
      time: config.time || '02:00',
      dayOfWeek: config.dayOfWeek || 0,
      maxBackups: config.maxBackups || 7,
    });
    setLastBackupTime(autoBackupScheduler.getLastBackupTime());
    setNextBackupTime(autoBackupScheduler.getNextBackupTime());
  };

  const handleCreateBackup = async () => {
    setIsCreating(true);
    try {
      const backup = await backupManager.createBackup();
      await backupManager.saveToLocalStorage(backup);
      loadBackups();
      toast({
        title: '备份成功',
        description: `已创建备份：${backup.metadata.name}`,
      });
    } catch {
      toast({
        title: '备份失败',
        description: '创建备份时出错，请重试',
        variant: 'destructive',
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleExportBackup = async (backupId: string) => {
    const backup = backupManager.loadFromLocalStorage(backupId);
    if (backup) {
      backupManager.exportToFile(backup);
      toast({
        title: '导出成功',
        description: '备份文件已下载',
      });
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const backup = await backupManager.importFromFile(file);
      await backupManager.saveToLocalStorage(backup);
      loadBackups();
      toast({
        title: '导入成功',
        description: `已导入备份：${backup.metadata.name}`,
      });
    } catch {
      toast({
        title: '导入失败',
        description: '文件格式无效或损坏',
        variant: 'destructive',
      });
    }
  };

  const handleRestoreBackup = async () => {
    if (!selectedBackup) return;

    setIsRestoring(true);
    try {
      const backup = backupManager.loadFromLocalStorage(selectedBackup.id);
      if (backup) {
        await backupManager.restoreBackup(backup, { clearExisting: true });
        toast({
          title: '恢复成功',
          description: '数据已从备份恢复',
        });
        setShowRestoreDialog(false);
        // 刷新页面以显示恢复的数据
        setTimeout(() => window.location.reload(), 1000);
      }
    } catch {
      toast({
        title: '恢复失败',
        description: '恢复备份时出错，请重试',
        variant: 'destructive',
      });
    } finally {
      setIsRestoring(false);
    }
  };

  const handleDeleteBackup = () => {
    if (!selectedBackup) return;

    backupManager.deleteLocalBackup(selectedBackup.id);
    loadBackups();
    toast({
      title: '删除成功',
      description: '备份已删除',
    });
    setShowDeleteDialog(false);
    setSelectedBackup(null);
  };

  const handleAutoBackupConfigChange = (config: AutoBackupConfig) => {
    autoBackupScheduler.saveConfig(config);
    setAutoBackupConfig(config);
    setNextBackupTime(autoBackupScheduler.getNextBackupTime());
    toast({
      title: '设置已保存',
      description: config.enabled ? '自动备份已启用' : '自动备份已禁用',
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div className="space-y-6">
      {/* 操作按钮 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            onClick={handleCreateBackup}
            disabled={isCreating}
          >
            {isCreating ? (
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            立即备份
          </Button>

          <Button
            variant="outline"
            onClick={() => document.getElementById('import-backup')?.click()}
          >
            <FileUp className="w-4 h-4 mr-2" />
            导入备份
          </Button>
          <input
            id="import-backup"
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportBackup(file);
            }}
          />
        </div>

        <Button
          variant="outline"
          onClick={() => autoBackupScheduler.backupNow()}
        >
          <Clock className="w-4 h-4 mr-2" />
          立即执行自动备份
        </Button>
      </div>

      {/* 自动备份设置 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            自动备份设置
          </CardTitle>
          <CardDescription>配置自动备份计划，保护您的数据安全</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="auto-backup" className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                启用自动备份
              </Label>
              <Switch
                id="auto-backup"
                checked={autoBackupConfig.enabled}
                onCheckedChange={(enabled) =>
                  handleAutoBackupConfigChange({ ...autoBackupConfig, enabled })
                }
              />
            </div>

            {autoBackupConfig.enabled && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>备份频率</Label>
                    <Select
                      value={autoBackupConfig.interval}
                      onValueChange={(interval: any) =>
                        handleAutoBackupConfigChange({ ...autoBackupConfig, interval })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hourly">每小时</SelectItem>
                        <SelectItem value="daily">每天</SelectItem>
                        <SelectItem value="weekly">每周</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {autoBackupConfig.interval !== 'hourly' && (
                    <div>
                      <Label>备份时间</Label>
                      <Input
                        type="time"
                        value={autoBackupConfig.time}
                        onChange={(e) =>
                          handleAutoBackupConfigChange({ ...autoBackupConfig, time: e.target.value })
                        }
                      />
                    </div>
                  )}

                  {autoBackupConfig.interval === 'weekly' && (
                    <div>
                      <Label>星期</Label>
                      <Select
                        value={String(autoBackupConfig.dayOfWeek)}
                        onValueChange={(day) =>
                          handleAutoBackupConfigChange({ ...autoBackupConfig, dayOfWeek: Number(day) })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="0">周日</SelectItem>
                          <SelectItem value="1">周一</SelectItem>
                          <SelectItem value="2">周二</SelectItem>
                          <SelectItem value="3">周三</SelectItem>
                          <SelectItem value="4">周四</SelectItem>
                          <SelectItem value="5">周五</SelectItem>
                          <SelectItem value="6">周六</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div>
                    <Label>保留备份数</Label>
                    <Input
                      type="number"
                      min="1"
                      max="30"
                      value={autoBackupConfig.maxBackups}
                      onChange={(e) =>
                        handleAutoBackupConfigChange({
                          ...autoBackupConfig,
                          maxBackups: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>

                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  {lastBackupTime && (
                    <div>
                      上次备份：{format(new Date(lastBackupTime), 'yyyy-MM-dd HH:mm', { locale: zhCN })}
                    </div>
                  )}
                  {nextBackupTime && (
                    <div>
                      下次备份：{format(nextBackupTime, 'yyyy-MM-dd HH:mm', { locale: zhCN })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 备份列表 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="w-5 h-5" />
            备份列表
          </CardTitle>
          <CardDescription>管理您的数据备份</CardDescription>
        </CardHeader>
        <CardContent>
          {backups.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Database className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>暂无备份</p>
              <p className="text-sm mt-2">点击"立即备份"创建第一个备份</p>
            </div>
          ) : (
            <div className="space-y-2">
              {backups.map((backup: any) => (
                <div
                  key={backup.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium">{backup.name}</h4>
                      {backup.name.includes('自动备份') && (
                        <Badge variant="secondary">自动</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                      <span>{format(new Date(backup.createdAt), 'yyyy-MM-dd HH:mm:ss', { locale: zhCN })}</span>
                      <span>{backup.recordCount} 条记录</span>
                      <span>{formatFileSize(backup.size)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleExportBackup(backup.id)}
                    >
                      <FileDown className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedBackup(backup);
                        setShowRestoreDialog(true);
                      }}
                    >
                      <RefreshCw className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedBackup(backup);
                        setShowDeleteDialog(true);
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 恢复确认对话框 */}
      <Dialog open={showRestoreDialog} onOpenChange={setShowRestoreDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认恢复备份</DialogTitle>
            <DialogDescription>
              恢复备份将替换当前所有数据。此操作不可撤销。
            </DialogDescription>
          </DialogHeader>
          {selectedBackup && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                您将恢复备份：<strong>{selectedBackup.name}</strong>
                <br />
                创建时间：{format(new Date(selectedBackup.createdAt), 'yyyy-MM-dd HH:mm:ss', { locale: zhCN })}
                <br />
                包含 {selectedBackup.recordCount} 条记录
              </AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRestoreDialog(false)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={handleRestoreBackup}
              disabled={isRestoring}
            >
              {isRestoring ? (
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              确认恢复
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除确认对话框 */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除备份</DialogTitle>
            <DialogDescription>
              删除备份后将无法恢复，请确认操作。
            </DialogDescription>
          </DialogHeader>
          {selectedBackup && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                您将删除备份：<strong>{selectedBackup.name}</strong>
              </AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleDeleteBackup}>
              <Trash2 className="w-4 h-4 mr-2" />
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}