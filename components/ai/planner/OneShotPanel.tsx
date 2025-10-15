'use client';

import { useState } from 'react';
import { usePlannerStore } from '@/lib/stores/ai-planner-store';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Zap, AlertCircle } from 'lucide-react';
import { fetchPlannerAPI } from '@/lib/utils/fetch-with-retry';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

/**
 * 一次性输入面板
 *
 * 功能:
 * - 提供结构化的输入表单
 * - 一次性收集所有必要信息
 * - 直接生成项目计划(跳过澄清环节)
 */
export function OneShotPanel() {
  const {
    stage,
    error,
    isLoading,
    addMessage,
    startGeneration,
    setError,
    setResult,
    setStage,
  } = usePlannerStore();

  const [formData, setFormData] = useState({
    description: '',
    goal: '',
    timeline: '',
    team: '',
    priority: 'medium' as 'low' | 'medium' | 'high',
  });

  const handleInputChange = (
    field: keyof typeof formData,
    value: string
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const handleGenerate = async () => {
    // 验证必填字段
    if (!formData.description.trim()) {
      setError('请输入项目描述');
      return;
    }

    if (formData.description.trim().length < 20) {
      setError('项目描述至少需要20个字符,请提供更详细的信息');
      return;
    }

    // 构建完整的输入内容
    const fullContent = `
项目描述: ${formData.description}

${formData.goal ? `项目目标: ${formData.goal}` : ''}
${formData.timeline ? `时间要求: ${formData.timeline}` : ''}
${formData.team ? `团队情况: ${formData.team}` : ''}
优先级: ${formData.priority}
    `.trim();

    // 添加到对话历史
    addMessage({
      role: 'user',
      content: fullContent,
      timestamp: new Date().toISOString(),
    });

    // 开始生成
    startGeneration();

    try {
      // 调用API生成项目计划（一次性模式不需要澄清，带重试机制）
      const plannerResponse = await fetchPlannerAPI('generate', {
        userInput: fullContent,
        conversationHistory: [], // 一次性模式没有对话历史
        clarifyingAnswers: [],   // 一次性模式没有澄清问题
      });

      // 保存生成的项目计划
      setResult(plannerResponse);
    } catch (error) {
      console.error('生成项目计划失败:', error);
      setError(error instanceof Error ? error.message : '生成项目计划失败');
    }
  };

  // 初始输入阶段
  if (stage === 'input') {
    return (
      <div className="flex-1 flex flex-col p-6 space-y-4 overflow-auto">
        <div>
          <h3 className="text-lg font-semibold text-white mb-2 flex items-center gap-2">
            <Zap className="h-5 w-5 text-green-500" />
            快速输入项目信息
          </h3>
          <p className="text-sm text-gray-400">
            填写以下信息,AI将直接生成项目计划,无需问答环节
          </p>
        </div>

        {/* 项目描述(必填) */}
        <div className="space-y-2">
          <Label htmlFor="description" className="text-white">
            项目描述 <span className="text-red-500">*</span>
          </Label>
          <Textarea
            id="description"
            value={formData.description}
            onChange={(e) => handleInputChange('description', e.target.value)}
            placeholder="详细描述你的项目,包括背景、功能需求、技术要求等...

示例:
我们要做一个客服工单管理系统,给20人的客服团队用。主要功能是工单创建、分配、跟踪和统计。需要与现有的CRM系统集成,自动拉取客户信息。希望3个月内上线。我们有2个前端、2个后端开发。"
            className="resize-none bg-[#0f172a] border-gray-700 text-white placeholder-gray-500 focus:border-green-500 min-h-[200px]"
          />
          <p className="text-xs text-gray-500">
            至少20个字符,越详细越好
          </p>
        </div>

        {/* 项目目标(可选) */}
        <div className="space-y-2">
          <Label htmlFor="goal" className="text-white">
            核心目标(可选)
          </Label>
          <Input
            id="goal"
            value={formData.goal}
            onChange={(e) => handleInputChange('goal', e.target.value)}
            placeholder="例如: 提升客服响应速度,降低工单处理时间"
            className="bg-[#0f172a] border-gray-700 text-white"
          />
        </div>

        {/* 时间要求(可选) */}
        <div className="space-y-2">
          <Label htmlFor="timeline" className="text-white">
            时间要求(可选)
          </Label>
          <Input
            id="timeline"
            value={formData.timeline}
            onChange={(e) => handleInputChange('timeline', e.target.value)}
            placeholder="例如: 3个月内上线,或 2025年12月前完成"
            className="bg-[#0f172a] border-gray-700 text-white"
          />
        </div>

        {/* 团队情况(可选) */}
        <div className="space-y-2">
          <Label htmlFor="team" className="text-white">
            团队情况(可选)
          </Label>
          <Input
            id="team"
            value={formData.team}
            onChange={(e) => handleInputChange('team', e.target.value)}
            placeholder="例如: 2个前端、2个后端、1个产品经理"
            className="bg-[#0f172a] border-gray-700 text-white"
          />
        </div>

        {/* 优先级 */}
        <div className="space-y-2">
          <Label htmlFor="priority" className="text-white">
            项目优先级
          </Label>
          <Select
            value={formData.priority}
            onValueChange={(value) =>
              handleInputChange('priority', value as 'low' | 'medium' | 'high')
            }
          >
            <SelectTrigger
              id="priority"
              className="bg-[#0f172a] border-gray-700 text-white"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="low">低优先级</SelectItem>
              <SelectItem value="medium">中优先级</SelectItem>
              <SelectItem value="high">高优先级</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* 生成按钮 */}
        <Button
          onClick={handleGenerate}
          disabled={isLoading || !formData.description.trim()}
          className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
          size="lg"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              AI生成中...
            </>
          ) : (
            <>
              <Zap className="mr-2 h-4 w-4" />
              直接生成项目计划
            </>
          )}
        </Button>

        <p className="text-xs text-center text-gray-500">
          💡 提示: 输入的信息越详细,生成的项目计划越准确
        </p>
      </div>
    );
  }

  // 生成中阶段
  if (stage === 'generating') {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <Card className="w-full max-w-md bg-green-950/20 border-green-800">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              AI正在生成项目计划...
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-400 text-sm">
              正在分析需求、拆解任务、评估风险...
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 错误阶段
  if (stage === 'error') {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <Alert variant="destructive" className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error || '发生未知错误'}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return null;
}
