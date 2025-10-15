/**
 * ParametersTab - 参数配置标签页
 * 提供温度、最大 token 数、超时时间等参数的配置功能
 */

'use client';

import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Thermometer,
  Hash,
  Clock,
  Info,
  Lightbulb,
  Target,
  Flame,
} from 'lucide-react';
import type { AIFeatureConfigWithModels } from '@/types/ai-config';

interface ParametersTabProps {
  config: AIFeatureConfigWithModels;
  onChange: (updates: Partial<AIFeatureConfigWithModels>) => void;
}

/**
 * 参数配置标签页组件
 */
export function ParametersTab({ config, onChange }: ParametersTabProps) {
  // 温度预设
  const temperaturePresets = [
    { value: 0.3, label: '精确', icon: <Target className="h-3 w-3" /> },
    { value: 0.7, label: '平衡', icon: <Thermometer className="h-3 w-3" /> },
    { value: 0.9, label: '创意', icon: <Flame className="h-3 w-3" /> },
  ];

  // 温度描述
  const getTemperatureDescription = (temp: number) => {
    if (temp <= 0.4) return '生成结果更确定、一致,适合需要准确性的任务';
    if (temp <= 0.8) return '平衡创意和准确性,适合大多数场景';
    return '生成结果更多样、创新,适合头脑风暴和创意任务';
  };

  return (
    <div className="p-6 space-y-8">
      {/* 温度控制 */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium flex items-center gap-2">
            <Thermometer className="h-4 w-4" />
            温度 (Temperature)
          </Label>
          <Badge variant="outline" className="font-mono">
            {config.temperature.toFixed(1)}
          </Badge>
        </div>

        {/* 温度滑块 */}
        <div className="space-y-3">
          <Slider
            value={[config.temperature]}
            onValueChange={(value) => onChange({ temperature: value[0] })}
            min={0}
            max={1}
            step={0.1}
            className="w-full"
          />

          {/* 预设按钮 */}
          <div className="flex items-center gap-2">
            {temperaturePresets.map((preset) => (
              <button
                key={preset.value}
                onClick={() => onChange({ temperature: preset.value })}
                className={`
                  flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium
                  transition-colors border
                  ${
                    Math.abs(config.temperature - preset.value) < 0.05
                      ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                      : 'bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }
                `}
              >
                {preset.icon}
                {preset.label}
              </button>
            ))}
          </div>

          {/* 温度描述 */}
          <div className="flex items-start gap-2 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50">
            <Info className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-xs text-muted-foreground">
              {getTemperatureDescription(config.temperature)}
            </p>
          </div>
        </div>
      </div>

      {/* 最大 Token 数 */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Label htmlFor="max-tokens" className="text-sm font-medium flex items-center gap-2">
            <Hash className="h-4 w-4" />
            最大 Token 数
          </Label>
          <Badge variant="outline" className="font-mono">
            {config.max_tokens.toLocaleString()}
          </Badge>
        </div>

        <Input
          id="max-tokens"
          type="number"
          value={config.max_tokens}
          onChange={(e) => {
            const value = parseInt(e.target.value, 10);
            if (!isNaN(value) && value >= 100 && value <= 32000) {
              onChange({ max_tokens: value });
            }
          }}
          min={100}
          max={32000}
          step={100}
          className="font-mono"
        />

        <div className="flex items-start gap-2 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50">
          <Info className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
          <p className="text-xs text-muted-foreground">
            控制生成内容的最大长度。较大的值允许更长的回复,但会增加成本和延迟。
            推荐范围: 500-4000 tokens。
          </p>
        </div>
      </div>

      {/* 超时时间 */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Label htmlFor="timeout" className="text-sm font-medium flex items-center gap-2">
            <Clock className="h-4 w-4" />
            超时时间 (毫秒)
          </Label>
          <Badge variant="outline" className="font-mono">
            {(config.timeout_ms / 1000).toFixed(1)}s
          </Badge>
        </div>

        <Input
          id="timeout"
          type="number"
          value={config.timeout_ms}
          onChange={(e) => {
            const value = parseInt(e.target.value, 10);
            if (!isNaN(value) && value >= 5000 && value <= 300000) {
              onChange({ timeout_ms: value });
            }
          }}
          min={5000}
          max={300000}
          step={1000}
          className="font-mono"
        />

        <div className="flex items-start gap-2 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50">
          <Info className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
          <p className="text-xs text-muted-foreground">
            API 请求的最大等待时间。超时后会尝试使用备用模型(如果配置)。
            推荐: 30000-60000ms (30-60秒)。
          </p>
        </div>
      </div>

      {/* 启用状态 */}
      <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-800">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Label htmlFor="enabled" className="text-sm font-medium">
              启用此功能
            </Label>
            <p className="text-xs text-muted-foreground">
              禁用后,此 AI 功能将不可用
            </p>
          </div>
          <Switch
            id="enabled"
            checked={config.is_enabled}
            onCheckedChange={(checked) => onChange({ is_enabled: checked })}
          />
        </div>
      </div>

      {/* 允许用户覆盖 */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Label htmlFor="user-override" className="text-sm font-medium">
              允许用户覆盖配置
            </Label>
            <p className="text-xs text-muted-foreground">
              启用后,用户可以在使用时临时调整参数
            </p>
          </div>
          <Switch
            id="user-override"
            checked={config.allow_user_override}
            onCheckedChange={(checked) =>
              onChange({ allow_user_override: checked })
            }
          />
        </div>
      </div>

      {/* 参数建议 */}
      <div className="rounded-lg border border-blue-200 dark:border-blue-800 p-4 bg-blue-50 dark:bg-blue-900/20">
        <h4 className="text-sm font-semibold mb-3 text-blue-900 dark:text-blue-100 flex items-center gap-2">
          <Lightbulb className="h-4 w-4" />
          参数配置建议
        </h4>
        <div className="space-y-3 text-xs text-blue-800 dark:text-blue-200">
          <div>
            <p className="font-medium mb-1">📝 内容生成任务</p>
            <p className="text-blue-700 dark:text-blue-300">
              温度: 0.7-0.9 | Max Tokens: 2000-4000 | 超时: 60s
            </p>
          </div>
          <div>
            <p className="font-medium mb-1">🎯 分析和总结</p>
            <p className="text-blue-700 dark:text-blue-300">
              温度: 0.3-0.5 | Max Tokens: 1000-2000 | 超时: 30s
            </p>
          </div>
          <div>
            <p className="font-medium mb-1">💬 对话交互</p>
            <p className="text-blue-700 dark:text-blue-300">
              温度: 0.5-0.7 | Max Tokens: 500-1000 | 超时: 20s
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
