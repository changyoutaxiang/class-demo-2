'use client';

import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Placeholder from '@tiptap/extension-placeholder';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { Markdown } from 'tiptap-markdown';
import { createLowlight } from 'lowlight';
import { useEffect, useCallback, useRef } from 'react';
import { debounce } from 'lodash-es';

// 导入常用语言的语法高亮
import typescript from 'highlight.js/lib/languages/typescript';
import javascript from 'highlight.js/lib/languages/javascript';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/sql';
import bash from 'highlight.js/lib/languages/bash';
import json from 'highlight.js/lib/languages/json';

// 创建 lowlight 实例
const lowlight = createLowlight();

// 注册语言
lowlight.register('typescript', typescript);
lowlight.register('javascript', javascript);
lowlight.register('python', python);
lowlight.register('sql', sql);
lowlight.register('bash', bash);
lowlight.register('json', json);

export interface NotebookMetadata {
  summary?: string;
  keywords?: string[];
  entities?: {
    people?: string[];
    projects?: string[];
    tasks?: string[];
    technologies?: string[];
  };
  sentiment?: 'positive' | 'neutral' | 'negative';
  priority?: 'urgent' | 'high' | 'medium' | 'low';
  actionItems?: string[];
  decisions?: string[];
  quality_score?: number;
}

export interface TiptapEditorProps {
  /** 初始 Markdown 内容 */
  initialContent?: string;
  /** 占位符文本 */
  placeholder?: string;
  /** 内容变化回调（返回 Markdown） */
  onChange?: (markdown: string) => void;
  /** 编辑器实例回调 */
  onEditorReady?: (editor: Editor) => void;
  /** 是否可编辑 */
  editable?: boolean;
  /** 自定义类名 */
  className?: string;
  /** 自动保存延迟（毫秒） */
  autoSaveDelay?: number;
}

/**
 * AI-Friendly Tiptap 编辑器组件
 * 
 * 核心特性：
 * 1. Markdown 为底层存储格式
 * 2. 结构化内容（标题、列表、任务、代码块）
 * 3. 支持快捷键（Cmd+B, Cmd+I, Cmd+K, Cmd+S）
 * 4. 自动保存与防抖
 * 5. 代码高亮
 */
