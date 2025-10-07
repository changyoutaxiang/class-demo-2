'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Loader2, Save, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { MDEditor } from '@/lib/dynamic-imports';

export default function ProjectPreviewPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const conversationId = searchParams.get('conversationId');
  const [markdown, setMarkdown] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    if (conversationId) {
      const savedMarkdown = sessionStorage.getItem(`markdown_${conversationId}`);
      const savedHistory = sessionStorage.getItem(`conversation_${conversationId}`);

      if (savedMarkdown) {
        setMarkdown(savedMarkdown);
        setLoading(false);
      } else if (savedHistory) {
        generateMarkdown(JSON.parse(savedHistory));
      } else {
        toast({
          title: '错误',
          description: '无法加载对话历史',
          variant: 'destructive'
        });
        router.push('/ai');
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const generateMarkdown = async (conversationHistory: any[]) => {
    try {
      setLoading(true);
      const response = await fetch('/api/ai/generate-markdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId,
          conversationHistory
        })
      });

      const data = await response.json();

      if (data.success) {
        setMarkdown(data.markdown);
        sessionStorage.setItem(`markdown_${conversationId}`, data.markdown);
      } else {
        throw new Error(data.error || '生成失败');
      }
    } catch (error: unknown) {
      toast({
        title: '生成失败',
        description: error instanceof Error ? error.message : '生成失败',
        variant: 'destructive'
      });
      router.push('/ai');
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    const savedHistory = sessionStorage.getItem(`conversation_${conversationId}`);
    if (savedHistory) {
      setRegenerating(true);
      await generateMarkdown(JSON.parse(savedHistory));
      setRegenerating(false);
      toast({
        title: '重新生成成功',
        description: '已生成新的项目计划'
      });
    }
  };

  const handleCreate = async () => {
    if (!markdown.trim()) {
      toast({
        title: '内容为空',
        description: '请先生成或编辑项目内容',
        variant: 'destructive'
      });
      return;
    }

    try {
      setCreating(true);
      const response = await fetch('/api/ai/create-from-markdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          markdown,
          conversationId
        })
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: '创建成功',
          description: `已创建项目和 ${data.createdCounts?.tasks || 0} 个任务`
        });

        sessionStorage.removeItem(`markdown_${conversationId}`);
        sessionStorage.removeItem(`conversation_${conversationId}`);

        setTimeout(() => {
          router.push(`/kanban?projectId=${data.projectId}`);
        }, 1000);
      } else {
        throw new Error(data.error || '创建失败');
      }
    } catch (error: unknown) {
      toast({
        title: '创建失败',
        description: error instanceof Error ? error.message : '创建失败',
        variant: 'destructive'
      });
    } finally {
      setCreating(false);
    }
  };

  const handleBack = () => {
    if (confirm('确定要返回吗？未保存的更改将丢失。')) {
      router.push('/ai');
    }
  };

  const handleSaveDraft = () => {
    if (conversationId) {
      sessionStorage.setItem(`markdown_${conversationId}`, markdown);
      toast({
        title: '已保存草稿',
        description: '你的更改已保存到本地'
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-lg text-muted-foreground">
            AI 正在生成项目计划...
          </p>
          <p className="text-sm text-muted-foreground mt-2">
            这可能需要 5-10 秒
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleBack}
              className="gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              返回对话
            </Button>
            <div className="h-6 w-px bg-border" />
            <h1 className="text-xl font-semibold">项目计划草稿</h1>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSaveDraft}
              className="gap-2"
            >
              <Save className="h-4 w-4" />
              保存草稿
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRegenerate}
              disabled={regenerating}
              className="gap-2"
            >
              {regenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  重新生成中...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  重新生成
                </>
              )}
            </Button>
            <Button
              onClick={handleCreate}
              disabled={creating}
              className="gap-2 bg-blue-600 hover:bg-blue-700 text-white"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  创建中...
                </>
              ) : (
                '确认创建项目'
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-hidden" data-color-mode="dark">
        <MDEditor
          value={markdown}
          onChange={(val) => setMarkdown(val || '')}
          height="100%"
          preview="live"
          hideToolbar={false}
          enableScroll={true}
          visibleDragbar={false}
        />
      </div>

      {/* Footer Tips */}
      <div className="border-t bg-muted/50 px-6 py-3">
        <p className="text-sm text-muted-foreground">
          💡 提示：你可以直接编辑左侧的 Markdown 内容，右侧会实时预览效果。
          确认无误后点击&quot;确认创建项目&quot;。
        </p>
      </div>
    </div>
  );
}