/**
 * PromptsTab - 提示词编辑标签页
 * 提供系统提示词和用户提示词模板的编辑功能
 */

'use client';

import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  MessageSquare,
  User,
  Copy,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import type { AIFeatureConfigWithModels } from '@/types/ai-config';
import { useState, useEffect, useMemo } from 'react';
import { useToast } from '@/hooks/use-toast';

interface PromptsTabProps {
  config: AIFeatureConfigWithModels;
  onChange: (updates: Partial<AIFeatureConfigWithModels>) => void;
}

/**
 * 提示词编辑标签页组件
 */
export function PromptsTab({ config, onChange }: PromptsTabProps) {
  const { toast } = useToast();
  const [systemPrompt, setSystemPrompt] = useState(config.system_prompt);
  const [userPromptTemplate, setUserPromptTemplate] = useState(
    config.user_prompt_template
  );

  // 同步外部 config 变更到本地状态
  useEffect(() => {
    setSystemPrompt(config.system_prompt);
    setUserPromptTemplate(config.user_prompt_template);
  }, [config.system_prompt, config.user_prompt_template]);

  // 应用更改
  const applyChanges = () => {
    onChange({
      system_prompt: systemPrompt,
      user_prompt_template: userPromptTemplate,
    });

    toast({
      title: '更改已应用',
      description: '提示词更改已暂存,请点击保存按钮持久化',
      duration: 2000,
    });
  };

  // 重置到配置值
  const resetToConfig = () => {
    setSystemPrompt(config.system_prompt);
    setUserPromptTemplate(config.user_prompt_template);
    toast({
      title: '已重置',
      description: '提示词已恢复到当前配置',
    });
  };

  // 复制到剪贴板
  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: '已复制',
        description: `${label}已复制到剪贴板`,
      });
    } catch (error) {
      toast({
        title: '复制失败',
        description: '无法访问剪贴板',
        variant: 'destructive',
      });
    }
  };

  // 检测是否有未应用的更改
  const hasLocalChanges = useMemo(() => {
    return systemPrompt !== config.system_prompt ||
      userPromptTemplate !== config.user_prompt_template;
  }, [systemPrompt, userPromptTemplate, config.system_prompt, config.user_prompt_template]);

  return (
    <div className="p-6 space-y-6">
      {/* 未保存提示 */}
      {hasLocalChanges && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800">
          <AlertCircle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
          <p className="text-sm text-yellow-800 dark:text-yellow-200">
            您有未应用的更改,请点击下方"应用更改"按钮
          </p>
        </div>
      )}

      {/* 系统提示词 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label htmlFor="system-prompt" className="text-sm font-medium flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            系统提示词
          </Label>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              {systemPrompt.length} 字符
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copyToClipboard(systemPrompt, '系统提示词')}
            >
              <Copy className="h-3 w-3" />
            </Button>
          </div>
        </div>

        <Textarea
          id="system-prompt"
          value={systemPrompt}
          onChange={(e) => setSystemPrompt(e.target.value)}
          placeholder="定义 AI 的角色、能力和行为准则..."
          className="min-h-[200px] font-mono text-sm"
          onBlur={applyChanges}
        />

        <p className="text-xs text-muted-foreground">
          系统提示词定义 AI 的基本角色和行为规范,会在每次对话开始时发送。
        </p>
      </div>

      {/* 用户提示词模板 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label htmlFor="user-prompt" className="text-sm font-medium flex items-center gap-2">
            <User className="h-4 w-4" />
            用户提示词模板
          </Label>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              {userPromptTemplate.length} 字符
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                copyToClipboard(userPromptTemplate, '用户提示词模板')
              }
            >
              <Copy className="h-3 w-3" />
            </Button>
          </div>
        </div>

        <Textarea
          id="user-prompt"
          value={userPromptTemplate}
          onChange={(e) => setUserPromptTemplate(e.target.value)}
          placeholder="定义用户消息的格式和变量占位符..."
          className="min-h-[200px] font-mono text-sm"
          onBlur={applyChanges}
        />

        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            用户提示词模板定义如何格式化用户输入。可以使用以下变量:
          </p>
          <div className="grid grid-cols-2 gap-2">
            <code className="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
              {'{{input}}'} - 用户输入内容
            </code>
            <code className="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
              {'{{context}}'} - 上下文信息
            </code>
            <code className="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
              {'{{project_id}}'} - 项目 ID
            </code>
            <code className="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
              {'{{task_id}}'} - 任务 ID
            </code>
          </div>
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-800">
        <Button
          variant="outline"
          size="sm"
          onClick={resetToConfig}
          disabled={!hasLocalChanges}
          className="gap-2"
        >
          <RotateCcw className="h-3 w-3" />
          重置
        </Button>

        <Button
          variant="default"
          size="sm"
          onClick={applyChanges}
          disabled={!hasLocalChanges}
        >
          应用更改
        </Button>
      </div>

      {/* 提示词最佳实践 */}
      <div className="rounded-lg border border-blue-200 dark:border-blue-800 p-4 bg-blue-50 dark:bg-blue-900/20">
        <h4 className="text-sm font-semibold mb-2 text-blue-900 dark:text-blue-100">
          💡 提示词最佳实践
        </h4>
        <ul className="space-y-1 text-xs text-blue-800 dark:text-blue-200">
          <li>• 系统提示词应该简洁明确,避免过长影响性能</li>
          <li>• 使用清晰的角色定义和行为约束</li>
          <li>• 用户提示词模板应该包含必要的上下文信息</li>
          <li>• 使用变量占位符使模板更加灵活</li>
          <li>• 定期测试提示词效果并根据反馈优化</li>
        </ul>
      </div>
    </div>
  );
}
