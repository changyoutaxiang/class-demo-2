/**
 * FeatureBrowser - AI 功能浏览器
 * 提供功能列表、搜索、分类筛选和状态展示
 */

'use client';

import { useState, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Search,
  Star,
  Check,
  X,
  Cpu,
  MessageSquare,
  TrendingUp,
  AlertTriangle
} from 'lucide-react';
import type { AIFeatureConfigWithModels } from '@/types/ai-config';
import { cn } from '@/lib/utils';

interface FeatureBrowserProps {
  features: AIFeatureConfigWithModels[];
  selectedFeature: AIFeatureConfigWithModels | null;
  onFeatureSelect: (feature: AIFeatureConfigWithModels) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  categoryFilter: string | null;
  onCategoryFilterChange: (category: string | null) => void;
}

/**
 * 功能浏览器主组件
 */
export function FeatureBrowser({
  features,
  selectedFeature,
  onFeatureSelect,
  searchQuery,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
}: FeatureBrowserProps) {
  const [favorites] = useState<Set<string>>(new Set());

  // 提取所有分类
  const categories = useMemo(() => {
    const cats = new Set(features.map(f => f.category));
    return Array.from(cats).sort();
  }, [features]);

  // 统计信息
  const stats = useMemo(() => {
    return {
      total: features.length,
      enabled: features.filter(f => f.is_enabled).length,
      disabled: features.filter(f => !f.is_enabled).length,
    };
  }, [features]);

  return (
    <div className="flex flex-col h-full">
      {/* 搜索和筛选栏 */}
      <div className="flex-shrink-0 p-4 space-y-3 border-b border-gray-200 dark:border-gray-800">
        {/* 搜索框 */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="搜索功能名称或描述..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* 分类筛选 */}
        <Select
          value={categoryFilter || 'all'}
          onValueChange={(value) => onCategoryFilterChange(value === 'all' ? null : value)}
        >
          <SelectTrigger>
            <SelectValue placeholder="全部分类" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部分类 ({stats.total})</SelectItem>
            {categories.map(category => {
              const count = features.filter(f => f.category === category).length;
              return (
                <SelectItem key={category} value={category}>
                  {category} ({count})
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>

        {/* 统计信息 */}
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <Check className="h-3 w-3 text-green-500" />
            <span>{stats.enabled} 启用</span>
          </div>
          <div className="flex items-center gap-1">
            <X className="h-3 w-3 text-red-500" />
            <span>{stats.disabled} 禁用</span>
          </div>
        </div>
      </div>

      {/* 功能列表 */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-2 space-y-1">
          {features.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>未找到匹配的功能</p>
            </div>
          ) : (
            features.map(feature => (
              <FeatureCard
                key={feature.id}
                feature={feature}
                isSelected={selectedFeature?.id === feature.id}
                isFavorite={favorites.has(feature.id)}
                onClick={() => onFeatureSelect(feature)}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * 功能卡片组件
 */
function FeatureCard({
  feature,
  isSelected,
  isFavorite,
  onClick,
}: {
  feature: AIFeatureConfigWithModels;
  isSelected: boolean;
  isFavorite: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left p-3 rounded-lg transition-colors',
        'hover:bg-gray-100 dark:hover:bg-gray-800',
        'border border-transparent',
        isSelected && 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800'
      )}
    >
      {/* 标题行 */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-sm text-gray-900 dark:text-gray-100 truncate">
            {feature.feature_name}
          </h3>
          <p className="text-xs text-muted-foreground truncate">
            {feature.feature_key}
          </p>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {isFavorite && (
            <Star className="h-3 w-3 text-yellow-500 fill-yellow-500" />
          )}
          {!feature.is_enabled && (
            <AlertTriangle className="h-3 w-3 text-red-500" />
          )}
        </div>
      </div>

      {/* 模型信息 */}
      <div className="flex items-center gap-2 mb-2 text-xs">
        <div className="flex items-center gap-1 text-muted-foreground">
          <Cpu className="h-3 w-3" />
          <span className="truncate max-w-[120px]">
            {feature.selected_model?.model_name || '未配置'}
          </span>
        </div>
        {feature.fallback_model && (
          <Badge variant="outline" className="text-xs px-1 py-0">
            备用
          </Badge>
        )}
      </div>

      {/* 统计信息 */}
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <TrendingUp className="h-3 w-3" />
          <span>{feature.usage_count || 0} 次调用</span>
        </div>
        <div className="flex items-center gap-1">
          <MessageSquare className="h-3 w-3" />
          <span>温度 {feature.temperature}</span>
        </div>
      </div>

      {/* 描述 */}
      {feature.description && (
        <p className="mt-2 text-xs text-muted-foreground line-clamp-2">
          {feature.description}
        </p>
      )}

      {/* 状态标识 */}
      <div className="mt-2 flex items-center gap-1">
        <Badge
          variant={feature.is_enabled ? 'default' : 'secondary'}
          className="text-xs"
        >
          {feature.is_enabled ? '已启用' : '已禁用'}
        </Badge>
        <Badge variant="outline" className="text-xs">
          {feature.category}
        </Badge>
      </div>
    </button>
  );
}
