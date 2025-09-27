'use client';

import { Thermometer, FileText, Clock, Power } from 'lucide-react';

interface ParameterPanelProps {
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  isEnabled: boolean;
  onTemperatureChange: (value: number) => void;
  onMaxTokensChange: (value: number) => void;
  onTimeoutMsChange: (value: number) => void;
  onIsEnabledChange: (value: boolean) => void;
}

export function ParameterPanel({
  temperature,
  maxTokens,
  timeoutMs,
  isEnabled,
  onTemperatureChange,
  onMaxTokensChange,
  onTimeoutMsChange,
  onIsEnabledChange,
}: ParameterPanelProps) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">⚙️ 参数配置</h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
            <Thermometer className="h-4 w-4" />
            Temperature (温度)
          </label>

          <div className="space-y-2">
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={temperature}
              onChange={(e) => onTemperatureChange(parseFloat(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
            />

            <div className="flex justify-between items-center">
              <input
                type="number"
                min="0"
                max="1"
                step="0.01"
                value={temperature}
                onChange={(e) => onTemperatureChange(parseFloat(e.target.value))}
                className="w-20 px-2 py-1 text-sm border border-gray-300 rounded"
              />
              <span className="text-xs text-gray-500">
                {temperature < 0.3 ? '精确' : temperature < 0.7 ? '平衡' : '创意'}
              </span>
            </div>
          </div>

          <p className="mt-2 text-xs text-gray-500">
            控制输出的随机性。较低的值（如0.3）使输出更确定和可预测，较高的值（如0.9）使输出更有创意和多样。
          </p>
        </div>

        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
            <FileText className="h-4 w-4" />
            Max Tokens (最大Token数)
          </label>

          <input
            type="number"
            min="100"
            max="10000"
            step="100"
            value={maxTokens}
            onChange={(e) => onMaxTokensChange(parseInt(e.target.value))}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          <p className="mt-2 text-xs text-gray-500">
            AI生成的最大token数量。通常1个token约为0.75个英文单词或1个中文字符。
          </p>
        </div>

        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
            <Clock className="h-4 w-4" />
            Timeout (超时时间)
          </label>

          <div className="flex gap-2">
            <input
              type="number"
              min="1000"
              max="120000"
              step="1000"
              value={timeoutMs}
              onChange={(e) => onTimeoutMsChange(parseInt(e.target.value))}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="px-3 py-2 bg-gray-100 border border-gray-300 rounded-lg text-sm text-gray-600">
              ms
            </span>
          </div>

          <p className="mt-2 text-xs text-gray-500">
            API请求的超时时间（毫秒）。超时后将自动切换到备用模型或返回错误。
          </p>
        </div>

        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
            <Power className="h-4 w-4" />
            功能状态
          </label>

          <label className="flex items-center gap-3 p-3 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => onIsEnabledChange(e.target.checked)}
              className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <div>
              <div className="text-sm font-medium text-gray-900">
                {isEnabled ? '✅ 已启用' : '❌ 已禁用'}
              </div>
              <div className="text-xs text-gray-500">
                {isEnabled ? '此功能当前可用' : '此功能当前不可用'}
              </div>
            </div>
          </label>
        </div>
      </div>
    </div>
  );
}