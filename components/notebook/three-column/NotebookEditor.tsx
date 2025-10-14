'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { NotebookWithRelations, UpdateNotebookInput } from '@/types/notebook';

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
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isTogglingFavorite, setIsTogglingFavorite] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [titleValue, setTitleValue] = useState('');
  const titleInputRef = useRef<HTMLInputElement>(null);
  const isMountedRef = useRef(true);
  const editorRef = useRef<Editor | null>(null);
  const activeNotebookRef = useRef<NotebookWithRelations | null>(null);
  const titleValueRef = useRef('');
  const latestContentRef = useRef('');
  const lastSyncedTitleRef = useRef('');
  const updateNotebookRef = useRef(updateNotebook);

  // 当前笔记
  const currentNotebook = useMemo(() => {
    return (storeCurrentNotebook && storeCurrentNotebook.id === notebookId)
      ? storeCurrentNotebook
      : notebooks.find((nb) => nb.id === notebookId) || null;
  }, [storeCurrentNotebook, notebookId, notebooks]);

  // 组件卸载时标记
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    editorRef.current = editorInstance;
  }, [editorInstance]);

  useEffect(() => {
    updateNotebookRef.current = updateNotebook;
  }, [updateNotebook]);

  // 同步标题和内容缓存，必要时在切换笔记前保存
  useEffect(() => {
    const previousNotebook = activeNotebookRef.current;
    const nextNotebook = currentNotebook ?? null;

    if (previousNotebook && previousNotebook.id !== nextNotebook?.id) {
      flushNotebook(previousNotebook);
    }

    activeNotebookRef.current = nextNotebook;

    if (nextNotebook) {
      const nextTitle = nextNotebook.title || '';
      const lastSyncedTitle = lastSyncedTitleRef.current;

      if (!previousNotebook || previousNotebook.id !== nextNotebook.id) {
        setTitleValue(nextTitle);
        titleValueRef.current = nextTitle;
        lastSyncedTitleRef.current = nextTitle;
      } else if (nextTitle !== lastSyncedTitle) {
        if (titleValueRef.current === lastSyncedTitle) {
          setTitleValue(nextTitle);
          titleValueRef.current = nextTitle;
        }
        lastSyncedTitleRef.current = nextTitle;
      }

      latestContentRef.current = nextNotebook.content || '';
    } else {
      setTitleValue('');
      titleValueRef.current = '';
      lastSyncedTitleRef.current = '';
      latestContentRef.current = '';
    }
  }, [currentNotebook]);

  useEffect(() => {
    titleValueRef.current = titleValue;
  }, [titleValue]);

  // 当笔记标题为"未命名笔记"时自动聚焦并选中文字
  useEffect(() => {
    if (currentNotebook?.title === '未命名笔记' && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [currentNotebook?.id, currentNotebook?.title]);

  // 页面卸载或切出时处理保存与提示
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const notebook = activeNotebookRef.current;
      if (!notebook) return;

      const hasPendingChanges = checkHasPendingChanges(notebook);
      if (hasPendingChanges) {
        e.preventDefault();
        e.returnValue = '您有未保存的更改，确定要离开吗？';
        return e.returnValue;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'hidden' || !isMountedRef.current) return;
      flushNotebook(activeNotebookRef.current, { silent: true });
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // 组件卸载时兜底保存当前笔记
  useEffect(() => {
    return () => {
      flushNotebook(activeNotebookRef.current, { silent: true });
    };
  }, []);

  const checkHasPendingChanges = (notebook: NotebookWithRelations) => {
    const pendingContent = latestContentRef.current;
    const pendingTitle = titleValueRef.current.trim();
    const originalContent = notebook.content || '';
    const originalTitle = notebook.title || '';

    const hasContentChange = pendingContent !== originalContent;
    const hasTitleChange = pendingTitle.length > 0 && pendingTitle !== originalTitle;

    return hasContentChange || hasTitleChange;
  };

  const flushNotebook = (notebook: NotebookWithRelations | null, options: { silent?: boolean } = {}) => {
    if (!notebook) return;

    const pendingContent = latestContentRef.current;
    const pendingTitle = titleValueRef.current.trim();
    const originalContent = notebook.content || '';
    const originalTitle = notebook.title || '';

    const hasContentChange = pendingContent !== originalContent;
    const hasTitleChange = pendingTitle.length > 0 && pendingTitle !== originalTitle;

    if (!hasContentChange && !hasTitleChange) {
      return;
    }

    const updates: UpdateNotebookInput = {};
    if (hasContentChange) {
      updates.content = pendingContent;
    }
    if (hasTitleChange) {
      updates.title = pendingTitle;
    }

    updateNotebookRef.current(notebook.id, updates).catch((error) => {
      console.error('保存笔记失败:', error);
      if (!options.silent) {
        toast.error('保存笔记失败，数据可能丢失');
      }
    });
  };

  // 节流的内容保存函数 - 停止输入0.8秒后保存
  const debouncedSave = useCallback(
    debounce(async (notebookId: string, content: string) => {
      if (!isMountedRef.current) return;

      // 🔒 Race Condition 防护: 检查当前笔记是否仍然是目标笔记
      if (activeNotebookRef.current?.id !== notebookId) {
        console.log('⚠️ 笔记已切换，取消保存:', notebookId);
        return;
      }

      setIsSaving(true);
      try {
        await updateNotebook(notebookId, { content });
        if (isMountedRef.current) {
          setHasUnsavedChanges(false);
        }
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
    }, 800), // 0.8秒防抖延迟（平衡性能与用户体验）
    [updateNotebook]
  );

  const handleContentChange = (markdown: string) => {
    if (!notebookId || !isMountedRef.current) return;

    const notebook = activeNotebookRef.current;
    const normalizedContent = markdown ?? '';

    if (notebook) {
      const originalContent = notebook.content || '';
      if (normalizedContent === originalContent) {
        latestContentRef.current = normalizedContent;
        setHasUnsavedChanges(false);
        return;
      }
    }

    // 更新本地缓存（立即响应）
    latestContentRef.current = normalizedContent;
    setHasUnsavedChanges(true);

    // 触发节流保存（延迟1秒）
    debouncedSave(notebookId, normalizedContent);
  };

  // 处理标题变化，添加防抖避免频繁保存
  const handleTitleChange = useCallback(
    debounce(async (newTitle: string) => {
      if (!activeNotebookRef.current?.id || !newTitle.trim() || !isMountedRef.current) return;

      const notebook = activeNotebookRef.current;
      const trimmed = newTitle.trim();
      if ((notebook.title || '').trim() === trimmed) {
        return;
      }

      try {
        await updateNotebook(activeNotebookRef.current.id, { title: trimmed });
      } catch (error) {
        if (isMountedRef.current) {
          console.error('保存标题失败:', error);
        }
      }
    }, 800), // 与内容保存保持一致的防抖延迟
    [updateNotebook]
  );

  // 组件卸载时清理防抖函数
  useEffect(() => {
    return () => {
      handleTitleChange.cancel?.();
      debouncedSave.cancel?.();
    };
  }, [handleTitleChange, debouncedSave]);

  const handleToggleFavorite = async () => {
    const notebook = activeNotebookRef.current;
    if (!notebook || isTogglingFavorite || !isMountedRef.current) return;

    setIsTogglingFavorite(true);
    try {
      await updateNotebook(notebook.id, {
        is_favorite: !notebook.is_favorite,
      });
      if (isMountedRef.current) {
        toast.success(
          notebook.is_favorite ? '已取消收藏' : '已添加到收藏'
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

  // 处理文档类型变更
  const handleDocumentTypeChange = async (value: string) => {
    const notebook = activeNotebookRef.current;
    if (!notebook || !isMountedRef.current) return;

    // 空值表示清除文档类型标记
    const documentType = value === 'none' ? null : (value as 'background' | 'process' | 'decision' | 'value');

    try {
      await updateNotebook(notebook.id, {
        document_type: documentType,
      });
      if (isMountedRef.current) {
        const labels: Record<string, string> = {
          background: '背景',
          process: '进程',
          decision: '决策',
          value: '价值',
        };
        const message = documentType
          ? `已标记为项目${labels[documentType] || ''}文档`
          : '已取消文档类型标记';
        toast.success(message);
      }
    } catch (error) {
      if (isMountedRef.current) {
        console.error('更新文档类型失败:', error);
        toast.error('更新失败，请重试');
      }
    }
  };

  // 归档（软删除）
  const handleArchive = async () => {
    const notebook = activeNotebookRef.current;
    if (!notebook || isArchiving || !isMountedRef.current) return;

    setIsArchiving(true);
    try {
      await updateNotebook(notebook.id, {
        is_archived: true,
      });
      if (isMountedRef.current) {
        toast.success('笔记已移至回收站');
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
    const notebook = activeNotebookRef.current;
    if (!notebook || isArchiving || !isMountedRef.current) return;

    setIsArchiving(true);
    try {
      await updateNotebook(notebook.id, {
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
    const notebook = activeNotebookRef.current;
    if (!notebook || !isMountedRef.current) return;

    try {
      await deleteNotebook(notebook.id);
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
        'border-b border-border transition-all duration-300',
        isFocusMode ? 'px-8 py-2' : 'px-6 py-3'
      )}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex-1">
            <input
              ref={titleInputRef}
              type="text"
              value={titleValue}
              onChange={(e) => {
                const newTitle = e.target.value;
                setTitleValue(newTitle);
                handleTitleChange(newTitle);
              }}
              onKeyDown={(e) => {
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

          {!isFocusMode && (
            <div className="flex items-center gap-2">
              {isSaving ? (
                <span className="text-xs text-muted-foreground animate-pulse">保存中...</span>
              ) : hasUnsavedChanges ? (
                <span className="text-xs text-amber-500">未保存</span>
              ) : (
                <span className="text-xs text-green-500">已保存</span>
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
          </div>
        )}
        </div>

        {/* 文档类型选择器 - 仅在笔记关联项目时显示 */}
        {!isFocusMode && currentNotebook.project_id && (
          <div className="flex items-center gap-2 text-sm mt-2">
            <span className="text-muted-foreground">项目文档类型:</span>
            <Select
              value={(currentNotebook as any).document_type || 'none'}
              onValueChange={handleDocumentTypeChange}
              disabled={currentNotebook.is_archived}
            >
              <SelectTrigger className="w-[140px] h-7 text-xs">
                <SelectValue placeholder="未标记" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">未标记</SelectItem>
                <SelectItem value="background">📋 背景</SelectItem>
                <SelectItem value="process">🔄 进程</SelectItem>
                <SelectItem value="decision">🎯 决策</SelectItem>
                <SelectItem value="value">💎 价值</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">
              标记后将显示在项目卡片的文档区域
            </span>
          </div>
        )}
      </div>

      {editorInstance && (
        <div className={cn(
          'border-b border-border py-2 transition-all duration-300',
          isFocusMode ? 'px-12' : 'px-6'
        )}>
          <EditorToolbar editor={editorInstance} />
        </div>
      )}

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
