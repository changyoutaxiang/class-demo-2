/**
 * ConfigWorkbench - AI 配置工作台
 * 提供统一的配置编辑界面,包含操作栏、标签页导航和内容区域
 */

'use client';

import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Save,
  RotateCcw,
  History,
  AlertTriangle,
  Settings,
  MessageSquare,
  Sliders,
  FlaskConical
} from 'lucide-react';
import type { AIFeatureConfigWithModels, AIModel } from '@/types/ai-config';
import { useUpdateFeature } from '@/lib/ai-config/query-hooks';
import { useToast } from '@/hooks/use-toast';
import { ModelTab } from './tabs/model-tab';
import { PromptsTab } from './tabs/prompts-tab';
import { ParametersTab } from './tabs/parameters-tab';
import { TestLabTab } from './tabs/test-lab-tab';
import { HistoryDrawer } from './history-drawer';

interface ConfigWorkbenchProps {
  feature: AIFeatureConfigWithModels;
  models: AIModel[];
  onUpdate?: (feature: AIFeatureConfigWithModels) => void;
}

type TabValue = 'model' | 'prompts' | 'parameters' | 'test';

/**
 * 配置工作台主组件
 */
export function ConfigWorkbench({ feature, models, onUpdate }: ConfigWorkbenchProps) {
  const [activeTab, setActiveTab] = useState<TabValue>('model');
  const [hasChanges, setHasChanges] = useState(false);
  const [localConfig, setLocalConfig] = useState(feature);
  const [showHistory, setShowHistory] = useState(false);

  const updateMutation = useUpdateFeature();
  const { toast } = useToast();

  // 处理保存
  const handleSave = async () => {
    try {
      const updated = await updateMutation.mutateAsync({
        featureKey: feature.feature_key,
        updates: localConfig,
        reason: '手动保存配置',
      });

      setLocalConfig(updated);
      setHasChanges(false);
      onUpdate?.(updated);

      toast({
        title: '保存成功',
        description: `配置已保存 (版本 v${updated.version})`,
      });
    } catch (error) {
      console.error('Save failed:', error);
      toast({
        title: '保存失败',
        description: error instanceof Error ? error.message : '未知错误',
        variant: 'destructive',
      });
    }
  };

  // 处理重置
  const handleReset = () => {
    setLocalConfig(feature);
    setHasChanges(false);
    toast({
      title: '已重置',
      description: '所有未保存的更改已丢弃',
    });
  };

  // 处理配置变更
  const handleConfigChange = (updates: Partial<AIFeatureConfigWithModels>) => {
    setLocalConfig(prev => ({ ...prev, ...updates }));
    setHasChanges(true);
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-900">
      {/* 操作栏 */}
      <WorkbenchToolbar
        feature={feature}
        hasChanges={hasChanges}
        isSaving={updateMutation.isPending}
        onSave={handleSave}
        onReset={handleReset}
        onShowHistory={() => setShowHistory(true)}
      />

      {/* 标签页导航 */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as TabValue)}
        className="flex-1 flex flex-col"
      >
        <div className="border-b border-gray-200 dark:border-gray-800 px-6">
          <TabsList className="w-full justify-start bg-transparent p-0 h-12">
            <TabsTrigger
              value="model"
              className="gap-2 data-[state=active]:border-b-2 data-[state=active]:border-blue-500 rounded-none"
            >
              <Settings className="h-4 w-4" />
              模型
            </TabsTrigger>
            <TabsTrigger
              value="prompts"
              className="gap-2 data-[state=active]:border-b-2 data-[state=active]:border-blue-500 rounded-none"
            >
              <MessageSquare className="h-4 w-4" />
              提示词
            </TabsTrigger>
            <TabsTrigger
              value="parameters"
              className="gap-2 data-[state=active]:border-b-2 data-[state=active]:border-blue-500 rounded-none"
            >
              <Sliders className="h-4 w-4" />
              参数
            </TabsTrigger>
            <TabsTrigger
              value="test"
              className="gap-2 data-[state=active]:border-b-2 data-[state=active]:border-blue-500 rounded-none"
            >
              <FlaskConical className="h-4 w-4" />
              测试实验室
            </TabsTrigger>
          </TabsList>
        </div>

        {/* 标签页内容 */}
        <div className="flex-1 overflow-y-auto">
          <TabsContent value="model" className="mt-0 h-full">
            <ModelTab
              config={localConfig}
              models={models}
              onChange={handleConfigChange}
            />
          </TabsContent>

          <TabsContent value="prompts" className="mt-0 h-full">
            <PromptsTab
              config={localConfig}
              onChange={handleConfigChange}
            />
          </TabsContent>

          <TabsContent value="parameters" className="mt-0 h-full">
            <ParametersTab
              config={localConfig}
              onChange={handleConfigChange}
            />
          </TabsContent>

          <TabsContent value="test" className="mt-0 h-full">
            <TestLabTab config={localConfig} />
          </TabsContent>
        </div>
      </Tabs>

      {/* 底部信息栏 */}
      <WorkbenchFooter feature={feature} hasChanges={hasChanges} />

      {/* 历史版本抽屉 */}
      <HistoryDrawer
        featureKey={feature.feature_key}
        isOpen={showHistory}
        onClose={() => setShowHistory(false)}
        onRollback={(version) => {
          // 回滚成功后重新获取数据
          setHasChanges(false);
          onUpdate?.(feature);
        }}
      />
    </div>
  );
}

