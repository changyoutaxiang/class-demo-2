'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  X, 
  Plus, 
  Sparkles, 
  Loader2,
  Tag as TagIcon,
  Check,
  TrendingUp,
  Lightbulb
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface TagsManagerProps {
  notebookId: string;
  currentTags: string[];
  content: string;
  title?: string;
  notebookType?: string;
  onTagsChange: (tags: string[]) => void;
  className?: string;
}

export function TagsManager({
  notebookId,
  currentTags,
  content,
  title,
  notebookType,
  onTagsChange,
  className,
}: TagsManagerProps) {
  const [tags, setTags] = useState<string[]>(currentTags || []);
  const [suggestedTags, setSuggestedTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isLoadingSmartSuggestions, setIsLoadingSmartSuggestions] = useState(false);
  const [smartSuggestions, setSmartSuggestions] = useState<string[]>([]);

  // 生成 AI 标签建议
  const handleGenerateTags = async () => {
    if (!content || content.trim().length < 20) {
      toast.error('内容太短，无法生成标签');
      return;
    }

    setIsGenerating(true);
    setShowSuggestions(true);

    try {
      const response = await fetch('/api/ai/generate-tags', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content,
          title,
          notebookType,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '生成标签失败');
      }

      // 过滤掉已经存在的标签
      const newSuggestions = data.tags.filter(
        (tag: string) => !tags.includes(tag)
      );

      setSuggestedTags(newSuggestions);

      if (newSuggestions.length === 0) {
        toast.info('所有建议的标签都已存在');
      } else {
        toast.success(`AI 生成了 ${newSuggestions.length} 个标签建议`);
      }
    } catch (error) {
      console.error('Generate tags error:', error);
      toast.error('AI生成标签失败');
    } finally {
      setIsGenerating(false);
    }
  };

  // 添加标签
  const handleAddTag = useCallback((tag: string) => {
    const trimmedTag = tag.trim();

    if (!trimmedTag) {
      return;
    }

    if (tags.includes(trimmedTag)) {
      toast.error('标签已存在');
      return;
    }

    if (trimmedTag.length > 15) {
      toast.error('标签长度不能超过15个字符');
      return;
    }

    const newTags = [...tags, trimmedTag];
    setTags(newTags);
    onTagsChange(newTags);
    setNewTag('');
    toast.success('标签已添加');
  }, [tags, onTagsChange]);

  // 从建议中添加标签
  const handleAddSuggestedTag = useCallback((tag: string) => {
    handleAddTag(tag);
    setSuggestedTags(prev => prev.filter(t => t !== tag));
  }, [handleAddTag]);

  // 删除标签
  const handleRemoveTag = useCallback((tagToRemove: string) => {
    const newTags = tags.filter(tag => tag !== tagToRemove);
    setTags(newTags);
    onTagsChange(newTags);
    toast.success('标签已删除');
  }, [tags, onTagsChange]);

  // 处理键盘事件
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag(newTag);
    }
  };

  // 获取智能推荐标签
  const handleSmartSuggest = async () => {
    setIsLoadingSmartSuggestions(true);
    try {
      const response = await fetch('/api/ai/suggest-tags', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          notebookId,
          currentTags: tags,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '推荐失败');
      }

      const recommended = data.suggestions?.recommended || [];
      const newSuggestions = recommended
        .map((item: any) => item.tag)
        .filter((tag: string) => !tags.includes(tag));

      setSmartSuggestions(newSuggestions);

      if (newSuggestions.length === 0) {
        toast.info('暂无更多标签推荐');
      } else {
        toast.success(`找到 ${newSuggestions.length} 个智能推荐标签`);
      }
    } catch (error) {
      console.error('Smart suggest error:', error);
      toast.error('智能推荐失败');
    } finally {
      setIsLoadingSmartSuggestions(false);
    }
  };

  // ✅ 修复无限循环: 创建稳定的事件处理器
  const handleNewTagChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setNewTag(e.target.value);
  }, []);

  const handleAddNewTag = useCallback(() => {
    handleAddTag(newTag);
  }, [newTag, handleAddTag]);

  // 为当前标签删除按钮创建 Map
  const removeTagHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    tags.forEach((tag) => {
      handlers.set(tag, () => handleRemoveTag(tag));
    });
    return handlers;
  }, [tags, handleRemoveTag]);

  // 为AI生成标签创建 Map
  const addSuggestedTagHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    suggestedTags.forEach((tag) => {
      handlers.set(tag, () => handleAddSuggestedTag(tag));
    });
    return handlers;
  }, [suggestedTags, handleAddSuggestedTag]);

  // 为智能推荐标签创建 Map
  const addSmartSuggestionHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    smartSuggestions.forEach((tag) => {
      handlers.set(tag, () => {
        handleAddTag(tag);
        setSmartSuggestions(prev => prev.filter(t => t !== tag));
      });
    });
    return handlers;
  }, [smartSuggestions, handleAddTag]);

  return (
    <Card className={cn('w-full', className)}>
      <CardHeader>
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2">
            <TagIcon className="h-4 w-4" />
            标签管理
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSmartSuggest}
              disabled={isLoadingSmartSuggestions}
              className="text-blue-600 border-blue-200 hover:bg-blue-50 hover:text-blue-700"
            >
              {isLoadingSmartSuggestions ? (
                <>
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  推荐中...
                </>
              ) : (
                <>
                  <Lightbulb className="mr-2 h-3.5 w-3.5" />
                  智能推荐
                </>
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleGenerateTags}
              disabled={isGenerating}
              className="text-purple-600 border-purple-200 hover:bg-purple-50 hover:text-purple-700"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  生成中...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-3.5 w-3.5" />
                  AI 生成
                </>
              )}
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* 当前标签 */}
        <div>
          <div className="text-sm font-medium mb-2">当前标签</div>
          <div className="flex flex-wrap gap-2">
            {tags.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                暂无标签，点击下方添加或使用 AI 生成
              </div>
            ) : (
              tags.map((tag) => (
                <Badge
                  key={tag}
                  variant="secondary"
                  className="pl-2.5 pr-1 py-1 flex items-center gap-1 hover:bg-secondary/80"
                >
                  <span>{tag}</span>
                  <button
                    onClick={removeTagHandlers.get(tag)}
                    className="ml-1 rounded-full hover:bg-background/50 p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))
            )}
          </div>
        </div>

        {/* AI 生成标签 */}
        {showSuggestions && suggestedTags.length > 0 && (
          <div>
            <div className="text-sm font-medium mb-2 flex items-center gap-1 text-purple-600">
              <Sparkles className="h-3.5 w-3.5" />
              AI 生成标签
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestedTags.map((tag) => (
                <Badge
                  key={tag}
                  variant="outline"
                  className="pl-2.5 pr-1 py-1 flex items-center gap-1 border-purple-200 text-purple-700 hover:bg-purple-50 cursor-pointer"
                  onClick={addSuggestedTagHandlers.get(tag)}
                >
                  <span>{tag}</span>
                  <Plus className="h-3 w-3" />
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* 智能推荐标签 */}
        {smartSuggestions.length > 0 && (
          <div>
            <div className="text-sm font-medium mb-2 flex items-center gap-1 text-blue-600">
              <TrendingUp className="h-3.5 w-3.5" />
              智能推荐（基于相似笔记）
            </div>
            <div className="flex flex-wrap gap-2">
              {smartSuggestions.map((tag) => (
                <Badge
                  key={tag}
                  variant="outline"
                  className="pl-2.5 pr-1 py-1 flex items-center gap-1 border-blue-200 text-blue-700 hover:bg-blue-50 cursor-pointer"
                  onClick={addSmartSuggestionHandlers.get(tag)}
                >
                  <span>{tag}</span>
                  <Plus className="h-3 w-3" />
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* 手动添加标签 */}
        <div>
          <div className="text-sm font-medium mb-2">添加新标签</div>
          <div className="flex gap-2">
            <Input
              value={newTag}
              onChange={handleNewTagChange}
              onKeyDown={handleKeyDown}
              placeholder="输入标签名称（2-15字符）"
              maxLength={15}
              className="flex-1"
            />
            <Button
              onClick={handleAddNewTag}
              disabled={!newTag.trim()}
              size="sm"
            >
              <Plus className="h-4 w-4 mr-1" />
              添加
            </Button>
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            提示：按 Enter 键快速添加标签
          </div>
        </div>

        {/* 标签统计 */}
        <div className="pt-3 border-t text-xs text-muted-foreground">
          已使用 {tags.length} 个标签
          {tags.length >= 10 && ' · 建议不超过10个标签以保持整洁'}
        </div>
      </CardContent>
    </Card>
  );
}
