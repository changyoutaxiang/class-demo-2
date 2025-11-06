'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Star, Trash2, Archive, ArchiveRestore } from 'lucide-react';
import { debounce } from '@/lib/utils/debounce';
import { Button } from '@/components/ui/button';
import { LazyTiptapEditor as TiptapEditor } from '@/components/notebook/LazyTiptapEditor';
import { LazyEditorToolbar as EditorToolbar } from '@/components/notebook/LazyEditorToolbar';
import { TagsManager } from '@/components/notebook/TagsManager';
import { PolishDialog } from '@/components/notebook/PolishDialog';
import { useNotebooks, useNotebook, useNotebookMutations } from '@/hooks/useNotebooks';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { NotebookWithRelations, UpdateNotebookInput } from '@/types/notebook';
import { SaveStatusIndicator, SaveStatus, useSaveStatus } from '@/components/notebook/SaveStatusIndicator';
import { parseNotebookError, NotebookErrorType } from '@/lib/errors/notebook-errors';

interface NotebookEditorProps {
  notebookId: string | null;
  onNotebookDeleted?: () => void;
  onNotebookArchived?: () => void;
  /** 是否处于专注模式 */
  isFocusMode?: boolean;
}

export function NotebookEditor({ notebookId, onNotebookDeleted, onNotebookArchived, isFocusMode = false }: NotebookEditorProps) {
  // 🚀 修复崩溃: 编辑器必须使用完整的notebook数据（包含content）
  const { data: fullNotebook, isLoading: isLoadingFullNotebook } = useNotebook(notebookId);
  const { updateMutation, deleteMutation } = useNotebookMutations();

  // 保留 Zustand 中的 UI 状态（用于跨组件状态同步）
  const { setCurrentNotebook } = useNotebookStore();

  // 自动保存状态管理
  const {
    status,
    errorMessage,
    lastSavedAt,
    markAsSaved,
    markAsPending,
    markAsSaving,
    markAsError,
  } = useSaveStatus();

  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isTogglingFavorite, setIsTogglingFavorite] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [titleValue, setTitleValue] = useState('');
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const isMountedRef = useRef(true);
  const editorRef = useRef<Editor | null>(null);
  const [isPolishDialogOpen, setIsPolishDialogOpen] = useState(false);
  const [isTagsDialogOpen, setIsTagsDialogOpen] = useState(false);
  const [isGeneratingTitle, setIsGeneratingTitle] = useState(false);
  const activeNotebookRef = useRef<NotebookWithRelations | null>(null);
  const titleValueRef = useRef('');
  const latestContentRef = useRef('');
  const lastSyncedTitleRef = useRef('');

  // 🔧 修复无限循环：使用 ref 存储函数的最新版本，避免 useEffect 依赖函数引用
  const flushNotebookRef = useRef<any>(null);
  const debouncedSaveRef = useRef<any>(null);
  const handleTitleChangeRef = useRef<any>(null);

  // 🚀 修复崩溃: 编辑器必须使用完整的notebook数据（包含content）
  // 🔴 关键修复: 不使用列表数据，避免content字段缺失导致编辑器崩溃
  const currentNotebook = useMemo(() => {
    // 只使用完整的fullNotebook（包含content），避免使用列表数据
    // 列表数据没有content会导致编辑器初始化为空，然后突然填充内容导致卡死
    if (fullNotebook && fullNotebook.id === notebookId) {
      return fullNotebook;
    }
    // 如果fullNotebook还在加载，返回null（显示loading状态）
    return null;
  }, [fullNotebook, notebookId]);

  // 组件卸载时标记
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // ✅ 检查是否有待保存的更改
  const checkHasPendingChanges = useCallback((notebook: NotebookWithRelations) => {
    const pendingContent = latestContentRef.current;
    const pendingTitle = titleValueRef.current.trim();
    const originalContent = notebook.content || '';
    const originalTitle = notebook.title || '';

    const hasContentChange = pendingContent !== originalContent;
    const hasTitleChange = pendingTitle.length > 0 && pendingTitle !== originalTitle;

    return hasContentChange || hasTitleChange;
  }, []);

  // ✅ 强制刷新笔记（立即保存）
  const flushNotebook = useCallback((
    notebook: NotebookWithRelations | null,
    options: { silent?: boolean; useBeacon?: boolean } = {}
  ) => {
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

    // 使用 sendBeacon API 进行可靠的异步保存（页面卸载时）
    if (options.useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      try {
        const url = `/api/notebooks/${notebook.id}`;
        const blob = new Blob(
          [JSON.stringify(updates)],
          { type: 'application/json' }
        );
        const success = navigator.sendBeacon(url, blob);
        if (success) {
          console.log('✅ sendBeacon 保存成功');
          return;
        }
      } catch (error) {
        console.error('sendBeacon 失败，回退到普通请求:', error);
      }
    }

    // 普通保存逻辑（使用 TanStack Query mutation）
    updateMutation.mutate({ id: notebook.id, data: updates }, {
      onError: (error) => {
        console.error('保存笔记失败:', error);
        if (!options.silent) {
          toast.error('保存笔记失败，数据可能丢失');
        }
      }
    });
  }, [updateMutation]);

  // 🔧 修复无限循环：更新函数 ref，保持最新版本可访问
  useEffect(() => {
    flushNotebookRef.current = flushNotebook;
    debouncedSaveRef.current = debouncedSave;
    handleTitleChangeRef.current = handleTitleChange;
  });

  // 🔧 修复无限循环：网络状态监听，使用 ref 访问函数
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      console.log('🌐 网络已连接');

      // 网络恢复时，如果有未保存的更改，自动保存
      const notebook = activeNotebookRef.current;
      if (notebook && checkHasPendingChanges(notebook)) {
        console.log('✅ 网络恢复，自动保存未保存的更改');
        flushNotebookRef.current?.(notebook, { silent: true });
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      console.log('📡 网络已断开');
      toast.warning('网络已断开，您的更改将在网络恢复后自动保存', { duration: 3000 });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [checkHasPendingChanges]);

  useEffect(() => {
    editorRef.current = editorInstance;
  }, [editorInstance]);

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

  // 🔧 修复无限循环：页面卸载或切出时自动保存，使用 ref 访问函数
  useEffect(() => {
    // 浏览器关闭时静默保存（使用 sendBeacon API 确保请求发送）
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const notebook = activeNotebookRef.current;
      if (!notebook) return;

      const hasPendingChanges = checkHasPendingChanges(notebook);
      if (hasPendingChanges) {
        // 使用 sendBeacon API 进行可靠的异步保存
        flushNotebookRef.current?.(notebook, { silent: true, useBeacon: true });

        // 注意：浏览器会显示默认的确认对话框（无法避免，这是安全机制）
        // 但大多数情况下，300ms 延迟已经足够快，不会触发此警告
        e.preventDefault();
        e.returnValue = '';
      }
    };

    // 页面切换时自动保存
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'hidden' || !isMountedRef.current) return;
      flushNotebookRef.current?.(activeNotebookRef.current, { silent: true });
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [checkHasPendingChanges]);

  // 🔧 修复无限循环：组件卸载时兜底保存当前笔记，使用 ref 访问函数
  useEffect(() => {
    return () => {
      flushNotebookRef.current?.(activeNotebookRef.current, { silent: true });
    };
  }, []);

  // 节流的内容保存函数 - 停止输入0.3秒后保存（接近 Notion 体验）
  const debouncedSave = useMemo(
    () => debounce((notebookId: string, content: string) => {
      if (!isMountedRef.current) return;

      // 🔒 Race Condition 防护: 检查当前笔记是否仍然是目标笔记
      if (activeNotebookRef.current?.id !== notebookId) {
        console.log('⚠️ 笔记已切换，取消保存:', notebookId);
        return;
      }

      markAsSaving();

      // 使用 TanStack Query mutation 进行自动保存
      updateMutation.mutate(
        { id: notebookId, data: { content } },
        {
          onSuccess: () => {
            if (isMountedRef.current) {
              markAsSaved();
            }
          },
          onError: (error) => {
            if (isMountedRef.current) {
              const parsedError = parseNotebookError(error);
              console.error('保存笔记失败:', {
                type: parsedError.type,
                message: parsedError.message,
              });

              // 更新保存状态（不显示 toast，由状态指示器显示）
              markAsError(parsedError.userMessage);

              // 只在严重错误时显示 toast
              if (parsedError.type === NotebookErrorType.PERMISSION) {
                toast.error(parsedError.userMessage, { duration: 5000 });
              }
            }
          }
        }
      );
    }, 300), // 0.3秒防抖延迟（接近 Notion 的随写随存体验）
    [updateMutation, markAsSaving, markAsSaved, markAsError]
  );

  const handleContentChange = (markdown: string) => {
    if (!notebookId || !isMountedRef.current) return;

    const notebook = activeNotebookRef.current;
    const normalizedContent = markdown ?? '';

    if (notebook) {
      const originalContent = notebook.content || '';
      if (normalizedContent === originalContent) {
        latestContentRef.current = normalizedContent;
        // 内容一致时，重置为已保存状态
        if (status !== SaveStatus.SAVED) {
          markAsSaved();
        }
        return;
      }
    }

    // 更新本地缓存（立即响应）
    latestContentRef.current = normalizedContent;

    // 标记为待保存状态
    markAsPending();

    // 离线状态下，只更新本地缓存，不触发网络请求
    if (!isOnline) {
      console.log('📡 离线状态，跳过自动保存');
      return;
    }

    // 触发节流保存（延迟300ms）
    debouncedSave(notebookId, normalizedContent);
  };

  // 处理标题变化，添加防抖避免频繁保存
  const handleTitleChange = useMemo(
    () => debounce((notebookId: string, newTitle: string) => {
      if (!newTitle.trim() || !isMountedRef.current) return;

      // 🔒 Race Condition 防护: 检查当前笔记是否仍然是目标笔记
      if (activeNotebookRef.current?.id !== notebookId) {
        console.log('⚠️ 笔记已切换，取消标题保存:', notebookId);
        return;
      }

      const notebook = activeNotebookRef.current;
      const trimmed = newTitle.trim();
      if ((notebook.title || '').trim() === trimmed) {
        return;
      }

      markAsSaving();

      // 使用 TanStack Query mutation 保存标题
      updateMutation.mutate(
        {
          id: notebookId,
          data: { title: trimmed }
        },
        {
          onSuccess: () => {
            if (isMountedRef.current) {
              markAsSaved();
            }
          },
          onError: (error) => {
            if (isMountedRef.current) {
              const parsedError = parseNotebookError(error);
              markAsError(parsedError.userMessage);

              // 标题保存失败时也显示 toast
              if (parsedError.type === NotebookErrorType.PERMISSION) {
                toast.error(parsedError.userMessage, { duration: 5000 });
              }
            }
          }
        }
      );
    }, 300), // 与内容保存保持一致的防抖延迟（0.3秒）
    [updateMutation, markAsSaving, markAsSaved, markAsError]
  );

  // 组件卸载时清理防抖函数（内存泄漏防护）
  useEffect(() => {
    return () => {
      debouncedSaveRef.current?.cancel?.();
      handleTitleChangeRef.current?.cancel?.();
    };
  }, []);

  // ✅ 修复无限循环: 使用 useCallback 包装标题输入处理器
  const handleTitleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const newTitle = e.target.value;
    setTitleValue(newTitle);
    if (notebookId) {
      handleTitleChange(notebookId, newTitle);
    }
  }, [notebookId, handleTitleChange]);

  const handleTitleInputKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur();
    }
  }, []);

  const handleGenerateTitle = useCallback(async () => {
    const notebook = activeNotebookRef.current;
    if (!notebook || !isMountedRef.current) {
      return;
    }

    if (notebook.is_archived) {
      toast.error('已归档的笔记无法生成标题');
      return;
    }

    if (isGeneratingTitle) {
      toast.info('AI 正在生成标题，请稍候...');
      return;
    }

    const contentForTitle = (latestContentRef.current || '').trim();
    if (contentForTitle.length < 10) {
      toast.error('内容太短，无法生成标题');
      return;
    }

    setIsGeneratingTitle(true);
    const loadingToastId = toast.loading('AI 正在生成标题...');

    try {
      const response = await fetch('/api/ai/generate-title', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: contentForTitle,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '生成标题失败');
      }

      const newTitle = (data.title || '').trim();
      if (!newTitle) {
        throw new Error('AI 未返回标题');
      }

      const previousTitle = titleValueRef.current;
      setTitleValue(newTitle);
      titleValueRef.current = newTitle;
      lastSyncedTitleRef.current = newTitle;
      markAsSaving();

      updateMutation.mutate(
        {
          id: notebook.id,
          data: { title: newTitle },
        },
        {
          onSuccess: () => {
            if (!isMountedRef.current) return;
            markAsSaved();
            const updatedNotebook = { ...notebook, title: newTitle };
            activeNotebookRef.current = updatedNotebook;
            setCurrentNotebook(updatedNotebook);
            toast.success('已生成标题', { id: loadingToastId });
          },
          onError: (error) => {
            if (!isMountedRef.current) return;
            const parsedError = parseNotebookError(error);
            markAsError(parsedError.userMessage);
            setTitleValue(previousTitle);
            titleValueRef.current = previousTitle;
            lastSyncedTitleRef.current = previousTitle;
            toast.error(parsedError.userMessage || '保存标题失败', { id: loadingToastId });
          },
        }
      );
    } catch (error) {
      console.error('Generate title error:', error);
      toast.error(error instanceof Error ? error.message : 'AI生成标题失败', { id: loadingToastId });
    } finally {
      setIsGeneratingTitle(false);
    }
  }, [
    isGeneratingTitle,
    markAsError,
    markAsSaving,
    markAsSaved,
    setCurrentNotebook,
    updateMutation,
  ]);

  const handleTagsChange = useCallback((newTags: string[]) => {
    const notebook = activeNotebookRef.current;
    if (!notebook || !isMountedRef.current) {
      return;
    }

    updateMutation.mutate(
      {
        id: notebook.id,
        data: { tags: newTags },
      },
      {
        onSuccess: () => {
          if (!isMountedRef.current) return;
          const updatedNotebook = { ...notebook, tags: newTags };
          activeNotebookRef.current = updatedNotebook;
          setCurrentNotebook(updatedNotebook);
          toast.success('标签已更新');
        },
        onError: (error) => {
          if (!isMountedRef.current) return;
          console.error('Update tags error:', error);
          toast.error('标签更新失败');
        },
      }
    );
  }, [setCurrentNotebook, updateMutation]);

  const handlePolishAccept = useCallback((polishedText: string) => {
    const notebook = activeNotebookRef.current;
    const editor = editorRef.current;

    if (!notebook || !editor || !isMountedRef.current) {
      return;
    }

    debouncedSave.cancel?.();

    editor.commands.setContent(polishedText);
    latestContentRef.current = polishedText;

    markAsSaving();

    updateMutation.mutate(
      {
        id: notebook.id,
        data: { content: polishedText },
      },
      {
        onSuccess: () => {
          if (!isMountedRef.current) return;
          markAsSaved();
          const updatedNotebook = { ...notebook, content: polishedText };
          activeNotebookRef.current = updatedNotebook;
          setCurrentNotebook(updatedNotebook);
          toast.success('文本润色完成');
        },
        onError: (error) => {
          if (!isMountedRef.current) return;
          const parsedError = parseNotebookError(error);
          markAsError(parsedError.userMessage);
          toast.error(parsedError.userMessage || '保存润色结果失败');
        },
      }
    );
  }, [
    debouncedSave,
    markAsError,
    markAsSaving,
    markAsSaved,
    setCurrentNotebook,
    updateMutation,
  ]);

  const handleAIAction = useCallback((action: 'title' | 'summary' | 'keywords' | 'polish' | 'tags') => {
    const notebook = activeNotebookRef.current;
    if (!notebook) {
      toast.error('请选择一个笔记');
      return;
    }

    if (notebook.is_archived) {
      toast.error('已归档的笔记无法使用 AI 功能');
      return;
    }

    switch (action) {
      case 'title':
        handleGenerateTitle();
        break;
      case 'tags':
        setIsTagsDialogOpen(true);
        break;
      case 'polish':
        setIsPolishDialogOpen(true);
        break;
      case 'summary':
      case 'keywords':
        toast.info('该 AI 功能即将上线');
        break;
      default:
        toast.info('未识别的 AI 操作');
    }
  }, [handleGenerateTitle, setIsPolishDialogOpen, setIsTagsDialogOpen]);

  // 🔧 修复无限循环：同步标题和内容缓存，必要时在切换笔记前保存
  // 只依赖笔记 ID 和关键数据，通过 ref 访问函数避免循环依赖
  useEffect(() => {
    const previousNotebook = activeNotebookRef.current;
    const nextNotebook = currentNotebook ?? null;

    if (previousNotebook && previousNotebook.id !== nextNotebook?.id) {
      // 🔒 Race Condition 防护: 切换笔记时取消所有待执行的防抖函数
      debouncedSaveRef.current?.cancel?.();
      handleTitleChangeRef.current?.cancel?.();

      // 使用 ref 调用函数，避免依赖函数引用
      flushNotebookRef.current?.(previousNotebook);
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
  }, [currentNotebook?.id, currentNotebook?.title, currentNotebook?.content]);

  const handleToggleFavorite = () => {
    const notebook = activeNotebookRef.current;
    if (!notebook || isTogglingFavorite || !isMountedRef.current) return;

    setIsTogglingFavorite(true);
    updateMutation.mutate(
      {
        id: notebook.id,
        data: { is_favorite: !notebook.is_favorite }
      },
      {
        onSuccess: () => {
          if (isMountedRef.current) {
            toast.success(
              notebook.is_favorite ? '已取消收藏' : '已添加到收藏'
            );
            setIsTogglingFavorite(false);
          }
        },
        onError: (error) => {
          if (isMountedRef.current) {
            console.error('切换收藏状态失败:', error);
            toast.error('操作失败，请重试');
            setIsTogglingFavorite(false);
          }
        }
      }
    );
  };

  // 处理文档类型变更
  const handleDocumentTypeChange = (value: string) => {
    const notebook = activeNotebookRef.current;
    if (!notebook || !isMountedRef.current) return;

    // 空值表示清除文档类型标记
    const documentType = value === 'none' ? null : (value as 'background' | 'process' | 'decision' | 'value');

    updateMutation.mutate(
      {
        id: notebook.id,
        data: { document_type: documentType }
      },
      {
        onSuccess: () => {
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
        },
        onError: (error) => {
          if (isMountedRef.current) {
            console.error('更新文档类型失败:', error);
            toast.error('更新失败，请重试');
          }
        }
      }
    );
  };

  // 归档（软删除）
  const handleArchive = () => {
    const notebook = activeNotebookRef.current;
    if (!notebook || isArchiving || !isMountedRef.current) return;

    setIsArchiving(true);
    updateMutation.mutate(
      {
        id: notebook.id,
        data: { is_archived: true }
      },
      {
        onSuccess: () => {
          if (isMountedRef.current) {
            toast.success('笔记已移至回收站');
            setIsArchiving(false);
            onNotebookArchived?.();
          }
        },
        onError: (error) => {
          if (isMountedRef.current) {
            console.error('归档失败:', error);
            toast.error('归档失败，请重试');
            setIsArchiving(false);
          }
        }
      }
    );
  };

  // 恢复笔记
  const handleRestore = () => {
    const notebook = activeNotebookRef.current;
    if (!notebook || isArchiving || !isMountedRef.current) return;

    setIsArchiving(true);
    updateMutation.mutate(
      {
        id: notebook.id,
        data: { is_archived: false }
      },
      {
        onSuccess: () => {
          if (isMountedRef.current) {
            toast.success('笔记已恢复');
            setIsArchiving(false);
          }
        },
        onError: (error) => {
          if (isMountedRef.current) {
            console.error('恢复失败:', error);
            toast.error('恢复失败，请重试');
            setIsArchiving(false);
          }
        }
      }
    );
  };

  // 永久删除
  const handlePermanentDelete = () => {
    const notebook = activeNotebookRef.current;
    if (!notebook || !isMountedRef.current) return;

    deleteMutation.mutate(notebook.id, {
      onSuccess: () => {
        if (isMountedRef.current) {
          toast.success('笔记已删除');
          setShowDeleteDialog(false);
          onNotebookDeleted?.();
        }
      },
      onError: (error) => {
        if (isMountedRef.current) {
          console.error('删除失败:', error);
          toast.error('删除失败，请重试');
        }
      }
    });
  };

  // 🚀 加载状态 - 正在加载完整的notebook数据
  if (notebookId && isLoadingFullNotebook) {
    return (
      <div className="h-full flex items-center justify-center bg-background">
        <div className="text-center text-muted-foreground">
          <div className="w-8 h-8 border-2 border-current border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm">加载中...</p>
        </div>
      </div>
    );
  }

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
              onChange={handleTitleInputChange}
              onKeyDown={handleTitleInputKeyDown}
              className={cn(
                'font-semibold bg-transparent border-none focus:outline-none focus:ring-0 w-full text-foreground',
                isFocusMode ? 'text-2xl' : 'text-lg'
              )}
              placeholder="无标题笔记"
            />
          </div>

          {!isFocusMode && (
            <div className="flex items-center gap-2">
              {!isOnline && (
                <span className="text-xs text-orange-500 mr-2">📡 离线</span>
              )}
              <SaveStatusIndicator
                status={status}
                errorMessage={errorMessage}
                lastSavedAt={lastSavedAt}
                variant="compact"
              />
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
          <EditorToolbar editor={editorInstance} onAIAction={handleAIAction} />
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

      <Dialog open={isTagsDialogOpen} onOpenChange={setIsTagsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>标签管理</DialogTitle>
            <DialogDescription>使用 AI 生成标签，或手动维护笔记标签</DialogDescription>
          </DialogHeader>
          <TagsManager
            notebookId={currentNotebook.id}
            currentTags={currentNotebook.tags || []}
            content={latestContentRef.current || currentNotebook.content || ''}
            title={titleValueRef.current || currentNotebook.title}
            notebookType={currentNotebook.type || undefined}
            onTagsChange={handleTagsChange}
            className="border-none shadow-none"
          />
        </DialogContent>
      </Dialog>

      <PolishDialog
        open={isPolishDialogOpen}
        onOpenChange={setIsPolishDialogOpen}
        originalText={latestContentRef.current || currentNotebook.content || ''}
        onAccept={handlePolishAccept}
      />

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
