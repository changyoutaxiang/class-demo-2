/**
 * TestLabTab - 测试实验室标签页
 * 提供 AI 配置的实时测试功能
 */

'use client';

import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  PlayCircle,
  StopCircle,
  RotateCcw,
  Sparkles,
  Clock,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Copy,
} from 'lucide-react';
import type { AIFeatureConfigWithModels } from '@/types/ai-config';
import { useTestConfig } from '@/lib/ai-config/query-hooks';
import { useToast } from '@/hooks/use-toast';

interface TestLabTabProps {
  config: AIFeatureConfigWithModels;
}

/**
 * 测试实验室标签页组件
 */
export function TestLabTab({ config }: TestLabTabProps) {
  const { toast } = useToast();
  const [testInput, setTestInput] = useState('');
  const [testResult, setTestResult] = useState<{
    success: boolean;
    result?: string;
    usage?: {
      prompt_tokens: number;
      completion_tokens: number;
      total_tokens: number;
      estimated_cost: number;
    };
    model_used: string;
    execution_time_ms: number;
    error?: string;
  } | null>(null);

  const testMutation = useTestConfig();

  // 运行测试
  const handleRunTest = async () => {
    if (!testInput.trim()) {
      toast({
        title: '测试输入为空',
        description: '请输入测试内容',
        variant: 'destructive',
      });
      return;
    }

    try {
      const result = await testMutation.mutateAsync({
        featureKey: config.feature_key,
        input: testInput,
      });

      setTestResult(result);

      if (result.success) {
        toast({
          title: '测试成功',
          description: `使用模型: ${result.model_used}`,
        });
      }
    } catch (error) {
      console.error('Test failed:', error);
      toast({
        title: '测试失败',
        description: error instanceof Error ? error.message : '未知错误',
        variant: 'destructive',
      });
    }
  };

  // 复制结果
  const copyResult = async () => {
    if (!testResult?.result) return;

    try {
      await navigator.clipboard.writeText(testResult.result);
      toast({
        title: '已复制',
        description: '测试结果已复制到剪贴板',
      });
    } catch (error) {
      toast({
        title: '复制失败',
        description: '无法访问剪贴板',
        variant: 'destructive',
      });
    }
  };

  // 重置测试
  const resetTest = () => {
    setTestInput('');
    setTestResult(null);
  };

  return (
    <div className="p-6 space-y-6">
      {/* 配置概览 */}
      <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-4 bg-gray-50 dark:bg-gray-800/50">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-blue-500" />
          当前配置
        </h3>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <span className="text-muted-foreground">主模型:</span>
            <span className="ml-2 font-medium">
              {config.selected_model?.model_name || '未选择'}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">温度:</span>
            <span className="ml-2 font-medium">{config.temperature}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Max Tokens:</span>
            <span className="ml-2 font-medium">
              {config.max_tokens.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">超时:</span>
            <span className="ml-2 font-medium">
              {(config.timeout_ms / 1000).toFixed(1)}s
            </span>
          </div>
        </div>
      </div>

      {/* 测试输入 */}
      <div className="space-y-3">
        <Label htmlFor="test-input" className="text-sm font-medium">
          测试输入
        </Label>
        <Textarea
          id="test-input"
          value={testInput}
          onChange={(e) => setTestInput(e.target.value)}
          placeholder="输入测试内容..."
          className="min-h-[150px] font-mono text-sm"
          disabled={testMutation.isPending}
        />
        <p className="text-xs text-muted-foreground">
          输入将被传递给 AI 模型,使用当前配置的系统提示词和参数。
        </p>
      </div>

      {/* 操作按钮 */}
      <div className="flex items-center gap-2">
        <Button
          onClick={handleRunTest}
          disabled={testMutation.isPending || !testInput.trim()}
          className="gap-2"
        >
          {testMutation.isPending ? (
            <>
              <StopCircle className="h-4 w-4 animate-pulse" />
              测试中...
            </>
          ) : (
            <>
              <PlayCircle className="h-4 w-4" />
              运行测试
            </>
          )}
        </Button>

        <Button
          variant="ghost"
          onClick={resetTest}
          disabled={testMutation.isPending}
          className="gap-2"
        >
          <RotateCcw className="h-4 w-4" />
          重置
        </Button>
      </div>

      {/* 测试结果 */}
      {testResult && (
        <div className="space-y-4">
          {/* 状态和性能指标 */}
          <div className="flex items-center gap-2">
            {testResult.success ? (
              <Badge variant="default" className="gap-1">
                <CheckCircle2 className="h-3 w-3" />
                测试成功
              </Badge>
            ) : (
              <Badge variant="destructive" className="gap-1">
                <AlertCircle className="h-3 w-3" />
                测试失败
              </Badge>
            )}

            <Badge variant="outline" className="gap-1">
              <Sparkles className="h-3 w-3" />
              {testResult.model_used}
            </Badge>

            <Badge variant="outline" className="gap-1">
              <Clock className="h-3 w-3" />
              {testResult.execution_time_ms.toFixed(0)}ms
            </Badge>

            {testResult.usage && (
              <Badge variant="outline" className="gap-1">
                <DollarSign className="h-3 w-3" />
                ${testResult.usage.estimated_cost.toFixed(4)}
              </Badge>
            )}
          </div>

          {/* 错误信息 */}
          {testResult.error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{testResult.error}</AlertDescription>
            </Alert>
          )}

          {/* Token 使用情况 */}
          {testResult.usage && (
            <Card className="p-4 bg-gray-50 dark:bg-gray-800/50">
              <h4 className="text-sm font-semibold mb-3">Token 使用</h4>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <div className="text-muted-foreground">输入</div>
                  <div className="text-lg font-semibold">
                    {testResult.usage.prompt_tokens.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">输出</div>
                  <div className="text-lg font-semibold">
                    {testResult.usage.completion_tokens.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">总计</div>
                  <div className="text-lg font-semibold text-blue-600 dark:text-blue-400">
                    {testResult.usage.total_tokens.toLocaleString()}
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* 生成结果 */}
          {testResult.result && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">生成结果</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={copyResult}
                  className="gap-2"
                >
                  <Copy className="h-3 w-3" />
                  复制
                </Button>
              </div>
              <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-4 bg-white dark:bg-gray-900">
                <pre className="text-sm whitespace-pre-wrap font-mono overflow-x-auto">
                  {testResult.result}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 测试建议 */}
      <div className="rounded-lg border border-blue-200 dark:border-blue-800 p-4 bg-blue-50 dark:bg-blue-900/20">
        <h4 className="text-sm font-semibold mb-2 text-blue-900 dark:text-blue-100">
          💡 测试建议
        </h4>
        <ul className="space-y-1 text-xs text-blue-800 dark:text-blue-200">
          <li>• 使用真实场景的输入进行测试</li>
          <li>• 观察 Token 消耗和成本估算</li>
          <li>• 对比不同温度设置的输出差异</li>
          <li>• 测试极端情况和边界条件</li>
          <li>• 如果主模型失败,测试备用模型是否正常工作</li>
        </ul>
      </div>
    </div>
  );
}
