'use client';

import { useState, useEffect, useRef, lazy, Suspense, useCallback, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useNotebook, useNotebookMutations } from '@/hooks/useNotebooks';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LazyTiptapEditor as TiptapEditor } from '@/components/notebook/LazyTiptapEditor';
import { LazyEditorToolbar as EditorToolbar } from '@/components/notebook/LazyEditorToolbar';
import type { Editor } from '@tiptap/react';
import { SaveScheduler } from '@/lib/utils/save-scheduler';
import type { UpdateNotebookInput } from '@/types/notebook';
import { SaveStatusIndicator, useSaveStatus, SaveStatus } from '@/components/notebook/SaveStatusIndicator';
import {
  ArrowLeft,
  Save,
  FileText,
  Loader2,
  Edit3,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { NotebookType } from '@/types/notebook';
import { gradientSaveButtonStyles } from '@/lib/styles/button-styles';
import { RelatedNotebooks } from '@/components/notebook/RelatedNotebooks';
import { TagsManager } from '@/components/notebook/TagsManager';
import { devLog } from '@/lib/utils/debug';

// 懒加载 PolishDialog 组件以提升初始加载性能
const PolishDialog = lazy(() =>
  import('@/components/notebook/PolishDialog').then(mod => ({ default: mod.PolishDialog }))
);

export default function NotebookEditPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  // 使用 TanStack Query hooks
  const { data: currentNotebook, isLoading: isLoadingNotebook } = useNotebook(id);
  const { updateMutation } = useNotebookMutations();

  // 🔧 关键修复: 创建独立的更新函数，完全不依赖 updateMutation 引用
  const updateNotebookFn = useCallback(
    async ({ id, data }: { id: string; data: UpdateNotebookInput }) => {
      const response = await fetch(`/api/notebooks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error('更新失败');
      }

      return response.json();
    },
    [] // 空依赖数组，函数永远不会改变
  );

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState<NotebookType>('project_overview');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [polishDialogOpen, setPolishDialogOpen] = useState(false);
  const [showTagsManager, setShowTagsManager] = useState(false);
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);

  // ✅ 防止循环保存: 跟踪用户是否正在编辑
  const isUserEditingRef = useRef(false);
  const lastSyncedContentRef = useRef('');
  const lastSyncedTitleRef = useRef('');

  // ✅ 保存状态管理
  const {
    status: saveStatus,
    markAsSaved,
    markAsPending,
    markAsSaving,
    markAsError,
    lastSavedAt,
  } = useSaveStatus();

  // 🔧 修复: 使用ref缓存调度器，完全避免依赖问题
  const saveSchedulerRef = useRef<SaveScheduler<UpdateNotebookInput> | null>(null);

  // 🔧 修复: 只有在id变化时才创建新的调度器
  // 使用useEffect来初始化，确保只在必要时创建
  useEffect(() => {
    // 创建新的调度器（只在id变化或调度器不存在时）
    if (!saveSchedulerRef.current || id) {
      // 清理旧调度器
      if (saveSchedulerRef.current) {
        saveSchedulerRef.current.dispose();
      }

      // 创建新调度器
      saveSchedulerRef.current = new SaveScheduler<UpdateNotebookInput>({
        mergeWindow: 800,
        onBeforeSave: () => {
          // 🔧 使用回调函数，不直接设置状态
          markAsSaving();
        },
        onSave: async (data) => {
          try {
            await updateNotebookFn({ id, data });

            // ✅ 防止循环: 更新同步内容引用
            if (data.content !== undefined) {
              lastSyncedContentRef.current = data.content;
            }
            if (data.title !== undefined) {
              lastSyncedTitleRef.current = data.title;
            }

            // 🔧 使用回调函数
            markAsSaved();
          } catch (error) {
            markAsError('保存失败');
            throw error;
          }
        },
      });
    }

    // 清理函数
    return () => {
      if (saveSchedulerRef.current) {
        saveSchedulerRef.current.dispose();
        saveSchedulerRef.current = null;
      }
    };
  }, [id, updateNotebookFn]);

  const saveScheduler = saveSchedulerRef.current;

  // TanStack Query 自动加载笔记（useNotebook hook）

  // ✅ 防止循环: 只在首次加载或切换记事本时同步内容
  useEffect(() => {
    if (currentNotebook && currentNotebook.id === id) {
      // 更严格的条件：只有在真正需要同步时才更新
      // 1. 用户没有在编辑（避免覆盖用户输入）
      // 2. 内容或标题确实发生了变化
      const hasContentChanged = currentNotebook.content !== lastSyncedContentRef.current;
      const hasTitleChanged = currentNotebook.title !== lastSyncedTitleRef.current;
      const needsSync = !isUserEditingRef.current && (hasContentChanged || hasTitleChanged);

      if (needsSync) {
        // 🔧 修复闪烁：只有在内容真正变化时才同步
        setTitle(currentNotebook.title);
        setContent(currentNotebook.content || '');
        setType(currentNotebook.type || 'project_overview');

        // 记录同步后的内容作为基准
        lastSyncedContentRef.current = currentNotebook.content || '';
        lastSyncedTitleRef.current = currentNotebook.title;
        isUserEditingRef.current = false;
      }
    }
  }, [currentNotebook?.id, currentNotebook?.title, currentNotebook?.content, id]); // 依赖具体字段而非整个对象

  // 稳定的编辑器初始化回调
  const handleEditorReady = useCallback((editor: Editor) => {
    devLog('[page.tsx] ✅ Editor 实例已初始化:', editor);
    setEditorInstance(editor);
  }, [setEditorInstance]);

  // 标题输入处理器（使用 useCallback 避免无限循环）
  const handleTitleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(e.target.value);
  }, []);

  const handleTitleBlur = useCallback(() => {
    // ✅ 与最后同步的标题比较，而非 currentNotebook.title
    if (currentNotebook && title !== lastSyncedTitleRef.current) {
      isUserEditingRef.current = true;
      markAsPending();
      saveScheduler?.schedule({ title });
    }
    setIsEditingTitle(false);
  }, [currentNotebook, title, saveScheduler, markAsPending]);

  const handleTitleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      // ✅ 与最后同步的标题比较
      if (currentNotebook && title !== lastSyncedTitleRef.current) {
        isUserEditingRef.current = true;
        markAsPending();
        saveScheduler?.schedule({ title });
      }
      setIsEditingTitle(false);
    }
  }, [currentNotebook, title, saveScheduler, markAsPending]);


  const handleSave = () => {
    if (!currentNotebook || saveStatus === SaveStatus.SAVING) return;

    markAsSaving();
    updateMutation.mutate(
      {
        id,
        data: { title, content, type }
      },
      {
        onSuccess: () => {
          markAsSaved();
          toast.success('保存成功');
        },
        onError: (error) => {
          markAsError('保存失败');
          console.error('保存失败:', error);
          toast.error('保存失败');
        }
      }
    );
  };

  const handleAutoSave = (value: string) => {
    const normalizedValue = value || '';
    setContent(normalizedValue);

    // ✅ 防止循环: 标记用户正在编辑，并与最后同步的内容比较
    isUserEditingRef.current = true;

    // ✅ 与 lastSyncedContentRef 比较，而非 currentNotebook.content
    // 避免保存后缓存更新触发的 useEffect 导致的循环
    const hasActualChange = normalizedValue !== lastSyncedContentRef.current;

    if (hasActualChange) {
      // 🔧 修复闪烁：只有在真正有变化时才标记为待保存
      markAsPending();
      saveScheduler?.schedule({ content: normalizedValue });
    } else if (normalizedValue === lastSyncedContentRef.current) {
      // 如果内容与已同步的内容相同，重置为已保存状态
      // 这可以处理从服务器重新加载数据的情况
      markAsSaved();
    }
  };

  // AI生成标题（使用 TanStack Query mutation）
  const handleGenerateTitle = async (contentForTitle?: string) => {
    const textContent = contentForTitle || content;
    if (!textContent || textContent.trim().length < 10) {
      toast.error('内容太短，无法生成标题');
      return;
    }

    try {
      const response = await fetch('/api/ai/generate-title', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: textContent,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '生成标题失败');
      }

      setTitle(data.title);
      // 使用 TanStack Query mutation 保存新标题
      updateMutation.mutate(
        { id, data: { title: data.title } },
        {
          onSuccess: () => {
            toast.success('已生成标题');
          },
          onError: (error) => {
            console.error('保存标题失败:', error);
            toast.error('保存标题失败');
          }
        }
      );
    } catch (error) {
      console.error('Generate title error:', error);
      toast.error('AI生成标题失败');
    }
  };

  // 处理文本润色
  const handlePolishAccept = async (polishedText: string) => {
    setContent(polishedText);
    handleAutoSave(polishedText);
    toast.success('文本润色完成');
  };

  // 处理标签更改（使用 TanStack Query mutation）
  const handleTagsChange = async (newTags: string[]) => {
    updateMutation.mutate(
      { id, data: { tags: newTags } },
      {
        onSuccess: () => {
          toast.success('标签已更新');
        },
        onError: (error) => {
          console.error('Update tags error:', error);
          toast.error('标签更新失败');
        }
      }
    );
  };

  const typeOptions: { value: NotebookType; label: string }[] = [
    { value: 'project_overview', label: '项目概览' },
    { value: 'meeting', label: '会议纪要' },
    { value: 'decision', label: '决策记录' },
    { value: 'risk', label: '风险记录' },
    { value: 'lesson', label: '经验教训' },
    { value: 'task_detail', label: '任务详情' },
    { value: 'problem_solving', label: '问题解决' },
    { value: 'technical_spec', label: '技术方案' },
    { value: 'progress_report', label: '进度报告' },
  ];

  if (isLoadingNotebook && !currentNotebook) {
    return (
      <div className="min-h-screen bg-background">
        {/* 骨架屏 - 提供更好的加载体验 */}
        <div className="sticky top-0 z-10 bg-background border-b">
          <div className="max-w-4xl mx-auto px-6 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-muted rounded animate-pulse" />
                <div className="h-8 w-28 bg-muted rounded animate-pulse" />
              </div>
              <div className="h-9 w-20 bg-muted rounded animate-pulse" />
            </div>
          </div>
        </div>
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div className="h-12 w-2/3 bg-muted rounded mb-6 animate-pulse" />
          <div className="h-10 w-full bg-muted rounded mb-4 animate-pulse" />
          <div className="space-y-3">
            <div className="h-4 w-full bg-muted rounded animate-pulse" />
            <div className="h-4 w-5/6 bg-muted rounded animate-pulse" />
            <div className="h-4 w-4/6 bg-muted rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!currentNotebook) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4">
        <FileText className="h-16 w-16 text-muted-foreground" />
        <h2 className="text-2xl font-semibold">记事本未找到</h2>
        <p className="text-muted-foreground">该记事本可能已被删除或不存在</p>
        <Button variant="outline" onClick={() => router.push('/notebooks')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回记事本列表
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* 顶部工具栏 */}
      <div className="sticky top-0 z-10 bg-background border-b">
        <div className="max-w-4xl mx-auto px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => router.push('/notebooks')}
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>

              {/* 类型选择器 - 使用 TanStack Query mutation */}
              <Select
                value={type}
                onValueChange={(value) => {
                  setType(value as NotebookType);
                  updateMutation.mutate({ id, data: { type: value as NotebookType } });
                }}
              >
                <SelectTrigger className="w-28 h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {typeOptions.map((option: any) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <SaveStatusIndicator 
                status={saveStatus}
                lastSavedAt={lastSavedAt}
                variant="compact"
              />
            </div>

            <div className="flex items-center gap-2">
              <Button
                onClick={handleSave}
                disabled={saveStatus === SaveStatus.SAVING}
                size="sm"
                className={gradientSaveButtonStyles}
              >
                {saveStatus === SaveStatus.SAVING ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                保存
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* 编辑区域 - 类似Notion的设计 */}
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* 标题编辑 - 使用 TanStack Query mutation */}
        {isEditingTitle ? (
          <Input
            value={title}
            onChange={handleTitleChange}
            onBlur={handleTitleBlur}
            onKeyDown={handleTitleKeyDown}
            className="text-3xl font-bold border-none shadow-none focus-visible:ring-0 px-0 mb-6"
            placeholder="无标题"
            autoFocus
          />
        ) : (
          <div
            className="group flex items-center gap-2 cursor-text mb-6"
            onClick={() => setIsEditingTitle(true)}
          >
            <h1 className="text-3xl font-bold">{title || '无标题'}</h1>
            <Edit3 className="h-5 w-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        )}

        {/* EditorToolbar - AI 功能工具栏 */}
        <EditorToolbar
          editor={editorInstance}
          onAIAction={(action) => {
            devLog('[page.tsx] AI 按钮触发:', action);
            switch (action) {
              case 'title':
                handleGenerateTitle();
                break;
              case 'polish':
                setPolishDialogOpen(true);
                break;
              case 'tags':
                setShowTagsManager(true);
                break;
              case 'summary':
              case 'keywords':
                toast.info('此功能即将推出');
                break;
              default:
                devLog('[page.tsx] 未处理的 AI 操作:', action);
            }
          }}
          showAIButtons={true}
        />

        {/* Tiptap 富文本编辑器 */}
        <TiptapEditor
          initialContent={content}
          placeholder="开始记录项目知识..."
          onChange={handleAutoSave}
          onEditorReady={handleEditorReady}
          editable={true}
          className="min-h-[500px]"
          autoSaveDelay={0}
        />

        {/* 标签管理 */}
        {showTagsManager && (
          <div className="mt-8">
            <TagsManager
              notebookId={id}
              currentTags={currentNotebook.tags || []}
              content={content}
              title={title}
              notebookType={type}
              onTagsChange={handleTagsChange}
            />
          </div>
        )}

        {/* 相关笔记推荐 */}
        <div className="mt-12">
          <RelatedNotebooks 
            notebookId={id} 
            limit={5}
            similarityThreshold={0.7}
          />
        </div>

        {/* 底部提示 */}
        <div className="mt-8 pt-6 border-t text-sm text-muted-foreground">
          <p>提示：支持 Markdown 格式，自动保存延迟 0.8s</p>
          <p className="mt-1">AI功能：输入内容后会自动生成标题，也可以点击工具栏的AI按钮手动生成标题或润色文本</p>
        </div>
      </div>

      {/* 润色对话框 - 懒加载 */}
      <Suspense fallback={null}>
        <PolishDialog
          open={polishDialogOpen}
          onOpenChange={setPolishDialogOpen}
          originalText={content}
          onAccept={handlePolishAccept}
        />
      </Suspense>
    </div>
  );
}