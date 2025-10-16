/**
 * HistoryDrawer - 配置历史版本抽屉
 * 展示配置的历史版本和变更记录
 */

'use client';

import { useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/lazy-sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  History,
  RotateCcw,
  Eye,
  Calendar,
  User,
  GitBranch,
  AlertCircle,
} from 'lucide-react';
import type { AIConfigHistoryRecord } from '@/types/ai-config';
import { useHistory, useRollback } from '@/lib/ai-config/query-hooks';
import { LoadingSkeleton, QueryErrorDisplay } from './error-boundary';
import { useToast } from '@/hooks/use-toast';
import { ConfigDiff } from './config-diff';

interface HistoryDrawerProps {
  featureKey: string;
  isOpen: boolean;
  onClose: () => void;
  onRollback?: (version: number) => void;
}

/**
 * 历史版本抽屉组件
 */
export function HistoryDrawer({
  featureKey,
  isOpen,
  onClose,
  onRollback,
}: HistoryDrawerProps) {
  const { toast } = useToast();
  const [selectedHistory, setSelectedHistory] =
    useState<AIConfigHistoryRecord | null>(null);
  const [showDiff, setShowDiff] = useState(false);

  const {
    data: history,
    isLoading,
    error,
    refetch,
  } = useHistory(featureKey, { enabled: isOpen });

  const rollbackMutation = useRollback();

  // 处理回滚
  const handleRollback = async (record: AIConfigHistoryRecord) => {
    if (!record.version_after) return;

    try {
      await rollbackMutation.mutateAsync({
        featureKey,
        versionNumber: record.version_after,
        reason: '手动回滚到历史版本',
      });

      toast({
        title: '回滚成功',
        description: `已回滚到版本 v${record.version_after}`,
      });

      onRollback?.(record.version_after);
      onClose();
    } catch (error) {
      console.error('Rollback failed:', error);
      toast({
        title: '回滚失败',
        description: error instanceof Error ? error.message : '未知错误',
        variant: 'destructive',
      });
    }
  };

  // 查看详情
  const handleViewDetails = (record: AIConfigHistoryRecord) => {
    setSelectedHistory(record);
    setShowDiff(true);
  };

  // 获取变更类型标签
  const getChangeTypeBadge = (type: string) => {
    switch (type) {
      case 'create':
        return (
          <Badge variant="default" className="gap-1">
            <GitBranch className="h-3 w-3" />
            创建
          </Badge>
        );
      case 'update':
        return (
          <Badge variant="secondary" className="gap-1">
            <History className="h-3 w-3" />
            更新
          </Badge>
        );
      case 'rollback':
        return (
          <Badge variant="outline" className="gap-1">
            <RotateCcw className="h-3 w-3" />
            回滚
          </Badge>
        );
      case 'delete':
        return (
          <Badge variant="destructive" className="gap-1">
            <AlertCircle className="h-3 w-3" />
            删除
          </Badge>
        );
      default:
        return <Badge>{type}</Badge>;
    }
  };

  return (
    <>
      <Sheet open={isOpen} onOpenChange={onClose}>
        <SheetContent side="right" className="w-full sm:w-[600px] sm:max-w-none">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              配置历史
            </SheetTitle>
            <SheetDescription>
              查看配置的历史版本和变更记录
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6">
            {isLoading ? (
              <LoadingSkeleton count={5} height="h-20" />
            ) : error ? (
              <QueryErrorDisplay
                error={error}
                title="加载历史记录失败"
                onRetry={() => refetch()}
              />
            ) : !history || history.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <History className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-sm text-muted-foreground">
                  暂无历史记录
                </p>
              </div>
            ) : (
              <ScrollArea className="h-[calc(100vh-180px)]">
                <div className="space-y-4 pr-4">
                  {history.map((record) => (
                    <div
                      key={record.id}
                      className="rounded-lg border border-gray-200 dark:border-gray-800 p-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                    >
                      {/* 头部:版本和类型 */}
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          {getChangeTypeBadge(record.change_type)}
                          {record.version_after !== null && (
                            <Badge variant="outline" className="font-mono">
                              v{record.version_after}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewDetails(record)}
                            className="gap-1"
                          >
                            <Eye className="h-3 w-3" />
                            详情
                          </Button>
                          {record.change_type !== 'delete' &&
                            record.version_after !== null && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleRollback(record)}
                                disabled={rollbackMutation.isPending}
                                className="gap-1"
                              >
                                <RotateCcw className="h-3 w-3" />
                                回滚
                              </Button>
                            )}
                        </div>
                      </div>

                      {/* 变更原因 */}
                      {record.change_reason && (
                        <p className="text-sm mb-2">
                          {record.change_reason}
                        </p>
                      )}

                      {/* 元信息 */}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(record.created_at).toLocaleString('zh-CN')}
                        </div>
                        {record.changed_by && (
                          <div className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {record.changed_by}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Diff 对比弹窗 */}
      {selectedHistory && showDiff && (
        <ConfigDiff
          isOpen={showDiff}
          onClose={() => {
            setShowDiff(false);
            setSelectedHistory(null);
          }}
          oldConfig={selectedHistory.old_config}
          newConfig={selectedHistory.new_config}
          version={selectedHistory.version_after || 0}
        />
      )}
    </>
  );
}
