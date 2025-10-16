'use client';

import { useState, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/lazy-sheet';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Loader2, Sparkles, FileText, Folder, StickyNote, AlertCircle } from 'lucide-react';
import { ContentType, QuickAnalyzeResponse, QuickAnalyzeSuccessResponse } from '@/types/quick-create';
import { QuickCreateResultEditor } from './quick-create-result-editor';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface QuickCreatePanelProps {
  type: ContentType;
  isOpen: boolean;
  onClose: () => void;
  onAnalysisComplete?: (data: QuickAnalyzeSuccessResponse['data']) => void;
  contextProjectId?: string | null;
  contextProjectName?: string | null;
}

type PanelStage = 'input' | 'analyzing' | 'result';

const MIN_INPUT_LENGTH = 5;
const MAX_INPUT_LENGTH = 2000;

const IS_MAC = typeof window !== 'undefined' &&
  (navigator.userAgent.includes('Mac') || navigator.platform.includes('Mac'));

export function QuickCreatePanel({
  type,
  isOpen,
  onClose,
  onAnalysisComplete,
  contextProjectId,
  contextProjectName
}: QuickCreatePanelProps) {
  const [stage, setStage] = useState<PanelStage>('input');
  const [selectedType, setSelectedType] = useState<ContentType>(type);
  const [inputText, setInputText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<QuickAnalyzeSuccessResponse['data'] | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedType(type);
      setStage('input');
    }
  }, [type, isOpen]);

  const typeConfigs = {
    auto: {
      icon: Sparkles,
      label: '智能创建',
      color: 'text-purple-500',
      placeholder: '描述你想要创建的内容,AI会自动识别类型...\n\n示例:\n• "明天要完成用户登录功能"\n• "新建一个电商网站项目"\n• "记录今天的会议要点"',
    },
    task: {
      icon: FileText,
      label: '创建任务',
      color: 'text-blue-500',
      placeholder: '描述任务内容...\n\n示例:\n• "优化首页加载性能,目标从3s降低到1s以内"\n• "修复用户反馈的登录按钮失效问题"',
    },
    project: {
      icon: Folder,
      label: '创建项目',
      color: 'text-green-500',
      placeholder: '描述项目内容...\n\n示例:\n• "开发一个在线教育平台,支持视频直播和作业提交"\n• "重构现有的权限管理系统"',
    },
    note: {
      icon: StickyNote,
      label: '创建笔记',
      color: 'text-yellow-500',
      placeholder: '写下笔记内容...\n\n示例:\n• "今天会议讨论了Q1的产品规划,重点是移动端优化"\n• "学习了React 19的新特性"',
    },
  };

  const currentConfig = typeConfigs[selectedType];
  const Icon = currentConfig.icon;

  const validateInput = (text: string): string | null => {
    const trimmedText = text.trim();

    if (!trimmedText) {
      return '请输入内容';
    }

    if (trimmedText.length < MIN_INPUT_LENGTH) {
      return `内容太短,至少需要 ${MIN_INPUT_LENGTH} 个字符`;
    }

    if (trimmedText.length > MAX_INPUT_LENGTH) {
      return `内容太长,最多 ${MAX_INPUT_LENGTH} 个字符`;
    }

    return null;
  };

  const handleAnalyze = useCallback(async () => {
    const validationError = validateInput(inputText);
    if (validationError) {
      setError(validationError);
      return;
    }

    setStage('analyzing');
    setError(null);

    try {
      const response = await fetch('/api/ai/quick-analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: inputText.trim(),
          type: selectedType,
          context: {
            currentPage: window.location.pathname,
          },
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));

        let errorMessage = errorData.message || 'AI分析失败';

        switch (response.status) {
          case 400:
            errorMessage = '输入内容格式有误,请检查后重试';
            break;
          case 401:
            errorMessage = '未授权访问,请先登录';
            break;
          case 429:
            errorMessage = 'AI请求过于频繁,请稍后再试';
            break;
          case 500:
            errorMessage = 'AI服务暂时不可用,请稍后再试';
            break;
        }

        throw new Error(errorMessage);
      }

      const data = await response.json() as QuickAnalyzeResponse;

      if (!data.success) {
        throw new Error(data.error || 'AI分析失败');
      }

      console.log('[QuickCreatePanel] AI分析结果:', data);

      setAnalysisResult(data.data);
      setStage('result');

      toast.success('AI分析完成!', {
        description: '请确认分析结果并保存',
      });

      if (onAnalysisComplete) {
        onAnalysisComplete(data.data);
      }

    } catch (err) {
      console.error('[QuickCreatePanel] 分析失败:', err);
      const errorMessage = err instanceof Error ? err.message : '发生未知错误';
      setError(errorMessage);
      setStage('input');

      toast.error('分析失败', {
        description: errorMessage,
      });
    }
  }, [inputText, selectedType, onAnalysisComplete]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleAnalyze();
    }
  };

  const handleClose = () => {
    setInputText('');
    setError(null);
    setAnalysisResult(null);
    setStage('input');
    onClose();
  };

  const handleRetry = () => {
    setStage('input');
    setError(null);
  };

  const isInputStage = stage === 'input';
  const isAnalyzing = stage === 'analyzing';
  const isResultStage = stage === 'result';

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Icon className={cn('h-5 w-5', currentConfig.color)} />
            {currentConfig.label}
          </SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-4">
          {isInputStage && (
            <>
              <Tabs
                value={selectedType}
                onValueChange={(value) => setSelectedType(value as ContentType)}
              >
                <TabsList className="grid w-full grid-cols-4">
                  {Object.entries(typeConfigs).map(([key, config]) => {
                    const TabIcon = config.icon;
                    return (
                      <TabsTrigger key={key} value={key} className="flex items-center gap-1.5">
                        <TabIcon className="h-4 w-4" />
                        <span className="hidden sm:inline">{config.label.replace('创建', '')}</span>
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </Tabs>

              <div className="space-y-2">
                <Textarea
                  value={inputText}
                  onChange={(e) => {
                    setInputText(e.target.value);
                    if (error) setError(null);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={currentConfig.placeholder}
                  className="min-h-[200px] resize-none"
                  aria-label={`${currentConfig.label}输入框`}
                  aria-describedby="input-hint"
                  aria-invalid={!!error}
                />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span id="input-hint">
                    提示: 按{' '}
                    <kbd className="px-1.5 py-0.5 border rounded bg-muted">
                      {IS_MAC ? '⌘' : 'Ctrl'}
                    </kbd>
                    {' '}+{' '}
                    <kbd className="px-1.5 py-0.5 border rounded bg-muted">Enter</kbd>
                    {' '}快速提交
                  </span>
                  <span className={cn(
                    inputText.length > MAX_INPUT_LENGTH && 'text-destructive font-medium'
                  )}>
                    {inputText.length} / {MAX_INPUT_LENGTH}
                  </span>
                </div>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={handleClose}>
                  取消
                </Button>
                <Button
                  variant="ai"
                  onClick={handleAnalyze}
                  disabled={!inputText.trim()}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  AI分析
                </Button>
              </div>
            </>
          )}

          {isAnalyzing && (
            <div className="space-y-4 py-8">
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-6">
                <div className="flex flex-col items-center gap-4 text-center">
                  <Loader2 className="h-10 w-10 animate-spin text-blue-500" />
                  <div>
                    <p className="font-medium text-blue-900">AI 正在分析中...</p>
                    <p className="mt-1 text-sm text-blue-600">
                      正在理解您的需求并生成结构化内容
                    </p>
                  </div>
                  <Progress value={undefined} className="w-full" />
                </div>
              </div>
            </div>
          )}

          {isResultStage && analysisResult && (
            <>
              <QuickCreateResultEditor
                type={analysisResult.type === 'auto' ? ((analysisResult as any).content).detectedType : analysisResult.type}
                data={analysisResult.type === 'auto' ? ((analysisResult as any).content).data : analysisResult.content}
                onCancel={handleRetry}
                onSuccess={handleClose}
                contextProjectId={contextProjectId}
                contextProjectName={contextProjectName}
                smartMatching={analysisResult.smartMatching}
              />
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}