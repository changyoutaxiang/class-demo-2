/**
 * NotebookPanel - 笔记本关联面板组件
 *
 * 职责:
 * - 显示已关联的笔记本列表
 * - 提供添加/移除笔记本关联
 * - 支持跳转到笔记本详情
 */

'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  BookOpen,
  Plus,
  ExternalLink,
  X,
  Calendar,
  User,
} from 'lucide-react';
import { useState, memo, useCallback, useMemo } from 'react';

interface Notebook {
  id: string;
  title: string;
  created_at?: string;
  updated_at?: string;
  created_by?: string;
  tags?: string[] | null;
}

interface NotebookPanelProps {
  taskId: string;
  notebooks: Notebook[];
  onLinkNotebook?: (notebookId: string) => Promise<void>;
  onUnlinkNotebook?: (notebookId: string) => Promise<void>;
  onNavigateToNotebook?: (notebookId: string) => void;
}

export const NotebookPanel = memo(function NotebookPanel({
  taskId,
  notebooks,
  onLinkNotebook,
  onUnlinkNotebook,
  onNavigateToNotebook,
}: NotebookPanelProps) {
  const [isLinking, setIsLinking] = useState(false);
  const [selectedNotebookId, setSelectedNotebookId] = useState<string>('');

  // 使用 useCallback 缓存所有事件处理函数
  const handleLinkClick = useCallback(() => {
    setIsLinking(true);
  }, []);

  const handleCancelLink = useCallback(() => {
    setIsLinking(false);
    setSelectedNotebookId('');
  }, []);

  const handleConfirmLink = useCallback(async () => {
    if (selectedNotebookId && onLinkNotebook) {
      try {
        await onLinkNotebook(selectedNotebookId);
        setIsLinking(false);
        setSelectedNotebookId('');
      } catch (error) {
        console.error('Failed to link notebook:', error);
      }
    }
  }, [selectedNotebookId, onLinkNotebook]);

  const handleUnlink = useCallback(async (notebookId: string) => {
    if (onUnlinkNotebook && confirm('确定要取消关联这个笔记本吗？')) {
      try {
        await onUnlinkNotebook(notebookId);
      } catch (error) {
        console.error('Failed to unlink notebook:', error);
      }
    }
  }, [onUnlinkNotebook]);

  const handleNavigate = useCallback((notebookId: string) => {
    if (onNavigateToNotebook) {
      onNavigateToNotebook(notebookId);
    }
  }, [onNavigateToNotebook]);

  // 使用 useMemo 缓存笔记本列表渲染,避免每次都重新创建 JSX
  const notebookListItems = useMemo(() => {
    return notebooks.map((notebook) => (
      <div
        key={notebook.id}
        className="p-3 bg-gray-800 rounded-lg border border-gray-700 hover:border-gray-600 transition-colors"
      >
        <div className="flex items-start justify-between">
          {/* 笔记本信息 */}
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-medium text-gray-200 mb-1 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-400 flex-shrink-0" />
              <span className="truncate">{notebook.title}</span>
            </h4>

            {/* 元信息 */}
            <div className="flex items-center gap-3 text-xs text-gray-400">
              {notebook.updated_at && (
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {new Date(notebook.updated_at).toLocaleDateString('zh-CN')}
                </div>
              )}
              {notebook.created_by && (
                <div className="flex items-center gap-1">
                  <User className="h-3 w-3" />
                  {notebook.created_by.slice(0, 8)}
                </div>
              )}
            </div>

            {/* 标签 */}
            {notebook.tags && notebook.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {notebook.tags.map((tag, index) => (
                  <Badge
                    key={index}
                    variant="outline"
                    className="text-xs bg-gray-700 border-gray-600"
                  >
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* 操作按钮 */}
          <div className="flex items-center gap-1 ml-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleNavigate(notebook.id)}
              className="h-8 w-8 p-0"
              title="打开笔记本"
            >
              <ExternalLink className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleUnlink(notebook.id)}
              className="h-8 w-8 p-0 text-red-400 hover:text-red-300"
              title="取消关联"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    ));
  }, [notebooks, handleNavigate, handleUnlink]);

  return (
    <div className="py-4 border-b border-gray-700">
      {/* 标题栏和添加按钮 */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
          <BookOpen className="h-5 w-5" />
          关联笔记本 ({notebooks.length})
        </h3>
        <Button
          size="sm"
          variant="outline"
          onClick={handleLinkClick}
          disabled={isLinking}
          className="gap-2"
        >
          <Plus className="h-4 w-4" />
          添加笔记本
        </Button>
      </div>

      {/* 笔记本列表 */}
      <div className="space-y-2">
        {/* 添加笔记本表单 */}
        {isLinking && (
          <div className="p-3 bg-gray-800 rounded-lg border border-gray-700">
            <p className="text-sm text-gray-400 mb-2">选择要关联的笔记本</p>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="输入笔记本ID"
                value={selectedNotebookId}
                onChange={(e) => setSelectedNotebookId(e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100 text-sm"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleConfirmLink}>
                  确定
                </Button>
                <Button size="sm" variant="ghost" onClick={handleCancelLink}>
                  取消
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 已关联笔记本列表 */}
        {notebooks.length === 0 && !isLinking ? (
          <div className="text-center py-8 text-gray-500">
            <BookOpen className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>暂无关联笔记本</p>
            <p className="text-sm mt-1">点击上方按钮添加笔记本关联</p>
          </div>
        ) : (
          notebookListItems
        )}
      </div>

      {/* 提示信息 */}
      {notebooks.length > 0 && (
        <div className="mt-3 text-xs text-gray-500">
          <p>💡 提示: 点击笔记本可以查看详情，点击 × 取消关联</p>
        </div>
      )}
    </div>
  );
});
