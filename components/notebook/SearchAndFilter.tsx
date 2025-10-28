'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { NotebookType, NotebookFilters } from '@/types/notebook';
import {
  Search,
  Filter,
  X,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Calendar,
  Tag,
  FileText,
  Archive,
  Sparkles,
  Hash,
  Clock,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface SearchAndFilterProps {
  filters: NotebookFilters;
  onFiltersChange: (filters: NotebookFilters) => void;
  onSearch: (query: string) => void;
  projectId?: string;
  taskId?: string;
}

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

interface SearchSuggestion {
  suggestion: string;
  suggestion_type: 'title' | 'tag' | 'keyword';
  usage_count: number;
}

export function SearchAndFilter({
  filters,
  onFiltersChange,
  onSearch,
  projectId,
  taskId,
}: SearchAndFilterProps) {
  const [searchQuery, setSearchQuery] = useState(filters.search || '');
  const [selectedTags, setSelectedTags] = useState<string[]>(filters.tags || []);
  const [showFilters, setShowFilters] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // 获取搜索建议
  const fetchSuggestions = useCallback(async (query: string) => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    setIsLoadingSuggestions(true);
    try {
      const response = await fetch('/api/notebooks/search/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });

      if (response.ok) {
        const data = await response.json();
        setSuggestions(data.suggestions || []);
      }
    } catch (error) {
      console.error('Failed to fetch suggestions:', error);
    } finally {
      setIsLoadingSuggestions(false);
    }
  }, []);

  // 防抖搜索和获取建议
  useEffect(() => {
    const timer = setTimeout(() => {
      onSearch(searchQuery);
      if (searchQuery.trim()) {
        fetchSuggestions(searchQuery);
      } else {
        setSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, onSearch, fetchSuggestions]);

  // 处理键盘导航
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedSuggestionIndex((prev) =>
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedSuggestionIndex((prev) =>
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedSuggestionIndex >= 0) {
          const suggestion = suggestions[selectedSuggestionIndex];
          setSearchQuery(suggestion.suggestion);
          setShowSuggestions(false);
          setSelectedSuggestionIndex(-1);
        }
        break;
      case 'Escape':
        setShowSuggestions(false);
        setSelectedSuggestionIndex(-1);
        break;
    }
  };

  // 处理建议选择
  const handleSuggestionClick = (suggestion: SearchSuggestion) => {
    setSearchQuery(suggestion.suggestion);
    setShowSuggestions(false);
    setSelectedSuggestionIndex(-1);
    searchInputRef.current?.focus();
  };

  // 点击外部关闭建议
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(event.target as Node) &&
        !searchInputRef.current?.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleTypeChange = useCallback((type: string) => {
    onFiltersChange({
      ...filters,
      type: type === 'all' ? undefined : (type as NotebookType),
    });
  }, [filters, onFiltersChange]);

  const handleArchivedChange = useCallback((value: string) => {
    onFiltersChange({
      ...filters,
      is_archived: value === 'archived' ? true : value === 'active' ? false : undefined,
    });
  }, [filters, onFiltersChange]);

  const handleTagToggle = useCallback((tag: string) => {
    const newTags = selectedTags.includes(tag)
      ? selectedTags.filter((t: any) => t !== tag)
      : [...selectedTags, tag];

    setSelectedTags(newTags);
    onFiltersChange({
      ...filters,
      tags: newTags.length > 0 ? newTags : undefined,
    });
  }, [selectedTags, filters, onFiltersChange]);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedTags([]);
    onFiltersChange({
      project_id: projectId,
      task_id: taskId,
    });
    onSearch('');
  };

  // ✅ 修复无限循环: 创建稳定的事件处理器
  const handleSearchInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setShowSuggestions(true);
    setSelectedSuggestionIndex(-1);
  }, []);

  const handleSearchClear = useCallback(() => {
    setSearchQuery('');
    setSuggestions([]);
    setShowSuggestions(false);
  }, []);

  const handleSearchBadgeClear = useCallback(() => {
    setSearchQuery('');
  }, []);

  const handleTypeBadgeClear = useCallback(() => {
    handleTypeChange('all');
  }, [handleTypeChange]);

  const handleArchivedBadgeClear = useCallback(() => {
    handleArchivedChange('all');
  }, [handleArchivedChange]);

  // ✅ 修复无限循环: 为 suggestions map 创建稳定的处理器 Map
  const suggestionClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    suggestions.forEach((suggestion) => {
      const key = `${suggestion.suggestion_type}-${suggestion.suggestion}`;
      handlers.set(key, () => handleSuggestionClick(suggestion));
    });
    return handlers;
  }, [suggestions]);

  const suggestionHoverHandlers = useMemo(() => {
    const handlers = new Map<number, () => void>();
    suggestions.forEach((_, index) => {
      handlers.set(index, () => setSelectedSuggestionIndex(index));
    });
    return handlers;
  }, [suggestions]);

  const activeFilterCount = [
    filters.type,
    filters.tags?.length,
    filters.is_archived !== undefined,
    searchQuery,
  ].filter(Boolean).length;

  const availableTags = [
    '重要',
    '紧急',
    '待办',
    '已完成',
    '会议',
    '决策',
    '技术',
    '需求',
    '设计',
    'Bug',
    '优化',
    '文档',
  ];

  // ✅ 修复无限循环: 为 availableTags 创建稳定的点击处理器 Map（必须在 availableTags 定义后）
  const tagClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    availableTags.forEach((tag) => {
      handlers.set(tag, () => handleTagToggle(tag));
    });
    return handlers;
  }, [availableTags, handleTagToggle]);

  // ✅ 修复无限循环: 为 selectedTags 创建稳定的点击处理器 Map
  const selectedTagClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    selectedTags.forEach((tag) => {
      handlers.set(tag, () => handleTagToggle(tag));
    });
    return handlers;
  }, [selectedTags, handleTagToggle]);

  return (
    <div className="space-y-4">
      {/* 搜索栏 */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchInputRef}
            type="search"
            placeholder="搜索记事本标题、内容或标签..."
            value={searchQuery}
            onChange={handleSearchInputChange}
            onFocus={() => {
              if (searchQuery && suggestions.length > 0) {
                setShowSuggestions(true);
              }
            }}
            onKeyDown={handleKeyDown}
            className="pl-9 pr-10"
          />
          {searchQuery && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {isLoadingSuggestions && (
                <Sparkles className="h-4 w-4 animate-pulse text-primary" />
              )}
              <button
                onClick={handleSearchClear}
                className="hover:text-destructive"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* 搜索建议下拉框 */}
          {showSuggestions && suggestions.length > 0 && (
            <div
              ref={suggestionsRef}
              className="absolute top-full left-0 right-0 mt-1 bg-popover border rounded-md shadow-lg z-50 max-h-80 overflow-y-auto"
            >
              <div className="p-2 border-b">
                <p className="text-xs text-muted-foreground font-medium">搜索建议</p>
              </div>
              {suggestions.map((suggestion, index) => {
                const key = `${suggestion.suggestion_type}-${suggestion.suggestion}`;
                return (
                  <button
                    key={key}
                    className={cn(
                      "w-full px-3 py-2 text-left hover:bg-accent flex items-center justify-between group",
                      selectedSuggestionIndex === index && "bg-accent"
                    )}
                    onClick={suggestionClickHandlers.get(key)}
                    onMouseEnter={suggestionHoverHandlers.get(index)}
                  >
                  <div className="flex items-center gap-2">
                    {suggestion.suggestion_type === 'title' && (
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    )}
                    {suggestion.suggestion_type === 'tag' && (
                      <Tag className="h-4 w-4 text-muted-foreground" />
                    )}
                    {suggestion.suggestion_type === 'keyword' && (
                      <Hash className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span className="truncate">{suggestion.suggestion}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {suggestion.usage_count > 0 && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {suggestion.usage_count}
                      </span>
                    )}
                    <span className="opacity-0 group-hover:opacity-100">
                      选择
                    </span>
                  </div>
                </button>
                );
              })}
              <div className="p-2 border-t bg-muted/50">
                <p className="text-xs text-muted-foreground">
                  按 ↑↓ 导航，Enter 选择，Esc 关闭
                </p>
              </div>
            </div>
          )}
        </div>
        
        <Popover open={showFilters} onOpenChange={setShowFilters}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="gap-2">
              <Filter className="h-4 w-4" />
              筛选
              {activeFilterCount > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {activeFilterCount}
                </Badge>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-96" align="end">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold">筛选条件</h4>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="h-8 px-2 text-xs"
                >
                  清除全部
                </Button>
              </div>

              {/* 类型筛选 */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <FileText className="h-4 w-4" />
                  类型
                </label>
                <Select
                  value={filters.type || 'all'}
                  onValueChange={handleTypeChange}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">所有类型</SelectItem>
                    {typeOptions.map((option: any) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* 归档状态 */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Archive className="h-4 w-4" />
                  状态
                </label>
                <Select
                  value={
                    filters.is_archived === true
                      ? 'archived'
                      : filters.is_archived === false
                      ? 'active'
                      : 'all'
                  }
                  onValueChange={handleArchivedChange}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">所有状态</SelectItem>
                    <SelectItem value="active">活跃</SelectItem>
                    <SelectItem value="archived">已归档</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* 标签筛选 */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Tag className="h-4 w-4" />
                  标签
                </label>
                <div className="flex flex-wrap gap-2">
                  {availableTags.map((tag: any) => (
                    <Badge
                      key={tag}
                      variant={selectedTags.includes(tag) ? 'default' : 'outline'}
                      className="cursor-pointer transition-colors"
                      onClick={tagClickHandlers.get(tag)}
                    >
                      {tag}
                      {selectedTags.includes(tag) && (
                        <X className="ml-1 h-3 w-3" />
                      )}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* 活动筛选标签 */}
      {(activeFilterCount > 0 || searchQuery) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">当前筛选：</span>
          
          {searchQuery && (
            <Badge variant="secondary" className="gap-1">
              搜索: {searchQuery}
              <button
                onClick={handleSearchBadgeClear}
                className="ml-1 hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          
          {filters.type && (
            <Badge variant="secondary" className="gap-1">
              类型: {typeOptions.find((o) => o.value === filters.type)?.label}
              <button
                onClick={handleTypeBadgeClear}
                className="ml-1 hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          
          {filters.is_archived !== undefined && (
            <Badge variant="secondary" className="gap-1">
              {filters.is_archived ? '已归档' : '活跃'}
              <button
                onClick={handleArchivedBadgeClear}
                className="ml-1 hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          
          {selectedTags.map((tag: any) => (
            <Badge key={tag} variant="secondary" className="gap-1">
              {tag}
              <button
                onClick={selectedTagClickHandlers.get(tag)}
                className="ml-1 hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}

          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="h-7 text-xs"
          >
            清除全部
          </Button>
        </div>
      )}
    </div>
  );
}