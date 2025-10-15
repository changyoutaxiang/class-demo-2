/**
 * ConfigDiff - 配置差异对比组件
 * 展示新旧配置之间的差异
 */

'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Minus, ArrowRight } from 'lucide-react';

interface ConfigDiffProps {
  isOpen: boolean;
  onClose: () => void;
  oldConfig: Record<string, unknown> | null;
  newConfig: Record<string, unknown>;
  version: number;
}

/**
 * 配置差异对比组件
 */
export function ConfigDiff({
  isOpen,
  onClose,
  oldConfig,
  newConfig,
  version,
}: ConfigDiffProps) {
  // 计算差异
  const getDiff = () => {
    if (!oldConfig) {
      // 如果没有旧配置,所有字段都是新增
      return Object.keys(newConfig).map((key) => ({
        key,
        type: 'added' as const,
        newValue: newConfig[key],
      }));
    }

    const diff: Array<{
      key: string;
      type: 'added' | 'removed' | 'changed';
      oldValue?: unknown;
      newValue?: unknown;
    }> = [];

    // 检查所有新配置的键
    Object.keys(newConfig).forEach((key) => {
      if (!(key in oldConfig)) {
        diff.push({ key, type: 'added', newValue: newConfig[key] });
      } else if (
        JSON.stringify(oldConfig[key]) !== JSON.stringify(newConfig[key])
      ) {
        diff.push({
          key,
          type: 'changed',
          oldValue: oldConfig[key],
          newValue: newConfig[key],
        });
      }
    });

    // 检查被移除的键
    Object.keys(oldConfig).forEach((key) => {
      if (!(key in newConfig)) {
        diff.push({ key, type: 'removed', oldValue: oldConfig[key] });
      }
    });

    return diff;
  };

  const differences = getDiff();

  // 格式化值
  const formatValue = (value: unknown): string => {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  };

  // 获取字段显示名称
  const getFieldLabel = (key: string): string => {
    const labels: Record<string, string> = {
      selected_model_id: '主模型',
      fallback_model_id: '备用模型',
      system_prompt: '系统提示词',
      user_prompt_template: '用户提示词模板',
      temperature: '温度',
      max_tokens: '最大 Token 数',
      timeout_ms: '超时时间',
      is_enabled: '启用状态',
      allow_user_override: '允许用户覆盖',
    };
    return labels[key] || key;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            配置差异对比
            <Badge variant="outline" className="font-mono">
              v{version}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            查看此版本相对于上一版本的变更
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="h-[500px] mt-4">
          {differences.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-center">
              <p className="text-sm text-muted-foreground">
                无变更
              </p>
            </div>
          ) : (
            <div className="space-y-4 pr-4">
              {differences.map((diff, index) => (
                <div
                  key={index}
                  className={`rounded-lg border p-4 ${
                    diff.type === 'added'
                      ? 'border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20'
                      : diff.type === 'removed'
                      ? 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20'
                      : 'border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-900/20'
                  }`}
                >
                  {/* 字段名和类型 */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">
                        {getFieldLabel(diff.key)}
                      </span>
                      <code className="text-xs bg-gray-200 dark:bg-gray-700 px-2 py-0.5 rounded">
                        {diff.key}
                      </code>
                    </div>
                    {diff.type === 'added' && (
                      <Badge variant="default" className="gap-1 bg-green-600">
                        <Plus className="h-3 w-3" />
                        新增
                      </Badge>
                    )}
                    {diff.type === 'removed' && (
                      <Badge variant="destructive" className="gap-1">
                        <Minus className="h-3 w-3" />
                        移除
                      </Badge>
                    )}
                    {diff.type === 'changed' && (
                      <Badge
                        variant="secondary"
                        className="gap-1 bg-yellow-600 text-white"
                      >
                        <ArrowRight className="h-3 w-3" />
                        变更
                      </Badge>
                    )}
                  </div>

                  {/* 值对比 */}
                  <div className="space-y-2">
                    {diff.type === 'changed' && (
                      <div className="grid grid-cols-2 gap-4">
                        {/* 旧值 */}
                        <div>
                          <div className="text-xs text-muted-foreground mb-1">
                            旧值
                          </div>
                          <div className="rounded bg-red-100 dark:bg-red-950 p-2">
                            <pre className="text-xs font-mono whitespace-pre-wrap">
                              {formatValue(diff.oldValue)}
                            </pre>
                          </div>
                        </div>

                        {/* 新值 */}
                        <div>
                          <div className="text-xs text-muted-foreground mb-1">
                            新值
                          </div>
                          <div className="rounded bg-green-100 dark:bg-green-950 p-2">
                            <pre className="text-xs font-mono whitespace-pre-wrap">
                              {formatValue(diff.newValue)}
                            </pre>
                          </div>
                        </div>
                      </div>
                    )}

                    {diff.type === 'added' && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">
                          新增值
                        </div>
                        <div className="rounded bg-green-100 dark:bg-green-950 p-2">
                          <pre className="text-xs font-mono whitespace-pre-wrap">
                            {formatValue(diff.newValue)}
                          </pre>
                        </div>
                      </div>
                    )}

                    {diff.type === 'removed' && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">
                          移除值
                        </div>
                        <div className="rounded bg-red-100 dark:bg-red-950 p-2">
                          <pre className="text-xs font-mono whitespace-pre-wrap">
                            {formatValue(diff.oldValue)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
