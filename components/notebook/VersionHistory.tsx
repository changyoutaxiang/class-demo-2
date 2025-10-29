'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Card,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { NotebookVersion } from '@/types/notebook';
import { History, RotateCcw, FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useTimezone } from '@/lib/hooks/useTimezone';

interface VersionHistoryProps {
  notebookId: string;
  currentVersion?: number;
  onRestore?: () => void;
}

export function VersionHistory({
  notebookId,
  currentVersion = 1,
  onRestore,
}: VersionHistoryProps) {
  const { formatters } = useTimezone();
  const [isOpen, setIsOpen] = useState(false);
  const [versions, setVersions] = useState<NotebookVersion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<NotebookVersion | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchVersions();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, notebookId]);

  const fetchVersions = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/notebooks/${notebookId}/versions`);
      if (!response.ok) throw new Error('Failed to fetch versions');
      const data = await response.json();
      setVersions(data);
    } catch (error) {
      toast.error('获取版本历史失败');
      console.error('Error fetching versions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRestore = useCallback(async (version: NotebookVersion) => {
    if (!confirm(`确定要恢复到版本 ${version.version} 吗？当前内容将被保存为新的版本。`)) {
      return;
    }

    setIsRestoring(true);
    try {
      const response = await fetch(
        `/api/notebooks/${notebookId}/versions/${version.id}/restore`,
        {
          method: 'POST',
        }
      );

      if (!response.ok) throw new Error('Failed to restore version');

      toast.success(`成功恢复到版本 ${version.version}`);
      setIsOpen(false);
      onRestore?.();
    } catch (error) {
      toast.error('恢复版本失败');
      console.error('Error restoring version:', error);
    } finally {
      setIsRestoring(false);
    }
  }, [notebookId, onRestore]);

  const createSnapshot = async () => {
    const summary = prompt('请输入版本说明（可选）：');

    try {
      const response = await fetch(`/api/notebooks/${notebookId}/versions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ change_summary: summary || '手动创建的快照' }),
      });

      if (!response.ok) throw new Error('Failed to create snapshot');

      toast.success('版本快照创建成功');
      fetchVersions();
    } catch (error) {
      toast.error('创建快照失败');
      console.error('Error creating snapshot:', error);
    }
  };

  // ✅ 修复无限循环: 创建稳定的事件处理器
  const handleOpenDialog = useCallback(() => {
    setIsOpen(true);
  }, []);

  const handleRestoreSelected = useCallback(() => {
    if (selectedVersion) {
      handleRestore(selectedVersion);
    }
  }, [selectedVersion, handleRestore]);

  // 为版本列表项创建 Map
  const versionClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    versions.forEach((version) => {
      handlers.set(version.id, () => setSelectedVersion(version));
    });
    return handlers;
  }, [versions]);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={handleOpenDialog}
        className="gap-2"
      >
        <History className="h-4 w-4" />
        版本历史
        <Badge variant="secondary" className="ml-1">
          v{currentVersion}
        </Badge>
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-4xl h-[80vh]">
          <DialogHeader>
            <DialogTitle>版本历史</DialogTitle>
            <DialogDescription>
              查看和管理记事本的历史版本
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-4 h-full">
            {/* 版本列表 */}
            <div className="w-1/3 space-y-2">
              <div className="flex justify-between items-center mb-2">
                <h3 className="font-semibold">版本列表</h3>
                <Button size="sm" variant="outline" onClick={createSnapshot}>
                  创建快照
                </Button>
              </div>
              
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <ScrollArea className="h-[calc(100%-3rem)]">
                  <div className="space-y-2">
                    {versions.map((version: any) => (
                      <Card
                        key={version.id}
                        className={`cursor-pointer transition-colors ${
                          selectedVersion?.id === version.id
                            ? 'border-primary bg-accent'
                            : 'hover:bg-accent/50'
                        }`}
                        onClick={versionClickHandlers.get(version.id)}
                      >
                        <CardHeader className="p-3">
                          <div className="flex items-center justify-between">
                            <Badge variant="outline">v{version.version}</Badge>
                            {version.version === currentVersion && (
                              <Badge variant="default" className="text-xs">
                                当前
                              </Badge>
                            )}
                          </div>
                          <CardDescription className="text-xs mt-1">
                            {formatters.formatDateTime(version.created_at)}
                          </CardDescription>
                          {version.change_summary && (
                            <p className="text-xs text-muted-foreground mt-1">
                              {version.change_summary}
                            </p>
                          )}
                        </CardHeader>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>

            {/* 版本详情 */}
            <div className="flex-1 border-l pl-4">
              {selectedVersion ? (
                <div className="h-full flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-semibold">{selectedVersion.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        版本 {selectedVersion.version} ·{' '}
                        {formatters.formatDateTime(selectedVersion.created_at)}
                      </p>
                    </div>
                    {selectedVersion.version !== currentVersion && (
                      <Button
                        size="sm"
                        onClick={handleRestoreSelected}
                        disabled={isRestoring}
                      >
                        {isRestoring ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <RotateCcw className="mr-2 h-4 w-4" />
                        )}
                        恢复此版本
                      </Button>
                    )}
                  </div>

                  <ScrollArea className="flex-1 border rounded-lg p-4 bg-muted/30">
                    <pre className="whitespace-pre-wrap font-mono text-sm">
                      {selectedVersion.content || '（空内容）'}
                    </pre>
                  </ScrollArea>
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>选择一个版本查看详情</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}