/**
 * Notebook 组件类型定义
 *
 * 将类型定义独立于实现,避免循环依赖和懒加载问题
 */

import type { Editor } from '@tiptap/react';

/**
 * Notebook 元数据接口
 * 用于AI分析和智能推荐
 */
export interface NotebookMetadata {
  /** AI生成的摘要 */
  summary?: string;
  /** 关键词标签 */
  keywords?: string[];
  /** 实体识别 */
  entities?: {
    people?: string[];
    projects?: string[];
    tasks?: string[];
    technologies?: string[];
  };
  /** 情感分析 */
  sentiment?: 'positive' | 'neutral' | 'negative';
  /** 优先级 */
  priority?: 'urgent' | 'high' | 'medium' | 'low';
  /** 行动项 */
  actionItems?: string[];
  /** 决策记录 */
  decisions?: string[];
  /** 质量评分 (0-1) */
  quality_score?: number;
}

/**
 * Tiptap 编辑器组件 Props
 */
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
 * Markdown 预览组件 Props
 */
export interface MarkdownPreviewProps {
  /** Markdown 内容 */
  content: string;
}
