'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Star, Trash2, Archive, ArchiveRestore } from 'lucide-react';
import { debounce } from 'lodash-es';
import { Button } from '@/components/ui/button';
import { TiptapEditor } from '@/components/notebook/TiptapEditor';
import { EditorToolbar } from '@/components/notebook/EditorToolbar';
import { useNotebookStore } from '@/store/notebookStore';
import { cn } from '@/lib/utils';
import type { Editor } from '@tiptap/react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface NotebookEditorProps {
  notebookId: string | null;
  onNotebookDeleted?: () => void;
  onNotebookArchived?: () => void;
  /** 是否处于专注模式 */
  isFocusMode?: boolean;
}

export function NotebookEditor({ notebookId, onNotebookDeleted, onNotebookArchived, isFocusMode = false }: NotebookEditorProps) {
  const { notebooks, currentNotebook: storeCurrentNotebook, updateNotebook, deleteNotebook } = useNotebookStore();
  const [isSaving, setIsSaving] = useState(false);
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isTogglingFavorite, setIsTogglingFavorite] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const isMountedRef = useRef(true);

  // 优化 currentNotebook 计算，避免每次渲染都重新计算
  const currentNotebook = useMemo(() => {
    return (storeCurrentNotebook && storeCurrentNotebook.id === notebookId)
      ? storeCurrentNotebook
      : notebooks.find((nb) => nb.id === notebookId);
  }, [storeCurrentNotebook, notebookId, notebooks]);

  // 组件卸载时标记
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // 当笔记标题为"未命名笔记"时自动聚焦并选中文字
  useEffect(() => {
    if (currentNotebook?.title === '未命名笔记' && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [currentNotebook?.id, currentNotebook?.title]);

  // 页面卸载时强制保存
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!editorInstance || !currentNotebook) return;

      try {
        const storage = editorInstance.storage as Record<string, any>;
        const markdownHelper = storage.markdown;
        const currentContent = markdownHelper?.getMarkdown?.() || editorInstance.getText();
        const originalContent = currentNotebook.content || '';

        if (currentContent !== originalContent) {
          e.preventDefault();
          e.returnValue = '您有未保存的更改，确定要离开吗？';
          return e.returnValue;
        }
      } catch (error) {
        console.warn('检查未保存内容时出错:', error);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && editorInstance && currentNotebook && isMountedRef.current) {
        try {
          const storage = editorInstance.storage as Record<string, any>;
          const markdownHelper = storage.markdown;
          const markdown = markdownHelper?.getMarkdown?.() || editorInstance.getText();

          // 检查组件是否仍然挂载
          if (isMountedRef.current) {
            updateNotebook(currentNotebook.id, { content: markdown }).catch((error) => {
              if (isMountedRef.current) {
                console.error('页面隐藏时保存失败:', error);
              }
            });
          }
        } catch (error) {
          console.error('页面隐藏时保存失败:', error);
        }
      }
    };

    // 添加事件监听器
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // 清理函数
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);

      // 组件卸载时，同步保存所有内容（避免异步操作）
      if (editorInstance && currentNotebook && titleInputRef.current) {
        try {
          const storage = editorInstance.storage as Record<string, any>;
          const markdownHelper = storage.markdown;
          const markdown = markdownHelper?.getMarkdown?.() || editorInstance.getText();

          // 同步保存标题（如果输入框存在）
          const title = titleInputRef.current.value.trim();
          const hasChanges = markdown !== currentNotebook.content ||
                           (title && title !== currentNotebook.title);

          if (hasChanges && isMountedRef.current) {
            // 使用同步的方式保存，避免组件卸载后的异步操作
            const updates: Partial<typeof currentNotebook> = {};
            if (markdown !== currentNotebook.content) {
              updates.content = markdown;
            }
            if (title && title !== currentNotebook.title) {
              updates.title = title;
            }

            // 这里我们不等待异步操作完成，只是触发保存
            updateNotebook(currentNotebook.id, updates as any).catch(() => {
              // 静默失败，因为组件即将卸载
            });
          }
        } catch (error) {
          console.error('组件卸载时保存失败:', error);
        }
      }
    };
  }, [editorInstance, currentNotebook, updateNotebook]);

  const handleContentChange = async (markdown: string) => {
    if (!notebookId || !isMountedRef.current) return;

    setIsSaving(true);
    try {
      await updateNotebook(notebookId, {
        content: markdown,
      });
    } catch (error) {
      if (isMountedRef.current) {
        console.error('保存笔记失败:', error);
        toast.error('保存失败，请检查网络连接');
      }
    } finally {
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  };

  // 处理标题变化，添加防抖避免频繁保存
  const handleTitleChange = useMemo(() =>
    debounce(async (newTitle: string) => {
      if (!currentNotebook?.id || !newTitle.trim() || !isMountedRef.current) return;

      try {
        await updateNotebook(currentNotebook.id, { title: newTitle.trim() });
      } catch (error) {
        if (isMountedRef.current) {
          console.error('保存标题失败:', error);
        }
      }
    }, 500), // 500ms 防抖，避免频繁保存
    [currentNotebook?.id, updateNotebook]
  );

  // 组件卸载时清理防抖函数
  useEffect(() => {
    return () => {
      handleTitleChange.cancel?.();
    };
  }, [handleTitleChange]);

  const handleToggleFavorite = async () => {
    if (!currentNotebook || isTogglingFavorite || !isMountedRef.current) return;

    setIsTogglingFavorite(true);
    try {
      await updateNotebook(currentNotebook.id, {
        is_favorite: !currentNotebook.is_favorite,
      });
      if (isMountedRef.current) {
        toast.success(
          currentNotebook.is_favorite ? '已取消收藏' : '已添加到收藏'
        );
      }
    } catch (error) {
      if (isMountedRef.current) {
        console.error('切换收藏状态失败:', error);
        toast.error('操作失败，请重试');
      }
    } finally {
      if (isMountedRef.current) {
        setIsTogglingFavorite(false);
      }
    }
  };

  // 归档（软删除）
  const handleArchive = async () => {
    if (!currentNotebook || isArchiving || !isMountedRef.current) return;

    setIsArchiving(true);
    try {
      await updateNotebook(currentNotebook.id, {
        is_archived: true,
      });
      if (isMountedRef.current) {
        toast.success('笔记已移至回收站');
        // 调用回调清空选中状态，但不刷新列表
        onNotebookArchived?.();
      }
    } catch (error) {
      if (isMountedRef.current) {
        console.error('归档失败:', error);
        toast.error('归档失败，请重试');
      }
    } finally {
      if (isMountedRef.current) {
        setIsArchiving(false);
      }
    }
  };

  // 恢复笔记
  const handleRestore = async () => {
    if (!currentNotebook || isArchiving || !isMountedRef.current) return;

    setIsArchiving(true);
    try {
      await updateNotebook(currentNotebook.id, {
        is_archived: false,
      });
      if (isMountedRef.current) {
        toast.success('笔记已恢复');
      }
    } catch (error) {
      if (isMountedRef.current) {
        console.error('恢复失败:', error);
        toast.error('恢复失败，请重试');
      }
    } finally {
      if (isMountedRef.current) {
        setIsArchiving(false);
      }
    }
  };

  // 永久删除
  const handlePermanentDelete = async () => {
    if (!currentNotebook || !isMountedRef.current) return;

    try {
      await deleteNotebook(currentNotebook.id);
      if (isMountedRef.current) {
        toast.success('笔记已删除');
        setShowDeleteDialog(false);
        onNotebookDeleted?.();
      }
    } catch (error) {
      if (isMountedRef.current) {
        console.error('删除失败:', error);
        toast.error('删除失败，请重试');
      }
    }
  };

  // 空状态 - 未选中任何笔记
  if (!notebookId || !currentNotebook) {
    return (
      <div className="h-full flex items-center justify-center bg-background">
        <div className="text-center text-muted-foreground">
          <p className="text-lg mb-2">请选择一个笔记开始编辑</p>
          <p className="text-sm">或创建一个新笔记</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-background">
      {/* 顶部工具栏 - 专注模式下简化显示 */}
      <div className={cn(
        'border-b border-border flex items-center justify-between transition-all duration-300',
        isFocusMode ? 'px-8 py-2' : 'px-6 py-3'
      )}>
        <div className="flex-1">
          <input
            ref={titleInputRef}
            type="text"
            defaultValue={currentNotebook?.title || ''}
            onChange={(e) => {
              const newTitle = e.target.value;
              // 实时保存标题变化，使用防抖
              handleTitleChange(newTitle);
            }}
            onKeyDown={(e) => {
              // 防止Enter键触发表单提交或其他意外行为
              if (e.key === 'Enter') {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            className={cn(
              'font-semibold bg-transparent border-none focus:outline-none focus:ring-0 w-full text-foreground',
              isFocusMode ? 'text-2xl' : 'text-lg'
            )}
            placeholder="无标题笔记"
          />
        </div>

        {/* 专注模式下隐藏部分按钮 */}
        {!isFocusMode && (
          <div className="flex items-center gap-2">
            {isSaving && (
              <span className="text-xs text-muted-foreground">保存中...</span>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleToggleFavorite}
              disabled={isTogglingFavorite}
              className={currentNotebook.is_favorite ? 'text-yellow-500' : ''}
              title={currentNotebook.is_favorite ? '取消收藏' : '添加收藏'}
            >
              <Star
                className={`h-4 w-4 ${isTogglingFavorite ? 'animate-pulse' : ''}`}
                fill={currentNotebook.is_favorite ? 'currentColor' : 'none'}
              />
            </Button>
            {/* 分享和版本历史功能暂未实现，隐藏按钮 */}
            {currentNotebook.is_archived ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRestore}
                  disabled={isArchiving}
                  title="恢复笔记"
                >
                  <ArchiveRestore className={`h-4 w-4 ${isArchiving ? 'animate-pulse' : ''}`} />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDeleteDialog(true)}
                  className="text-red-500 hover:text-red-600"
                  title="永久删除"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleArchive}
                disabled={isArchiving}
                title="移至回收站"
              >
                <Archive className={`h-4 w-4 ${isArchiving ? 'animate-pulse' : ''}`} />
              </Button>
            )}
            {/* 更多选项按钮暂未实现，隐藏 */}
          </div>
        )}
      </div>

      {/* 编辑器工具栏 - 专注模式下也显示 */}
      {editorInstance && (
        <div className={cn(
          "border-b border-border py-2 transition-all duration-300",
          isFocusMode ? 'px-12' : 'px-6'
        )}>
          <EditorToolbar editor={editorInstance} />
        </div>
      )}

      {/* 编辑器主体 */}
      <div className="flex-1 overflow-y-auto">
        <TiptapEditor
          key={currentNotebook.id}
          initialContent={currentNotebook.content || ''}
          placeholder="开始编写你的笔记..."
          onChange={handleContentChange}
          onEditorReady={setEditorInstance}
          className={cn(
            'py-6 transition-all duration-300',
            isFocusMode ? 'px-12' : 'px-8'
          )}
          editable={!currentNotebook.is_archived}
        />
      </div>

      {/* 删除确认对话框 */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认永久删除？</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将永久删除笔记「{currentNotebook.title}」，此操作<strong>不可恢复</strong>。
              <br />
              <br />
              如果你只是想暂时隐藏笔记，请点击取消，然后使用“移至回收站”功能。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handlePermanentDelete}
              className="bg-red-500 hover:bg-red-600"
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
