'use client';

import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useNotebookStore } from '@/store/notebookStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { TiptapEditor } from '@/components/notebook/TiptapEditor';
import { EditorToolbar } from '@/components/notebook/EditorToolbar';
import { useTiptapEditor } from '@/lib/feature-flags';
import type { Editor } from '@tiptap/react';
import {
  ArrowLeft,
  Save,
  FileText,
  Check,
  Loader2,
  Edit3,
  Bold,
  Italic,
  List,
  ListOrdered,
  Quote,
  Heading2,
  Link2,
  Wand2,
  Sparkles,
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
import { cn } from '@/lib/utils';
import { gradientSaveButtonStyles } from '@/lib/styles/button-styles';

// 懒加载 PolishDialog 组件以提升初始加载性能
const PolishDialog = lazy(() =>
  import('@/components/notebook/PolishDialog').then(mod => ({ default: mod.PolishDialog }))
);

export default function NotebookEditPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const { currentNotebook, fetchNotebook, updateNotebook, isLoading } =
    useNotebookStore();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState<NotebookType>('project_overview');
  const [isSaving, setIsSaving] = useState(false);
  const [savedIndicator, setSavedIndicator] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isGeneratingTitle, setIsGeneratingTitle] = useState(false);
  const [polishDialogOpen, setPolishDialogOpen] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout>();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const titleGenerateTimeoutRef = useRef<NodeJS.Timeout>();
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);
  
  // 功能开关：是否使用 Tiptap 编辑器
  const enableTiptap = useTiptapEditor();

  useEffect(() => {
    fetchNotebook(id);
  }, [id, fetchNotebook]);

  useEffect(() => {
    if (currentNotebook) {
      setTitle(currentNotebook.title);
      setContent(currentNotebook.content || '');
      setType(currentNotebook.type || 'project_overview');
    }
  }, [currentNotebook]);

  // 自动调整文本框高度
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [content]);

  const handleSave = async () => {
    if (!currentNotebook || isSaving) return;

    setIsSaving(true);
    try {
      await updateNotebook(id, {
        title,
        content,
        type,
      });
      setSavedIndicator(true);
      setTimeout(() => setSavedIndicator(false), 2000);
      toast.success('记事本已保存');
    } catch {
      toast.error('保存失败，请重试');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAutoSave = (value: string) => {
    setContent(value);

    // 清除之前的保存定时器
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // 增加防抖时间到3秒，减少API调用频率
    saveTimeoutRef.current = setTimeout(async () => {
      if (currentNotebook && value !== currentNotebook.content) {
        try {
          await updateNotebook(id, { content: value });
          setSavedIndicator(true);
          setTimeout(() => setSavedIndicator(false), 2000);
        } catch (error) {
          console.error('Auto-save failed:', error);
        }
      }
    }, 3000);

    // 如果标题为空且内容足够长，自动生成标题
    if ((!title || title === '无标题') && value.length > 50) {
      // 清除之前的标题生成定时器
      if (titleGenerateTimeoutRef.current) {
        clearTimeout(titleGenerateTimeoutRef.current);
      }

      // 延迟3秒后自动生成标题
      titleGenerateTimeoutRef.current = setTimeout(() => {
        handleGenerateTitle(value);
      }, 3000);
    }
  };

  // AI生成标题
  const handleGenerateTitle = async (contentForTitle?: string) => {
    const textContent = contentForTitle || content;
    if (!textContent || textContent.trim().length < 10) {
      toast.error('内容太短，无法生成标题');
      return;
    }

    setIsGeneratingTitle(true);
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
      // 保存新标题
      await updateNotebook(id, { title: data.title });
      toast.success('已生成标题');
    } catch (error) {
      console.error('Generate title error:', error);
      toast.error('AI生成标题失败');
    } finally {
      setIsGeneratingTitle(false);
    }
  };

  // 处理文本润色
  const handlePolishAccept = async (polishedText: string) => {
    setContent(polishedText);
    handleAutoSave(polishedText);
    toast.success('文本润色完成');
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

  // 简单的文本格式化函数
  const insertFormatting = (format: string) => {
    if (!textareaRef.current) return;

    const textarea = textareaRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = content.substring(start, end);
    let newText = '';

    switch (format) {
      case 'bold':
        newText = `**${selectedText || '粗体文本'}**`;
        break;
      case 'italic':
        newText = `*${selectedText || '斜体文本'}*`;
        break;
      case 'heading':
        newText = `## ${selectedText || '标题'}`;
        break;
      case 'list':
        newText = `- ${selectedText || '列表项'}`;
        break;
      case 'ordered':
        newText = `1. ${selectedText || '有序列表项'}`;
        break;
      case 'quote':
        newText = `> ${selectedText || '引用文本'}`;
        break;
      case 'link':
        newText = `[${selectedText || '链接文本'}](url)`;
        break;
    }

    const newContent = content.substring(0, start) + newText + content.substring(end);
    handleAutoSave(newContent);

    // 恢复光标位置
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + newText.length, start + newText.length);
    }, 0);
  };

  if (isLoading && !currentNotebook) {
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

              {/* 类型选择器 - 更简洁 */}
              <Select
                value={type}
                onValueChange={(value) => {
                  setType(value as NotebookType);
                  updateNotebook(id, { type: value as NotebookType });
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

              {savedIndicator && (
                <span className="flex items-center gap-1 text-sm text-green-600">
                  <Check className="h-3 w-3" />
                  已保存
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                onClick={handleSave}
                disabled={isSaving}
                size="sm"
                className={gradientSaveButtonStyles}
              >
                {isSaving ? (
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
        {/* 标题编辑 */}
        {isEditingTitle ? (
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title !== currentNotebook.title) {
                updateNotebook(id, { title });
              }
              setIsEditingTitle(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (title !== currentNotebook.title) {
                  updateNotebook(id, { title });
                }
                setIsEditingTitle(false);
                textareaRef.current?.focus();
              }
            }}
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

        {/* 根据功能开关显示不同的编辑器 */}
        {enableTiptap ? (
          <>
            {/* Tiptap 富文本编辑器工具栏 */}
            {editorInstance && (
              <EditorToolbar
                editor={editorInstance}
                onAIAction={(action) => {
                  if (action === 'title') {
                    handleGenerateTitle();
                  } else if (action === 'polish') {
                    setPolishDialogOpen(true);
                  }
                }}
                showAIButtons={true}
              />
            )}
            
            {/* Tiptap 编辑器 */}
            <TiptapEditor
              initialContent={content}
              placeholder="开始记录项目知识..."
              onChange={handleAutoSave}
              onEditorReady={setEditorInstance}
              editable={true}
              className="min-h-[500px]"
              autoSaveDelay={3000}
            />
          </>
        ) : (
          <>
            {/* 传统的格式化工具栏 */}
            <div className="flex items-center gap-1 pb-3 mb-4 border-b">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => insertFormatting('bold')}
                title="粗体"
              >
                <Bold className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => insertFormatting('italic')}
                title="斜体"
              >
                <Italic className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => insertFormatting('heading')}
                title="标题"
              >
                <Heading2 className="h-4 w-4" />
              </Button>
              <div className="w-px h-6 bg-border mx-1" />
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => insertFormatting('list')}
                title="无序列表"
              >
                <List className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => insertFormatting('ordered')}
                title="有序列表"
              >
                <ListOrdered className="h-4 w-4" />
              </Button>
              <div className="w-px h-6 bg-border mx-1" />
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => insertFormatting('quote')}
                title="引用"
              >
                <Quote className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => insertFormatting('link')}
                title="链接"
              >
                <Link2 className="h-4 w-4" />
              </Button>
              <div className="w-px h-6 bg-border mx-1" />
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => handleGenerateTitle()}
                disabled={isGeneratingTitle || !content}
                title="AI生成标题"
              >
                {isGeneratingTitle ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="h-4 w-4" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setPolishDialogOpen(true)}
                disabled={!content}
                title="AI文本润色"
              >
                <Sparkles className="h-4 w-4" />
              </Button>
            </div>

            {/* 传统 Textarea 编辑器 */}
            <Textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => handleAutoSave(e.target.value)}
              placeholder="开始输入..."
              className={cn(
                "w-full resize-none border-none shadow-none focus-visible:ring-0",
                "text-base leading-relaxed min-h-[500px]",
                "px-0 py-2",
                "placeholder:text-muted-foreground/50"
              )}
              style={{
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif',
              }}
            />
          </>
        )}

        {/* 底部提示 */}
        <div className="mt-12 pt-6 border-t text-sm text-muted-foreground">
          <p>提示：支持 Markdown 格式，自动保存每2秒触发一次</p>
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