'use client';

import { useState, useEffect } from 'react';
import { Star, Trash2, MoreVertical, Share2, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TiptapEditor } from '@/components/notebook/TiptapEditor';
import { EditorToolbar } from '@/components/notebook/EditorToolbar';
import { useNotebookStore } from '@/store/notebookStore';
import type { Editor } from '@tiptap/react';

interface NotebookEditorProps {
  notebookId: string | null;
}

export function NotebookEditor({ notebookId }: NotebookEditorProps) {
  const { notebooks, updateNotebook } = useNotebookStore();
  const [isSaving, setIsSaving] = useState(false);
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);
  
  const currentNotebook = notebooks.find((nb) => nb.id === notebookId);

  const handleContentChange = async (markdown: string) => {
    if (!currentNotebook) return;

    setIsSaving(true);
    try {
      await updateNotebook(currentNotebook.id, {
        content: markdown,
      });
    } catch (error) {
      console.error('保存笔记失败:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleFavorite = async () => {
    if (!currentNotebook) return;
    
    await updateNotebook(currentNotebook.id, {
      is_favorite: !currentNotebook.is_favorite,
    });
  };

  const handleDelete = async () => {
    if (!currentNotebook) return;
    
    if (confirm('确定要删除这个笔记吗？')) {
      // TODO: 实现删除功能
      console.log('删除笔记:', currentNotebook.id);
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
      {/* 顶部工具栏 */}
      <div className="border-b border-border px-6 py-3 flex items-center justify-between">
        <div className="flex-1">
          <input
            type="text"
            value={currentNotebook.title}
            onChange={(e) =>
              updateNotebook(currentNotebook.id, { title: e.target.value })
            }
            className="text-lg font-semibold bg-transparent border-none focus:outline-none focus:ring-0 w-full text-foreground"
            placeholder="无标题笔记"
          />
        </div>

        <div className="flex items-center gap-2">
          {isSaving && (
            <span className="text-xs text-muted-foreground">保存中...</span>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleToggleFavorite}
            className={currentNotebook.is_favorite ? 'text-yellow-500' : ''}
          >
            <Star
              className="h-4 w-4"
              fill={currentNotebook.is_favorite ? 'currentColor' : 'none'}
            />
          </Button>
          <Button variant="ghost" size="sm">
            <Share2 className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm">
            <History className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleDelete}>
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 编辑器工具栏 */}
      {editorInstance && (
        <div className="border-b border-border px-6 py-2">
          <EditorToolbar editor={editorInstance} />
        </div>
      )}

      {/* 编辑器主体 */}
      <div className="flex-1 overflow-y-auto">
        <TiptapEditor
          initialContent={currentNotebook.content || ''}
          placeholder="开始编写你的笔记..."
          onChange={handleContentChange}
          onEditorReady={setEditorInstance}
          className="px-8 py-6"
        />
      </div>
    </div>
  );
}
