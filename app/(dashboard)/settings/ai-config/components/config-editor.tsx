'use client';

import { useState, useEffect } from 'react';
import type { AIFeatureConfigWithModels, AIModel, UpdateFeatureConfigRequest } from '@/types/ai-config';
import { ModelSelector } from './model-selector';
import { PromptEditor } from './prompt-editor';
import { ParameterPanel } from './parameter-panel';
import { TestConsole } from './test-console';
import { ConfigHistory } from './config-history';
import { Save, RotateCcw, TestTube, History, Loader2 } from 'lucide-react';

interface ConfigEditorProps {
  feature: AIFeatureConfigWithModels;
  onUpdate: (updatedFeature: AIFeatureConfigWithModels) => void;
}

export function ConfigEditor({ feature, onUpdate }: ConfigEditorProps) {
  const [models, setModels] = useState<AIModel[]>([]);
  const [selectedModelId, setSelectedModelId] = useState(feature.selected_model_id || '');
  const [fallbackModelId, setFallbackModelId] = useState(feature.fallback_model_id || '');
  const [systemPrompt, setSystemPrompt] = useState(feature.system_prompt);
  const [userPromptTemplate, setUserPromptTemplate] = useState(feature.user_prompt_template);
  const [temperature, setTemperature] = useState(feature.temperature);
  const [maxTokens, setMaxTokens] = useState(feature.max_tokens);
  const [timeoutMs, setTimeoutMs] = useState(feature.timeout_ms);
  const [isEnabled, setIsEnabled] = useState(feature.is_enabled);

  const [saving, setSaving] = useState(false);
  const [showTest, setShowTest] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    loadModels();
  }, []);

  useEffect(() => {
    setSelectedModelId(feature.selected_model_id || '');
    setFallbackModelId(feature.fallback_model_id || '');
    setSystemPrompt(feature.system_prompt);
    setUserPromptTemplate(feature.user_prompt_template);
    setTemperature(feature.temperature);
    setMaxTokens(feature.max_tokens);
    setTimeoutMs(feature.timeout_ms);
    setIsEnabled(feature.is_enabled);
    setHasChanges(false);
  }, [feature]);

  useEffect(() => {
    const changed =
      selectedModelId !== (feature.selected_model_id || '') ||
      fallbackModelId !== (feature.fallback_model_id || '') ||
      systemPrompt !== feature.system_prompt ||
      userPromptTemplate !== feature.user_prompt_template ||
      temperature !== feature.temperature ||
      maxTokens !== feature.max_tokens ||
      timeoutMs !== feature.timeout_ms ||
      isEnabled !== feature.is_enabled;

    setHasChanges(changed);
  }, [selectedModelId, fallbackModelId, systemPrompt, userPromptTemplate, temperature, maxTokens, timeoutMs, isEnabled, feature]);

  const loadModels = async () => {
    try {
      const response = await fetch('/api/ai-config/models?active_only=true');
      if (!response.ok) throw new Error('Failed to load models');

      const data = await response.json();
      setModels(data.models || []);
    } catch (error) {
      console.error('Error loading models:', error);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);

      const updateData: UpdateFeatureConfigRequest = {
        selected_model_id: selectedModelId || undefined,
        fallback_model_id: fallbackModelId || undefined,
        system_prompt: systemPrompt,
        user_prompt_template: userPromptTemplate,
        temperature,
        max_tokens: maxTokens,
        timeout_ms: timeoutMs,
        is_enabled: isEnabled,
      };

      const response = await fetch(`/api/ai-config/features/${feature.feature_key}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update feature');
      }

      const data = await response.json();
      onUpdate(data.feature);
      setHasChanges(false);

      alert('✅ 配置已保存成功！');
    } catch (error: any) {
      console.error('Error saving config:', error);
      alert(`❌ 保存失败: ${error.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!confirm('确定要重置所有未保存的更改吗？')) return;

    setSelectedModelId(feature.selected_model_id || '');
    setFallbackModelId(feature.fallback_model_id || '');
    setSystemPrompt(feature.system_prompt);
    setUserPromptTemplate(feature.user_prompt_template);
    setTemperature(feature.temperature);
    setMaxTokens(feature.max_tokens);
    setTimeoutMs(feature.timeout_ms);
    setIsEnabled(feature.is_enabled);
    setHasChanges(false);
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex-shrink-0 bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{feature.feature_name}</h2>
            <p className="text-sm text-gray-500 mt-1">{feature.description || feature.feature_key}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              <History className="h-4 w-4 inline mr-2" />
              历史
            </button>

            <button
              onClick={() => setShowTest(!showTest)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              <TestTube className="h-4 w-4 inline mr-2" />
              测试
            </button>

            <button
              onClick={handleReset}
              disabled={!hasChanges}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RotateCcw className="h-4 w-4 inline mr-2" />
              重置
            </button>

            <button
              onClick={handleSave}
              disabled={!hasChanges || saving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <><Loader2 className="h-4 w-4 inline mr-2 animate-spin" />保存中...</>
              ) : (
                <><Save className="h-4 w-4 inline mr-2" />保存配置</>
              )}
            </button>
          </div>
        </div>

        {hasChanges && (
          <div className="mt-3 px-3 py-2 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800">
            ⚠️ 您有未保存的更改
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <ModelSelector
          models={models}
          selectedModelId={selectedModelId}
          fallbackModelId={fallbackModelId}
          onSelectedModelChange={setSelectedModelId}
          onFallbackModelChange={setFallbackModelId}
        />

        <ParameterPanel
          temperature={temperature}
          maxTokens={maxTokens}
          timeoutMs={timeoutMs}
          isEnabled={isEnabled}
          onTemperatureChange={setTemperature}
          onMaxTokensChange={setMaxTokens}
          onTimeoutMsChange={setTimeoutMs}
          onIsEnabledChange={setIsEnabled}
        />

        <PromptEditor
          systemPrompt={systemPrompt}
          userPromptTemplate={userPromptTemplate}
          onSystemPromptChange={setSystemPrompt}
          onUserPromptTemplateChange={setUserPromptTemplate}
        />

        {showTest && (
          <TestConsole
            featureKey={feature.feature_key}
            onClose={() => setShowTest(false)}
          />
        )}

        {showHistory && (
          <ConfigHistory
            featureKey={feature.feature_key}
            onClose={() => setShowHistory(false)}
            onRestore={(restored) => {
              onUpdate(restored);
              setShowHistory(false);
            }}
          />
        )}
      </div>
    </div>
  );
}