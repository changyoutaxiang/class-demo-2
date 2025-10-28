'use client';

import { useState, useCallback, useMemo } from 'react';
import { X, Star, Calendar, Tag, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import type { NotebookFilters as FilterType } from '@/lib/filters/notebook-filters';
import { cn } from '@/lib/utils';

interface NotebookFiltersProps {
  // 当前筛选条件
  filters: FilterType;
  // 筛选条件变更回调
  onFiltersChange: (filters: FilterType) => void;
  // 可用的标签列表
  availableTags?: string[];
  // 可用的文档类型列表
  availableTypes?: string[];
}

export function NotebookFilters({
  filters,
  onFiltersChange,
  availableTags = [],
  availableTypes = [],
}: NotebookFiltersProps) {
  const [isOpen, setIsOpen] = useState(false);

  // 更新单个筛选条件（用 useCallback 包装以避免依赖警告）
  const updateFilter = useCallback(<K extends keyof FilterType>(
    key: K,
    value: FilterType[K]
  ) => {
    onFiltersChange({
      ...filters,
      [key]: value,
    });
  }, [filters, onFiltersChange]);

  // 切换标签（用 useCallback 包装以避免依赖警告）
  const toggleTag = useCallback((tag: string) => {
    const currentTags = filters.tags || [];
    const newTags = currentTags.includes(tag)
      ? currentTags.filter(t => t !== tag)
      : [...currentTags, tag];

    updateFilter('tags', newTags.length > 0 ? newTags : undefined);
  }, [filters.tags, updateFilter]);

  // 清除所有筛选
  const clearAll = useCallback(() => {
    onFiltersChange({
      projectOrGroupId: filters.projectOrGroupId, // 保留项目/项目组筛选
      projects: filters.projects,
    });
  }, [onFiltersChange, filters.projectOrGroupId, filters.projects]);

  // ✅ 修复无限循环: 创建稳定的事件处理器
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    updateFilter('search', e.target.value || undefined);
  }, [updateFilter]);

  const handleSearchClear = useCallback(() => {
    updateFilter('search', undefined);
  }, [updateFilter]);

  const handleToggleFavorite = useCallback(() => {
    updateFilter('isFavorite', filters.isFavorite ? undefined : true);
  }, [updateFilter, filters.isFavorite]);

  const handleDateRangeClear = useCallback(() => {
    updateFilter('dateRange', undefined);
  }, [updateFilter]);

  const handleLast7Days = useCallback(() => {
    const today = new Date();
    today.setDate(today.getDate() - 7);
    updateFilter('dateRange', { start: today });
  }, [updateFilter]);

  const handleLast30Days = useCallback(() => {
    const today = new Date();
    today.setDate(today.getDate() - 30);
    updateFilter('dateRange', { start: today });
  }, [updateFilter]);

  // ✅ 为标签和文档类型创建稳定的点击处理器 Map
  const tagClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    availableTags.forEach(tag => {
      handlers.set(tag, () => toggleTag(tag));
    });
    return handlers;
  }, [availableTags, toggleTag]);

  const typeClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    availableTypes.forEach(type => {
      handlers.set(type, () => {
        updateFilter('documentType', filters.documentType === type ? undefined : type);
      });
    });
    return handlers;
  }, [availableTypes, filters.documentType, updateFilter]);

  // 计算活跃筛选器数量
  const activeFiltersCount = [
    filters.search,
    filters.tags && filters.tags.length > 0,
    filters.isFavorite,
    filters.documentType,
    filters.dateRange,
  ].filter(Boolean).length;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="relative"
        >
          <Tag className="h-4 w-4 mr-1" />
          筛选
          {activeFiltersCount > 0 && (
            <Badge
              variant="destructive"
              className="ml-2 h-5 w-5 p-0 flex items-center justify-center rounded-full text-[10px]"
            >
              {activeFiltersCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-80 p-4" align="start">
        <div className="space-y-4">
          {/* 头部 */}
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-sm">高级筛选</h3>
            {activeFiltersCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAll}
                className="h-7 text-xs"
              >
                清除全部
              </Button>
            )}
          </div>

          <Separator />

          {/* 搜索 */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">关键词</Label>
            <div className="relative">
              <Input
                type="text"
                placeholder="搜索标题、内容、AI摘要..."
                value={filters.search || ''}
                onChange={handleSearchChange}
                className="h-9 pr-8"
              />
              {filters.search && (
                <button
                  onClick={handleSearchClear}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* 收藏筛选 */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">状态</Label>
            <Button
              variant={filters.isFavorite ? 'secondary' : 'outline'}
              size="sm"
              onClick={handleToggleFavorite}
              className="w-full justify-start"
            >
              <Star className={cn("h-4 w-4 mr-2", filters.isFavorite && "fill-yellow-500 text-yellow-500")} />
              仅显示收藏
            </Button>
          </div>

          {/* 标签筛选 */}
          {availableTags.length > 0 && (
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">标签</Label>
              <div className="flex flex-wrap gap-2">
                {availableTags.map((tag) => {
                  const isSelected = filters.tags?.includes(tag);
                  return (
                    <Badge
                      key={tag}
                      variant={isSelected ? 'default' : 'outline'}
                      className="cursor-pointer hover:bg-primary/80"
                      onClick={tagClickHandlers.get(tag)}
                    >
                      {tag}
                      {isSelected && <X className="ml-1 h-3 w-3" />}
                    </Badge>
                  );
                })}
              </div>
            </div>
          )}

          {/* 文档类型筛选 */}
          {availableTypes.length > 0 && (
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">文档类型</Label>
              <div className="grid grid-cols-2 gap-2">
                {availableTypes.map((type) => (
                  <Button
                    key={type}
                    variant={filters.documentType === type ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={typeClickHandlers.get(type)}
                    className="justify-start h-9 text-xs"
                  >
                    <FileText className="h-3 w-3 mr-1" />
                    {getTypeLabel(type)}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* 时间范围筛选 */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              时间范围
            </Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={filters.dateRange?.start ? 'secondary' : 'outline'}
                size="sm"
                className="h-9 text-xs justify-start"
                onClick={handleLast7Days}
              >
                最近7天
              </Button>
              <Button
                variant={filters.dateRange?.start ? 'secondary' : 'outline'}
                size="sm"
                className="h-9 text-xs justify-start"
                onClick={handleLast30Days}
              >
                最近30天
              </Button>
            </div>
            {filters.dateRange && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDateRangeClear}
                className="w-full h-8 text-xs"
              >
                <X className="h-3 w-3 mr-1" />
                清除时间筛选
              </Button>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * 获取文档类型的显示标签
 */
function getTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    project_overview: '项目概览',
    meeting_notes: '会议记录',
    research: '研究笔记',
    task_list: '任务清单',
    code_snippet: '代码片段',
    documentation: '文档',
    idea: '想法',
    other: '其他',
  };
  return labels[type] || type;
}