/**
 * 工作台工具栏
 */
function WorkbenchToolbar({
  feature,
  hasChanges,
  isSaving,
  onSave,
  onReset,
  onShowHistory,
}: {
  feature: AIFeatureConfigWithModels;
  hasChanges: boolean;
  isSaving: boolean;
  onSave: () => void;
  onReset: () => void;
  onShowHistory: () => void;
}) {
  return (
    <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-800 px-6 py-3 bg-gray-50 dark:bg-gray-800/50">
      {/* 左侧:功能信息 */}
      <div className="flex items-center gap-3">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          {feature.feature_name}
        </h2>
        {!feature.is_enabled && (
          <Badge variant="secondary" className="gap-1">
            <AlertTriangle className="h-3 w-3" />
            已禁用
          </Badge>
        )}
        {hasChanges && (
          <Badge variant="outline" className="text-yellow-600 border-yellow-600">
            有未保存的更改
          </Badge>
        )}
      </div>

      {/* 右侧:操作按钮 */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="gap-2"
          disabled={!hasChanges}
          onClick={onReset}
        >
          <RotateCcw className="h-4 w-4" />
          重置
        </Button>

        <Button
          variant="ghost"
          size="sm"
          className="gap-2"
          onClick={onShowHistory}
        >
          <History className="h-4 w-4" />
          历史
        </Button>

        <Button
          variant="default"
          size="sm"
          className="gap-2"
          disabled={!hasChanges || isSaving}
          onClick={onSave}
        >
          <Save className="h-4 w-4" />
          {isSaving ? '保存中...' : '保存'}
        </Button>
      </div>
    </div>
  );
}

/**
 * 工作台底部栏
 */
function WorkbenchFooter({
  feature,
  hasChanges,
}: {
  feature: AIFeatureConfigWithModels;
  hasChanges: boolean;
}) {
  return (
    <div className="flex items-center justify-between border-t border-gray-200 dark:border-gray-800 px-6 py-2 bg-gray-50 dark:bg-gray-800/50 text-xs text-muted-foreground">
      {/* 左侧:版本信息 */}
      <div className="flex items-center gap-4">
        <span>版本 v{feature.version || 1}</span>
        <span>•</span>
        <span>上次更新: {new Date(feature.updated_at).toLocaleString('zh-CN')}</span>
      </div>

      {/* 右侧:草稿状态 */}
      <div className="flex items-center gap-2">
        {hasChanges ? (
          <Badge variant="outline" className="text-xs">
            草稿状态
          </Badge>
        ) : (
          <span className="text-green-600 dark:text-green-400">✓ 已同步</span>
        )}
      </div>
    </div>
  );
}
