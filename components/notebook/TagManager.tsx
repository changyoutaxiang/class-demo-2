'use client';

import { useState, useEffect, KeyboardEvent, useCallback, useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { X, Tag, Plus } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

interface TagManagerProps {
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  suggestions?: string[];
  maxTags?: number;
  placeholder?: string;
}

export function TagManager({
  tags = [],
  onTagsChange,
  suggestions = [],
  maxTags = 10,
  placeholder = '输入标签名称后按回车',
}: TagManagerProps) {
  const [inputValue, setInputValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filteredSuggestions, setFilteredSuggestions] = useState<string[]>([]);

  useEffect(() => {
    if (inputValue && suggestions.length > 0) {
      const filtered = suggestions.filter(
        (s) => 
          s.toLowerCase().includes(inputValue.toLowerCase()) &&
          !tags.includes(s)
      );
      setFilteredSuggestions(filtered);
      setShowSuggestions(filtered.length > 0);
    } else {
      setShowSuggestions(false);
    }
  }, [inputValue, suggestions, tags]);

  // ✅ 修复无限循环: 使用 useCallback 创建稳定的事件处理器
  const handleAddTag = useCallback((tag: string) => {
    const trimmedTag = tag.trim();
    if (
      trimmedTag &&
      !tags.includes(trimmedTag) &&
      tags.length < maxTags
    ) {
      onTagsChange([...tags, trimmedTag]);
      setInputValue('');
      setShowSuggestions(false);
    }
  }, [tags, maxTags, onTagsChange]);

  const handleRemoveTag = useCallback((tagToRemove: string) => {
    onTagsChange(tags.filter(tag => tag !== tagToRemove));
  }, [tags, onTagsChange]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag(inputValue);
    } else if (e.key === 'Backspace' && !inputValue && tags.length > 0) {
      // 删除最后一个标签
      handleRemoveTag(tags[tags.length - 1]);
    }
  }, [inputValue, tags, handleAddTag, handleRemoveTag]);

  const handleSuggestionClick = useCallback((suggestion: string) => {
    handleAddTag(suggestion);
  }, [handleAddTag]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
  }, []);

  // 为标签删除按钮创建 Map
  const removeTagHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    tags.forEach((tag) => {
      handlers.set(tag, () => handleRemoveTag(tag));
    });
    return handlers;
  }, [tags, handleRemoveTag]);

  // 为建议标签点击创建 Map
  const suggestionClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    filteredSuggestions.forEach((suggestion) => {
      handlers.set(suggestion, () => handleSuggestionClick(suggestion));
    });
    return handlers;
  }, [filteredSuggestions, handleSuggestionClick]);

  // 为快速添加按钮创建 Map
  const quickAddHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    const availableSuggestions = suggestions.filter(s => !tags.includes(s)).slice(0, 5);
    availableSuggestions.forEach((suggestion) => {
      handlers.set(suggestion, () => handleAddTag(suggestion));
    });
    return handlers;
  }, [suggestions, tags, handleAddTag]);

  // 预定义的标签颜色
  const colorClasses = [
    'bg-blue-100 text-blue-800 hover:bg-blue-200',
    'bg-green-100 text-green-800 hover:bg-green-200',
    'bg-purple-100 text-purple-800 hover:bg-purple-200',
    'bg-yellow-100 text-yellow-800 hover:bg-yellow-200',
    'bg-pink-100 text-pink-800 hover:bg-pink-200',
    'bg-indigo-100 text-indigo-800 hover:bg-indigo-200',
  ];

  const getTagColorClass = (index: number) => {
    return colorClasses[index % colorClasses.length];
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Tag className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium">标签</span>
        <span className="text-xs text-muted-foreground">
          ({tags.length}/{maxTags})
        </span>
      </div>
      
      <div className="flex flex-wrap gap-2">
        {tags.map((tag, index) => (
          <Badge
            key={tag}
            variant="secondary"
            className={`${getTagColorClass(index)} cursor-pointer transition-colors`}
          >
            {tag}
            <button
              onClick={removeTagHandlers.get(tag)}
              className="ml-1 hover:text-destructive"
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))}
        
        {tags.length < maxTags && (
          <Popover open={showSuggestions} onOpenChange={setShowSuggestions}>
            <PopoverTrigger asChild>
              <div className="relative">
                <Input
                  type="text"
                  value={inputValue}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder={placeholder}
                  className="h-7 w-40"
                />
              </div>
            </PopoverTrigger>
            
            {showSuggestions && (
              <PopoverContent className="w-40 p-2" align="start">
                <div className="space-y-1">
                  {filteredSuggestions.map(suggestion => (
                    <button
                      key={suggestion}
                      onClick={suggestionClickHandlers.get(suggestion)}
                      className="flex w-full items-center rounded px-2 py-1 text-sm hover:bg-accent hover:text-accent-foreground"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </PopoverContent>
            )}
          </Popover>
        )}
      </div>
      
      {/* 常用标签快速添加 */}
      {suggestions.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">常用标签：</p>
          <div className="flex flex-wrap gap-1">
            {suggestions
              .filter(s => !tags.includes(s))
              .slice(0, 5)
              .map(suggestion => (
                <Button
                  key={suggestion}
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  onClick={quickAddHandlers.get(suggestion)}
                >
                  <Plus className="mr-1 h-3 w-3" />
                  {suggestion}
                </Button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}