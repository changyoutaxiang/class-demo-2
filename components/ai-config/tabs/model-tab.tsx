/**
 * ModelTab - 模型选择标签页
 * 提供主模型和备用模型的选择功能
 */

'use client';

import { useMemo } from 'react';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Cpu, Zap, Sparkles, Shield } from 'lucide-react';
import type { AIFeatureConfigWithModels, AIModel } from '@/types/ai-config';

interface ModelTabProps {
  config: AIFeatureConfigWithModels;
  models: AIModel[];
  onChange: (updates: Partial<AIFeatureConfigWithModels>) => void;
}

/**
 * 模型选择标签页组件
 */
export function ModelTab({ config, models, onChange }: ModelTabProps) {
  const activeModels = useMemo(() => models.filter(m => m.is_active), [models]);

  // 按分类分组模型
  const modelsByCategory = useMemo(() => {
    return activeModels.reduce((acc, model) => {
      if (!acc[model.category]) {
        acc[model.category] = [];
      }
      acc[model.category].push(model);
      return acc;
    }, {} as Record<string, AIModel[]>);
  }, [activeModels]);

  // 分类图标映射
  const categoryIcons = {
    flagship: <Sparkles className="h-3 w-3" />,
    fast: <Zap className="h-3 w-3" />,
    reasoning: <Cpu className="h-3 w-3" />,
    specialized: <Shield className="h-3 w-3" />,
  };

  // 分类名称映射
  const categoryNames = {
    flagship: '旗舰模型',
    fast: '快速模型',
    reasoning: '推理模型',
    specialized: '专用模型',
  };

  return (
    <div className="p-6 space-y-6">
      {/* 主模型选择 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label htmlFor="selected-model" className="text-sm font-medium">
            主模型 *
          </Label>
          {config.selected_model && (
            <Badge variant="outline" className="gap-1">
              <Cpu className="h-3 w-3" />
              {config.selected_model.provider}
            </Badge>
          )}
        </div>

        <Select
          value={config.selected_model_id || undefined}
          onValueChange={(value) => {
            const selectedModel = models.find(m => m.id === value);
            onChange({
              selected_model_id: value,
              selected_model: selectedModel,
            });
          }}
        >
          <SelectTrigger id="selected-model">
            <SelectValue placeholder="选择主模型" />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(modelsByCategory).map(([category, categoryModels]) => (
              <div key={category}>
                <div className="flex items-center gap-2 px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                  {categoryIcons[category as keyof typeof categoryIcons]}
                  {categoryNames[category as keyof typeof categoryNames]}
                </div>
                {categoryModels
                  .sort((a, b) => a.sort_order - b.sort_order)
                  .map(model => (
                    <SelectItem key={model.id} value={model.id}>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{model.model_name}</span>
                        {model.context_window && (
                          <span className="text-xs text-muted-foreground">
                            {(model.context_window / 1000).toFixed(0)}K
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
              </div>
            ))}
          </SelectContent>
        </Select>

        {/* 主模型详情 */}
        {config.selected_model && (
          <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-4 space-y-2 bg-gray-50 dark:bg-gray-800/50">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">模型ID:</span>
              <code className="text-xs bg-gray-200 dark:bg-gray-700 px-2 py-0.5 rounded">
                {config.selected_model.model_id}
              </code>
            </div>
            {config.selected_model.context_window && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">上下文窗口:</span>
                <span className="font-medium">
                  {(config.selected_model.context_window / 1000).toFixed(0)}K tokens
                </span>
              </div>
            )}
            {config.selected_model.input_cost_per_1m !== null && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">输入成本:</span>
                <span className="font-medium">
                  ${config.selected_model.input_cost_per_1m.toFixed(2)}/1M tokens
                </span>
              </div>
            )}
            {config.selected_model.output_cost_per_1m !== null && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">输出成本:</span>
                <span className="font-medium">
                  ${config.selected_model.output_cost_per_1m.toFixed(2)}/1M tokens
                </span>
              </div>
            )}
            {config.selected_model.description && (
              <div className="pt-2 border-t border-gray-300 dark:border-gray-700">
                <p className="text-xs text-muted-foreground">
                  {config.selected_model.description}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 备用模型选择 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label htmlFor="fallback-model" className="text-sm font-medium">
            备用模型
          </Label>
          {config.fallback_model && (
            <Badge variant="secondary" className="gap-1">
              <Shield className="h-3 w-3" />
              备用
            </Badge>
          )}
        </div>

        <Select
          value={config.fallback_model_id || undefined}
          onValueChange={(value) => {
            if (value === 'none') {
              onChange({
                fallback_model_id: null,
                fallback_model: null,
              });
            } else {
              const fallbackModel = models.find(m => m.id === value);
              onChange({
                fallback_model_id: value,
                fallback_model: fallbackModel || null,
              });
            }
          }}
        >
          <SelectTrigger id="fallback-model">
            <SelectValue placeholder="选择备用模型(可选)" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">不使用备用模型</SelectItem>
            {Object.entries(modelsByCategory).map(([category, categoryModels]) => (
              <div key={category}>
                <div className="flex items-center gap-2 px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                  {categoryIcons[category as keyof typeof categoryIcons]}
                  {categoryNames[category as keyof typeof categoryNames]}
                </div>
                {categoryModels
                  .sort((a, b) => a.sort_order - b.sort_order)
                  .map(model => (
                    <SelectItem
                      key={model.id}
                      value={model.id}
                      disabled={model.id === config.selected_model_id}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{model.model_name}</span>
                        {model.context_window && (
                          <span className="text-xs text-muted-foreground">
                            {(model.context_window / 1000).toFixed(0)}K
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
              </div>
            ))}
          </SelectContent>
        </Select>

        {/* 备用模型详情 */}
        {config.fallback_model && (
          <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-4 space-y-2 bg-gray-50 dark:bg-gray-800/50">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">模型ID:</span>
              <code className="text-xs bg-gray-200 dark:bg-gray-700 px-2 py-0.5 rounded">
                {config.fallback_model.model_id}
              </code>
            </div>
            {config.fallback_model.context_window && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">上下文窗口:</span>
                <span className="font-medium">
                  {(config.fallback_model.context_window / 1000).toFixed(0)}K tokens
                </span>
              </div>
            )}
          </div>
        )}

        {/* 备用模型说明 */}
        <p className="text-xs text-muted-foreground">
          当主模型不可用或超时时,系统会自动切换到备用模型。建议选择与主模型性能相近的模型作为备用。
        </p>
      </div>
    </div>
  );
}
