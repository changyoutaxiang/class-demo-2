'use client';

import type { AIModel } from '@/types/ai-config';
import { Zap, DollarSign, Layers } from 'lucide-react';

interface ModelSelectorProps {
  models: AIModel[];
  selectedModelId: string;
  fallbackModelId: string;
  onSelectedModelChange: (modelId: string) => void;
  onFallbackModelChange: (modelId: string) => void;
}

export function ModelSelector({
  models,
  selectedModelId,
  fallbackModelId,
  onSelectedModelChange,
  onFallbackModelChange,
}: ModelSelectorProps) {
  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      flagship: '旗舰',
      fast: '快速',
      reasoning: '推理',
      specialized: '专用',
    };
    return labels[category] || category;
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      flagship: 'bg-purple-100 text-purple-700',
      fast: 'bg-green-100 text-green-700',
      reasoning: 'bg-blue-100 text-blue-700',
      specialized: 'bg-orange-100 text-orange-700',
    };
    return colors[category] || 'bg-gray-100 text-gray-700';
  };

  const formatCost = (cost: number | null) => {
    if (!cost) return '免费';
    return `$${cost.toFixed(3)}/1M`;
  };

  const selectedModel = models.find(m => m.id === selectedModelId);
  const fallbackModel = models.find(m => m.id === fallbackModelId);

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">🎯 模型选择</h3>

      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            主模型 <span className="text-red-500">*</span>
          </label>

          <select
            value={selectedModelId}
            onChange={(e) => onSelectedModelChange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">请选择模型</option>
            {models.map((model: any) => (
              <option key={model.id} value={model.id}>
                {model.model_name} ({model.provider}) - {getCategoryLabel(model.category)}
              </option>
            ))}
          </select>

          {selectedModel && (
            <div className="mt-3 p-4 bg-gray-50 rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">
                  {selectedModel.model_name}
                </span>
                <span className={`px-2 py-1 rounded text-xs font-medium ${getCategoryColor(selectedModel.category)}`}>
                  {getCategoryLabel(selectedModel.category)}
                </span>
              </div>

              {selectedModel.description && (
                <p className="text-sm text-gray-600">{selectedModel.description}</p>
              )}

              <div className="grid grid-cols-3 gap-4 pt-2 border-t border-gray-200">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-gray-400" />
                  <div>
                    <div className="text-xs text-gray-500">上下文</div>
                    <div className="text-sm font-medium text-gray-900">
                      {selectedModel.context_window?.toLocaleString() || 'N/A'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-gray-400" />
                  <div>
                    <div className="text-xs text-gray-500">输入成本</div>
                    <div className="text-sm font-medium text-gray-900">
                      {formatCost(selectedModel.input_cost_per_1m)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-gray-400" />
                  <div>
                    <div className="text-xs text-gray-500">输出成本</div>
                    <div className="text-sm font-medium text-gray-900">
                      {formatCost(selectedModel.output_cost_per_1m)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            备用模型 <span className="text-gray-400">(可选)</span>
          </label>

          <select
            value={fallbackModelId}
            onChange={(e) => onFallbackModelChange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">不使用备用模型</option>
            {models.map((model: any) => (
              <option key={model.id} value={model.id}>
                {model.model_name} ({model.provider}) - {getCategoryLabel(model.category)}
              </option>
            ))}
          </select>

          {fallbackModel && (
            <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start gap-2">
                <Zap className="h-4 w-4 text-blue-600 mt-0.5" />
                <div className="text-sm text-blue-800">
                  当主模型失败时，将自动切换到 <strong>{fallbackModel.model_name}</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}