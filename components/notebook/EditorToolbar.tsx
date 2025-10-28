'use client';

import { useState, useMemo } from 'react';
import { Editor } from '@tiptap/react';
import { Button } from '@/components/ui/button';
import {
  Bold,
  Italic,
  Code,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link as LinkIcon,
  Image as ImageIcon,
  Code2,
  Undo,
  Redo,
  Wand2,
  Sparkles,
  Tags,
} from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { LinkDialog } from './LinkDialog';
import { ImageDialog } from './ImageDialog';
import { CodeBlockDialog } from './CodeBlockDialog';

export interface EditorToolbarProps {
  editor: Editor | null;
  onAIAction?: (action: 'title' | 'summary' | 'keywords' | 'polish' | 'tags') => void;
  showAIButtons?: boolean;
}

/**
 * Tiptap 编辑器工具栏
 * 
 * 提供文本格式化、插入元素、AI 辅助等功能
 */
export function EditorToolbar({
  editor,
  onAIAction,
  showAIButtons = true,
}: EditorToolbarProps) {
  // 对话框状态
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [isImageDialogOpen, setIsImageDialogOpen] = useState(false);
  const [isCodeBlockDialogOpen, setIsCodeBlockDialogOpen] = useState(false);

  // 移除 return null，让工具栏始终渲染，只是在 editor 为 null 时禁用按钮
  const isEditorReady = !!editor;

  // 🚨 调试输出 - 验证组件是否渲染
  console.log('🔧 [EditorToolbar] 组件渲染中...', {
    editor: editor ? '已初始化' : '未初始化',
    showAIButtons,
    onAIAction: !!onAIAction
  });

  // 工具栏按钮定义（使用 useMemo 避免无限循环）
  const formatButtons = useMemo(() => [
    {
      name: 'bold',
      icon: Bold,
      label: '粗体 (Cmd+B)',
      onClick: () => editor?.chain().focus().toggleBold().run(),
      isActive: () => editor?.isActive('bold') || false,
    },
    {
      name: 'italic',
      icon: Italic,
      label: '斜体 (Cmd+I)',
      onClick: () => editor?.chain().focus().toggleItalic().run(),
      isActive: () => editor?.isActive('italic') || false,
    },
    {
      name: 'code',
      icon: Code,
      label: '行内代码 (Cmd+`)',
      onClick: () => editor?.chain().focus().toggleCode().run(),
      isActive: () => editor?.isActive('code') || false,
    },
  ], [editor]);

  const headingButtons = useMemo(() => [
    {
      name: 'h1',
      icon: Heading1,
      label: '一级标题',
      onClick: () => editor?.chain().focus().toggleHeading({ level: 1 }).run(),
      isActive: () => editor?.isActive('heading', { level: 1 }) || false,
    },
    {
      name: 'h2',
      icon: Heading2,
      label: '二级标题',
      onClick: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
      isActive: () => editor?.isActive('heading', { level: 2 }) || false,
    },
    {
      name: 'h3',
      icon: Heading3,
      label: '三级标题',
      onClick: () => editor?.chain().focus().toggleHeading({ level: 3 }).run(),
      isActive: () => editor?.isActive('heading', { level: 3 }) || false,
    },
  ], [editor]);

  const listButtons = useMemo(() => [
    {
      name: 'bulletList',
      icon: List,
      label: '无序列表',
      onClick: () => editor?.chain().focus().toggleBulletList().run(),
      isActive: () => editor?.isActive('bulletList') || false,
    },
    {
      name: 'orderedList',
      icon: ListOrdered,
      label: '有序列表',
      onClick: () => editor?.chain().focus().toggleOrderedList().run(),
      isActive: () => editor?.isActive('orderedList') || false,
    },
  ], [editor]);

  const insertButtons = useMemo(() => [
    {
      name: 'blockquote',
      icon: Quote,
      label: '引用',
      onClick: () => editor?.chain().focus().toggleBlockquote().run(),
      isActive: () => editor?.isActive('blockquote') || false,
    },
    {
      name: 'codeBlock',
      icon: Code2,
      label: '代码块',
      onClick: () => setIsCodeBlockDialogOpen(true),
      isActive: () => editor?.isActive('codeBlock') || false,
    },
    {
      name: 'link',
      icon: LinkIcon,
      label: '链接 (Cmd+K)',
      onClick: () => setIsLinkDialogOpen(true),
      isActive: () => editor?.isActive('link') || false,
    },
    {
      name: 'image',
      icon: ImageIcon,
      label: '图片',
      onClick: () => setIsImageDialogOpen(true),
      isActive: () => false,
    },
  ], [editor]);

  const historyButtons = useMemo(() => [
    {
      name: 'undo',
      icon: Undo,
      label: '撤销',
      onClick: () => editor?.chain().focus().undo().run(),
      isActive: () => false,
      disabled: !editor || !editor.can().undo(),
    },
    {
      name: 'redo',
      icon: Redo,
      label: '重做',
      onClick: () => editor?.chain().focus().redo().run(),
      isActive: () => false,
      disabled: !editor || !editor.can().redo(),
    },
  ], [editor]);

  const aiButtons = useMemo(() => showAIButtons
    ? [
        {
          name: 'ai-title',
          icon: Wand2,
          label: 'AI 生成标题',
          onClick: (e: React.MouseEvent) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('🪄 [EditorToolbar] AI 按钮点击: title');
            console.log('🪄 onAIAction 回调存在:', !!onAIAction);
            onAIAction?.('title');
            console.log('🪄 onAIAction 已调用');
          },
          isActive: () => false,
          variant: 'ai' as const,
        },
        {
          name: 'ai-tags',
          icon: Tags,
          label: 'AI 生成标签',
          onClick: (e: React.MouseEvent) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('🏷️ [EditorToolbar] AI 按钮点击: tags');
            console.log('🏷️ onAIAction 回调存在:', !!onAIAction);
            onAIAction?.('tags');
            console.log('🏷️ onAIAction 已调用');
          },
          isActive: () => false,
          variant: 'ai' as const,
        },
        {
          name: 'ai-polish',
          icon: Sparkles,
          label: 'AI 文本润色',
          onClick: (e: React.MouseEvent) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('✨ [EditorToolbar] AI 按钮点击: polish');
            console.log('✨ onAIAction 回调存在:', !!onAIAction);
            onAIAction?.('polish');
            console.log('✨ onAIAction 已调用');
          },
          isActive: () => false,
          variant: 'ai' as const,
        },
      ]
    : [], [showAIButtons, onAIAction]);

  // 渲染按钮组
  const renderButtonGroup = (
    buttons: Array<{
      name: string;
      icon: any;
      label: string;
      onClick: (e: React.MouseEvent) => void;
      isActive: () => boolean;
      disabled?: boolean;
      variant?: 'ai';
    }>
  ) => {
    return buttons.map((button) => {
      const Icon = button.icon;
      const isActive = button.isActive();
      const isDisabled = button.disabled || false;
      const isAI = button.variant === 'ai';

      return (
        <TooltipProvider key={button.name}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={button.onClick}
                disabled={isDisabled}
                className={cn(
                  'h-8 w-8 p-0',
                  isActive && 'bg-accent text-accent-foreground',
                  isAI && 'text-purple-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950'
                )}
              >
                <Icon className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{button.label}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    });
  };

  // 处理链接插入
  const handleLinkConfirm = (url: string, text?: string) => {
    if (!editor) return;

    // 如果用户选中了文本，直接为选中的文本设置链接
    const { from, to } = editor.state.selection;
    const hasSelection = from !== to;

    if (hasSelection) {
      // 为选中的文本设置链接
      editor.chain().focus().setLink({ href: url }).run();
    } else if (text) {
      // 如果没有选中文本但提供了链接文本，插入带链接的内容
      editor.chain().focus().insertContent(`<a href="${url}">${text}</a>`).run();
    } else {
      // 如果既没有选中文本也没有提供文本，插入 URL 作为链接
      editor.chain().focus().insertContent(`<a href="${url}">${url}</a>`).run();
    }
  };

  // 处理图片插入
  const handleImageConfirm = (url: string, alt?: string) => {
    if (editor) {
      editor.chain().focus().setImage({ src: url, alt }).run();
    }
  };

  // 处理代码块插入
  const handleCodeBlockConfirm = (language: string | null) => {
    if (editor) {
      if (language) {
        // 插入带语言标记的代码块
        editor.chain().focus().toggleCodeBlock({ language }).run();
      } else {
        // 插入无语言标记的代码块
        editor.chain().focus().toggleCodeBlock().run();
      }
    }
  };

  return (
    <>
      <div className="border-b border-border bg-background sticky top-0 z-10">
        <div className="flex items-center gap-1 p-2 flex-wrap">
          {/* 文本格式 */}
          <div className="flex items-center gap-1">
            {renderButtonGroup(formatButtons)}
          </div>

          <div className="w-px h-6 bg-border mx-1" />

          {/* 标题 */}
          <div className="flex items-center gap-1">
            {renderButtonGroup(headingButtons)}
          </div>

          <div className="w-px h-6 bg-border mx-1" />

          {/* 列表 */}
          <div className="flex items-center gap-1">
            {renderButtonGroup(listButtons)}
          </div>

          <div className="w-px h-6 bg-border mx-1" />

          {/* 插入元素 */}
          <div className="flex items-center gap-1">
            {renderButtonGroup(insertButtons)}
          </div>

          <div className="w-px h-6 bg-border mx-1" />

          {/* 历史记录 */}
          <div className="flex items-center gap-1">
            {renderButtonGroup(historyButtons)}
          </div>

          {/* AI 功能 */}
          {showAIButtons && (
            <>
              <div className="w-px h-6 bg-border mx-1" />
              <div className="flex items-center gap-1">
                {renderButtonGroup(aiButtons)}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 对话框 */}
      <LinkDialog
        open={isLinkDialogOpen}
        onOpenChange={setIsLinkDialogOpen}
        onConfirm={handleLinkConfirm}
      />
      <ImageDialog
        open={isImageDialogOpen}
        onOpenChange={setIsImageDialogOpen}
        onConfirm={handleImageConfirm}
      />
      <CodeBlockDialog
        open={isCodeBlockDialogOpen}
        onOpenChange={setIsCodeBlockDialogOpen}
        onConfirm={handleCodeBlockConfirm}
      />
    </>
  );
}