export function TiptapEditor({
  initialContent = '',
  placeholder = '开始记录项目知识...',
  onChange,
  onEditorReady,
  editable = true,
  className = '',
  autoSaveDelay = 3000,
}: TiptapEditorProps) {
  const isInitializedRef = useRef(false);

  // 创建防抖的 onChange 回调
  const debouncedOnChange = useCallback(
    debounce((markdown: string) => {
      onChange?.(markdown);
    }, autoSaveDelay),
    [onChange, autoSaveDelay]
  );

  const editor = useEditor({
    extensions: [
      // 基础扩展包（段落、标题、粗体、斜体等）
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3, 4], // 支持 H1-H4
        },
        codeBlock: false, // 禁用默认代码块，使用 lowlight 版本
      }),
      
      // 任务列表（支持嵌套）
      TaskList,
      TaskItem.configure({
        nested: true,
        HTMLAttributes: {
          class: 'flex items-start gap-2 my-1',
        },
      }),
      
      // 代码块（带语法高亮）
      CodeBlockLowlight.configure({
        lowlight,
        defaultLanguage: 'typescript',
        HTMLAttributes: {
          class: 'bg-gray-900 text-gray-100 rounded-lg p-4 my-4 overflow-x-auto',
        },
      }),
      
      // 链接
      Link.configure({
        openOnClick: false, // 编辑模式下不自动打开链接
        HTMLAttributes: {
          class: 'text-blue-500 hover:text-blue-600 underline cursor-pointer',
        },
      }),
      
      // 图片
      Image.configure({
        HTMLAttributes: {
          class: 'rounded-lg max-w-full h-auto my-4',
        },
      }),
      
      // 占位符
      Placeholder.configure({
        placeholder,
        showOnlyWhenEditable: true,
        emptyEditorClass: 'is-editor-empty',
      }),
      
      // Markdown 支持（核心！）
      Markdown.configure({
        html: false, // 不允许 HTML，保持纯 Markdown
        transformPastedText: true, // 粘贴时自动转换
        transformCopiedText: true, // 复制时自动转换
      }),
    ],
    
    content: initialContent || '<p></p>', // 确保有初始内容
    editable,
    
    // 内容更新回调
    onUpdate: ({ editor }) => {
      // 获取 Markdown 格式的内容
      // 使用类型断言来访问 markdown storage
      const storage = editor.storage as any;
      const markdown = storage.markdown?.getMarkdown?.() || editor.getText();
      debouncedOnChange(markdown);
    },
    
    // 编辑器创建完成回调
    onCreate: ({ editor }) => {
      console.log('Tiptap 编辑器初始化完成', {
        editable: editor.isEditable,
        content: editor.getText(),
      });
      
      // 设置初始内容
      if (initialContent && !isInitializedRef.current) {
        editor.commands.setContent(initialContent);
        isInitializedRef.current = true;
      }
      
      // 自动聚焦到编辑器
      setTimeout(() => {
        editor.commands.focus();
      }, 100);
      
      onEditorReady?.(editor);
    },
  });

  // 当 initialContent 变化时更新编辑器内容
  useEffect(() => {
    if (editor && initialContent && !isInitializedRef.current) {
      editor.commands.setContent(initialContent);
      isInitializedRef.current = true;
    }
  }, [editor, initialContent]);

  // 当 editable 属性变化时更新编辑器
  useEffect(() => {
    if (editor) {
      editor.setEditable(editable);
    }
  }, [editor, editable]);

  // 添加快捷键支持
  useEffect(() => {
    if (!editor) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + K: 添加链接
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        const url = window.prompt('输入链接地址:');
        if (url) {
          editor.chain().focus().setLink({ href: url }).run();
        }
      }

      // Cmd/Ctrl + Shift + X: 删除线（如果需要）
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'x') {
        e.preventDefault();
        editor.chain().focus().toggleStrike().run();
      }

      // Cmd/Ctrl + `: 行内代码
      if ((e.metaKey || e.ctrlKey) && e.key === '`') {
        e.preventDefault();
        editor.chain().focus().toggleCode().run();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [editor]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      debouncedOnChange.cancel();
      editor?.destroy();
    };
  }, [editor, debouncedOnChange]);

  if (!editor) {
    return (
      <div className="flex items-center justify-center h-32 text-gray-400">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          <span>加载编辑器...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`tiptap-editor-wrapper ${className}`}>
      {/* 调试信息 */}
      <div className="text-xs text-gray-500 mb-2 p-2 bg-gray-800 rounded">
        编辑器状态: 
        {editor.isEditable ? ' ✅ 可编辑' : ' ❌ 不可编辑'} |
        {editor.isFocused ? ' ✅ 已聚焦' : ' ⚪ 未聚焦'} |
        内容长度: {editor.getText().length}
      </div>
      
      <div 
        onClick={() => {
          console.log('点击编辑区域');
          editor.commands.focus();
        }}
        className="border-2 border-dashed border-blue-500 rounded-lg p-4"
        style={{ minHeight: '400px' }}
      >
        <EditorContent 
          editor={editor}
          className="prose prose-invert max-w-none focus:outline-none"
        />
      </div>
      
      <style jsx global>{`
        /* 编辑器基础样式 */
        .tiptap-editor-wrapper {
          min-height: 400px;
        }

        .ProseMirror {
          min-height: 350px;
          padding: 1rem;
          outline: none !important;
          border: none !important;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
          line-height: 1.75;
          color: #e5e7eb;
          cursor: text;
          background: transparent;
          width: 100%;
          position: relative;
        }
        
        .ProseMirror:focus,
        .ProseMirror:focus-visible {
          outline: none !important;
          ring: 0 !important;
          box-shadow: none !important;
        }
        
        .ProseMirror * {
          cursor: text;
        }

        /* 占位符样式 */
        .ProseMirror p.is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          float: left;
          color: #6b7280;
          pointer-events: none;
          height: 0;
        }

        /* 标题样式 */
        .ProseMirror h1 {
          font-size: 2em;
          font-weight: 700;
          margin-top: 0.67em;
          margin-bottom: 0.67em;
          line-height: 1.2;
        }

        .ProseMirror h2 {
          font-size: 1.5em;
          font-weight: 600;
          margin-top: 0.83em;
          margin-bottom: 0.83em;
          line-height: 1.3;
        }

        .ProseMirror h3 {
          font-size: 1.25em;
          font-weight: 600;
          margin-top: 1em;
          margin-bottom: 1em;
          line-height: 1.4;
        }

        .ProseMirror h4 {
          font-size: 1.1em;
          font-weight: 600;
          margin-top: 1.33em;
          margin-bottom: 1.33em;
          line-height: 1.5;
        }

        /* 段落样式 */
        .ProseMirror p {
          margin: 0.75em 0;
        }

        /* 列表样式 */
        .ProseMirror ul,
        .ProseMirror ol {
          padding-left: 2em;
          margin: 0.75em 0;
        }

        .ProseMirror ul {
          list-style-type: disc;
        }

        .ProseMirror ol {
          list-style-type: decimal;
        }

        .ProseMirror li {
          margin: 0.25em 0;
        }

        /* 任务列表样式 */
        .ProseMirror ul[data-type="taskList"] {
          list-style: none;
          padding-left: 0;
        }

        .ProseMirror ul[data-type="taskList"] li {
          display: flex;
          align-items: flex-start;
          gap: 0.5rem;
        }

        .ProseMirror ul[data-type="taskList"] li > label {
          flex: 0 0 auto;
          margin-right: 0.5rem;
          user-select: none;
        }

        .ProseMirror ul[data-type="taskList"] li > div {
          flex: 1 1 auto;
        }

        .ProseMirror ul[data-type="taskList"] input[type="checkbox"] {
          cursor: pointer;
          width: 1.2em;
          height: 1.2em;
          margin-top: 0.2em;
        }

        /* 引用样式 */
        .ProseMirror blockquote {
          border-left: 4px solid #3b82f6;
          padding-left: 1em;
          margin-left: 0;
          font-style: italic;
          color: #9ca3af;
        }

        /* 代码块样式 */
        .ProseMirror pre {
          background: #1f2937;
          border-radius: 0.5rem;
          padding: 1rem;
          overflow-x: auto;
          margin: 1rem 0;
        }

        .ProseMirror pre code {
          background: none;
          color: inherit;
          font-size: 0.9em;
          padding: 0;
        }

        /* 行内代码样式 */
        .ProseMirror code {
          background: #374151;
          border-radius: 0.25rem;
          padding: 0.2em 0.4em;
          font-size: 0.9em;
          font-family: 'Courier New', Courier, monospace;
        }

        /* 链接样式 */
        .ProseMirror a {
          color: #3b82f6;
          text-decoration: underline;
          cursor: pointer;
        }

        .ProseMirror a:hover {
          color: #2563eb;
        }

        /* 图片样式 */
        .ProseMirror img {
          max-width: 100%;
          height: auto;
          border-radius: 0.5rem;
          margin: 1rem 0;
        }

        /* 水平分割线样式 */
        .ProseMirror hr {
          border: none;
          border-top: 2px solid #374151;
          margin: 2rem 0;
        }

        /* 选中样式 */
        .ProseMirror ::selection {
          background: #3b82f6;
          color: white;
        }

        /* 焦点样式 */
        .ProseMirror:focus {
          outline: none;
        }
      `}</style>
    </div>
  );
}

/**
 * 从编辑器实例获取 Markdown 内容
 */
export function getMarkdownFromEditor(editor: Editor): string {
  const storage = editor.storage as any;
  return storage.markdown?.getMarkdown?.() || editor.getText();
}

/**
 * 设置编辑器内容（Markdown 格式）
 */
export function setEditorMarkdown(editor: Editor, markdown: string): void {
  editor.commands.setContent(markdown);
}
