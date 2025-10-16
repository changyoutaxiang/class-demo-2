'use client';

import { useState, useEffect } from 'react';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { X, RotateCcw, Loader2, Clock, User } from 'lucide-react';
import type { AIConfigHistory } from '@/types/ai-config';

interface ConfigHistoryProps {
  featureKey: string;
  onClose: () => void;
  onRestore: (restored: any) => void;
}

export function ConfigHistory({ featureKey, onClose, onRestore }: ConfigHistoryProps) {
  const [history, setHistory] = useState<AIConfigHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState<string | null>(null);

  useEffect(() => {
    loadHistory();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [featureKey]);

  const loadHistory = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/ai-config/features/${featureKey}/history?limit=50`);
      if (!response.ok) throw new Error('Failed to load history');

      const data = await response.json();
      setHistory((data as any).history || []);
    } catch (error) {
      console.error('Error loading history:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (versionAfter: number) => {
    if (!confirm(`确定要恢复到版本 ${versionAfter} 吗？这将创建一个新的配置版本。`)) {
      return;
    }

    try {
      setRestoring(versionAfter.toString());

      const response = await fetch(`/api/ai-config/features/${featureKey}/rollback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version_to_restore: versionAfter }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error((error as Error)?.message || 'Failed to restore version');
      }

      const data = await response.json();
      alert('✅ 配置已恢复成功！');
      onRestore((data as any).feature);
    } catch (error: unknown) {
      console.error('Error restoring version:', error);
      alert(`❌ 恢复失败: ${(error as Error).message}`);
    } finally {
      setRestoring(null);
    }
  };

  const getChangeTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      create: '创建',
      update: '更新',
      delete: '删除',
      rollback: '回滚',
    };
    return labels[type] || type;
  };

  const getChangeTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      create: 'bg-green-100 text-green-700',
      update: 'bg-blue-100 text-blue-700',
      delete: 'bg-red-100 text-red-700',
      rollback: 'bg-purple-100 text-purple-700',
    };
    return colors[type] || 'bg-gray-100 text-gray-700';
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">📜 配置历史</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
            </div>
          ) : history.length === 0 ? (
            <div className="text-center text-gray-500 py-12">
              <p>暂无历史记录</p>
            </div>
          ) : (
            <div className="space-y-4">
              {history.map((record, index) => (
                <div
                  key={record.id}
                  className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${getChangeTypeColor(record.change_type)}`}>
                          {getChangeTypeLabel(record.change_type)}
                        </span>
                        <span className="text-sm font-medium text-gray-900">
                          版本 {record.version_after}
                        </span>
                        {index === 0 && (
                          <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs font-medium">
                            当前版本
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-4 text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          <span>{formatDate(record.created_at)}</span>
                        </div>
                        {record.changed_by && (
                          <div className="flex items-center gap-1">
                            <User className="h-4 w-4" />
                            <span>{record.changed_by}</span>
                          </div>
                        )}
                      </div>

                      {record.change_reason && (
                        <p className="mt-2 text-sm text-gray-600">
                          原因: {record.change_reason}
                        </p>
                      )}
                    </div>

                    {index !== 0 && record.version_after && (
                      <button
                        onClick={() => handleRestore(record.version_after!)}
                        disabled={!!restoring}
                        className="ml-4 px-3 py-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 border border-blue-300 rounded hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {restoring === record.version_after.toString() ? (
                          <><Loader2 className="inline h-4 w-4 mr-1 animate-spin" />恢复中...</>
                        ) : (
                          <><RotateCcw className="inline h-4 w-4 mr-1" />恢复此版本</>
                        )}
                      </button>
                    )}
                  </div>

                  {record.new_config && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-sm text-gray-600 hover:text-gray-900">
                        查看配置详情
                      </summary>
                      <div className="mt-2 p-3 bg-gray-50 rounded border border-gray-200 max-h-64 overflow-auto">
                        <pre className="text-xs font-mono text-gray-800">
                          {JSON.stringify(record.new_config, null, 2)}
                        </pre>
                      </div>
                    </details>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}