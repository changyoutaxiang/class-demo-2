'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Star, Trash2, Archive, ArchiveRestore } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TiptapEditor } from '@/components/notebook/TiptapEditor';
import { EditorToolbar } from '@/components/notebook/EditorToolbar';
import { useNotebookStore } from '@/store/notebookStore';
import { cn } from '@/lib/utils';
import type { Editor } from '@tiptap/react';
import { toast } from 'sonner';
import { useDebouncedCallback } from 'use-debounce';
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

  // 本地title状态，避免输入闪烁
  const [localTitle, setLocalTitle] = useState('');

  const currentNotebook =
    (storeCurrentNotebook && storeCurrentNotebook.id === notebookId)
      ? storeCurrentNotebook
      : notebooks.find((nb) => nb.id === notebookId);

  // 同步本地标题状态
  useEffect(() => {
    if (currentNotebook?.title && currentNotebook.title !== localTitle) {
      setLocalTitle(currentNotebook.title);
    }
  }, [currentNotebook?.title, localTitle]);

  // 当笔记标题为"未命名笔记"时自动聚焦并选中文字
  useEffect(() => {
    if (currentNotebook?.title === '未命名笔记' && titleInputRef.current && localTitle === '未命名笔记') {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [currentNotebook?.title, localTitle]);

  // 防抖更新标题到服务器
  const debouncedUpdateTitle = useDebouncedCallback(
    async (notebookId: string, title: string) => {
      if (!notebookId || !title || title.trim() === '') return;

      try {
        await updateNotebook(notebookId, { title: title.trim() });
      } catch (error) {
        console.error('更新标题失败:', error);
        toast.error('保存标题失败');
      }
    },
    800 // 800ms防抖延迟
  );

  // 处理标题输入变化
  const handleTitleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const newTitle = e.target.value;
    setLocalTitle(newTitle);
    debouncedUpdateTitle(currentNotebook?.id || '', newTitle);
  }, [currentNotebook?.id, debouncedUpdateTitle]);

  const handleContentChange = async (markdown: string) => {
    if (!notebookId) return;

    setIsSaving(true);
    try {
      await updateNotebook(notebookId, {
        content: markdown,
      });
    } catch (error) {
      console.error('保存笔记失败:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleFavorite = async () => {
    if (!currentNotebook || isTogglingFavorite) return;
    
    setIsTogglingFavorite(true);
    try {
      await updateNotebook(currentNotebook.id, {
        is_favorite: !currentNotebook.is_favorite,
      });
      toast.success(
        currentNotebook.is_favorite ? '已取消收藏' : '已添加到收藏'
      );
    } catch (error) {
      console.error('切换收藏状态失败:', error);
      toast.error('操作失败，请重试');
    } finally {
      setIsTogglingFavorite(false);
    }
  };

  // 归档（软删除）
  const handleArchive = async () => {
    if (!currentNotebook || isArchiving) return;
    
    setIsArchiving(true);
    try {
      await updateNotebook(currentNotebook.id, {
        is_archived: true,
      });
      toast.success('笔记已移至回收站');
      // 调用回调清空选中状态，但不刷新列表
      onNotebookArchived?.();
    } catch (error) {
      console.error('归档失败:', error);
      toast.error('归档失败，请重试');
    } finally {
      setIsArchiving(false);
    }
  };

  // 恢复笔记
  const handleRestore = async () => {
    if (!currentNotebook || isArchiving) return;
    
    setIsArchiving(true);
    try {
      await updateNotebook(currentNotebook.id, {
        is_archived: false,
      });
      toast.success('笔记已恢复');
    } catch (error) {
      console.error('恢复失败:', error);
      toast.error('恢复失败，请重试');
    } finally {
      setIsArchiving(false);
    }
  };

  // 永久删除
  const handlePermanentDelete = async () => {
    if (!currentNotebook) return;
    
    try {
      await deleteNotebook(currentNotebook.id);
      toast.success('笔记已删除');
      setShowDeleteDialog(false);
      onNotebookDeleted?.();
    } catch (error) {
      console.error('删除失败:', error);
      toast.error('删除失败，请重试');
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
            value={localTitle}
            onChange={handleTitleChange}
            className={cn(
              'font-semibold bg-transparent border-none focus:outline-none focus:ring-0 w-full text-foreground transition-colors',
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
