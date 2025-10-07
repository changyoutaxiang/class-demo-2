'use client';

import { useState } from 'react';
import type { AIFeatureConfigWithModels } from '@/types/ai-config';
import { Search, Filter, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FeatureListProps {
  features: AIFeatureConfigWithModels[];
  selectedFeature: AIFeatureConfigWithModels | null;
  onFeatureSelect: (feature: AIFeatureConfigWithModels) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  categoryFilter: string | null;
  onCategoryFilterChange: (category: string | null) => void;
}

const categories = [
  { value: null, label: '全部', color: 'bg-gray-500' },
  { value: 'project', label: '项目', color: 'bg-blue-500' },
  { value: 'task', label: '任务', color: 'bg-green-500' },
  { value: 'analysis', label: '分析', color: 'bg-purple-500' },
  { value: 'report', label: '报告', color: 'bg-orange-500' },
  { value: 'chat', label: '对话', color: 'bg-pink-500' },
  { value: 'other', label: '其他', color: 'bg-gray-500' },
];

export function FeatureList({
  features,
  selectedFeature,
  onFeatureSelect,
  searchQuery,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
}: FeatureListProps) {
  const [showFilters, setShowFilters] = useState(false);

  const getCategoryColor = (category: string) => {
    return categories.find(c => c.value === category)?.color || 'bg-gray-500';
  };

  const getCategoryLabel = (category: string) => {
    return categories.find(c => c.value === category)?.label || category;
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex-shrink-0 p-4 border-b border-gray-200">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="搜索功能..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 transform -translate-y-1/2"
            >
              <X className="h-4 w-4 text-gray-400 hover:text-gray-600" />
            </button>
          )}
        </div>

        <div className="mt-3">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
          >
            <Filter className="h-4 w-4" />
            <span>分类筛选</span>
            {categoryFilter && (
              <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                {getCategoryLabel(categoryFilter)}
              </span>
            )}
          </button>

          {showFilters && (
            <div className="mt-2 flex flex-wrap gap-2">
              {categories.map((cat: any) => (
                <button
                  key={cat.value || 'all'}
                  onClick={() => onCategoryFilterChange(cat.value)}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-medium transition-colors',
                    categoryFilter === cat.value
                      ? `${cat.color} text-white`
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-3 text-xs text-gray-500">
          共 {features.length} 个功能
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {features.length === 0 ? (
          <div className="p-4 text-center text-sm text-gray-500">
            没有找到匹配的功能
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {features.map((feature: any) => (
              <button
                key={feature.id}
                onClick={() => onFeatureSelect(feature)}
                className={cn(
                  'w-full p-4 text-left hover:bg-gray-50 transition-colors',
                  selectedFeature?.id === feature.id && 'bg-blue-50 border-l-4 border-blue-500'
                )}
              >
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-medium text-sm text-gray-900">
                    {feature.feature_name}
                  </h3>
                  <span className={cn(
                    'px-2 py-0.5 rounded-full text-xs font-medium text-white',
                    getCategoryColor(feature.category)
                  )}>
                    {getCategoryLabel(feature.category)}
                  </span>
                </div>

                <p className="text-xs text-gray-500 mb-2 line-clamp-2">
                  {feature.description || feature.feature_key}
                </p>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">
                    {feature.selected_model?.model_name || '未配置模型'}
                  </span>
                  <div className="flex items-center gap-2">
                    {!feature.is_enabled && (
                      <span className="text-red-600">已禁用</span>
                    )}
                    <span className="text-gray-400">
                      {feature.usage_count || 0} 次调用
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}