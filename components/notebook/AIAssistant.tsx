'use client';

import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sparkles,
  TrendingUp,
  Tag,
  Users,
  FolderOpen,
  CheckCircle2,
  AlertCircle,
  Lightbulb,
  RefreshCw,
  Loader2,
  ChevronDown,
  Zap,
  CheckCircle,
} from 'lucide-react';
import { NotebookAIMetadata } from '@/types/notebook';
import { cn } from '@/lib/utils';
import { useNotebookAIAnalysis } from '@/hooks/notebook/useNotebookAIAnalysis';
import { useTimezone } from '@/lib/hooks/useTimezone';

interface AIAssistantProps {
  notebookId: string;
  aiMetadata?: NotebookAIMetadata | null;
  aiSummary?: string | null;
  aiKeywords?: string[] | null;
  aiQualityScore?: number | null;
  lastAnalysisAt?: string | null;
  className?: string;
}

export function AIAssistant({
  notebookId,
  aiMetadata,
  aiSummary,
  aiKeywords,
  aiQualityScore,
  lastAnalysisAt,
  className,
}: AIAssistantProps) {
  // 时区 Hook
  const { formatters } = useTimezone();

  // 🔴 使用优化后的 AI 分析 Hook（局部增量更新，无需刷新回调）
  const { isAnalyzing, analysisProgress, analyze } = useNotebookAIAnalysis(notebookId);

  // 🟡 触发 AI 分析（自动局部更新缓存，避免全局刷新）
  const handleAnalyze = async (action: 'full' | 'quick' | 'quality' = 'full') => {
    try {
      await analyze({ action, force: true });
      // 不需要调用 onAnalyze 回调，因为 hook 内部已经完成局部更新
    } catch (error) {
      // 错误已在 hook 内部处理
    }
  };

  // ✅ 修复无限循环: 为 3 种分析类型创建稳定的点击处理器 Map
  const analyzeHandlers = useMemo(() => {
    const handlers = new Map<'full' | 'quick' | 'quality', () => void>();
    handlers.set('full', () => handleAnalyze('full'));
    handlers.set('quick', () => handleAnalyze('quick'));
    handlers.set('quality', () => handleAnalyze('quality'));
    return handlers;
  }, [analyze]);

  // 获取质量评分的颜色和标签
  const getQualityInfo = (score: number | null | undefined) => {
    if (!score) return { color: 'text-gray-400', label: '未评分', bg: 'bg-gray-100' };
    if (score >= 90) return { color: 'text-green-600', label: '优秀', bg: 'bg-green-100' };
    if (score >= 70) return { color: 'text-blue-600', label: '良好', bg: 'bg-blue-100' };
    if (score >= 50) return { color: 'text-yellow-600', label: '合格', bg: 'bg-yellow-100' };
    return { color: 'text-red-600', label: '需改进', bg: 'bg-red-100' };
  };

  const qualityInfo = getQualityInfo(aiQualityScore);
  const hasAnalysis = aiSummary || aiKeywords || aiMetadata;

  return (
    <div className={cn('h-full flex flex-col bg-background', className)}>
      {/* 头部 */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-500" />
            <h3 className="font-semibold">AI 助手</h3>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                disabled={isAnalyzing}
              >
                {isAnalyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" />
                    <ChevronDown className="h-3 w-3 ml-1" />
                  </>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={analyzeHandlers.get('full')}>
                <Sparkles className="h-4 w-4 mr-2" />
                <div>
                  <div className="font-medium">完整分析</div>
                  <div className="text-xs text-muted-foreground">摘要、关键词、实体、评分</div>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={analyzeHandlers.get('quick')}>
                <Zap className="h-4 w-4 mr-2" />
                <div>
                  <div className="font-medium">快速分析</div>
                  <div className="text-xs text-muted-foreground">仅摘要和关键词</div>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={analyzeHandlers.get('quality')}>
                <CheckCircle className="h-4 w-4 mr-2" />
                <div>
                  <div className="font-medium">质量检查</div>
                  <div className="text-xs text-muted-foreground">评分和改进建议</div>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {/* 显示分析进度 */}
        {isAnalyzing && analysisProgress && (
          <p className="text-xs text-muted-foreground animate-pulse">
            {analysisProgress}
          </p>
        )}
        {/* 显示最后分析时间 */}
        {!isAnalyzing && lastAnalysisAt && (
          <p className="text-xs text-muted-foreground">
            最后分析: {formatters.formatDateTime(lastAnalysisAt)}
          </p>
        )}
      </div>

      {/* 内容区域 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {!hasAnalysis ? (
          // 空状态
          <div className="flex flex-col items-center justify-center h-full text-center p-6">
            <Sparkles className="h-12 w-12 text-muted-foreground mb-4" />
            <h4 className="font-medium mb-2">开始 AI 分析</h4>
            <p className="text-sm text-muted-foreground mb-4">
              AI 将帮助您提取摘要、关键词和改进建议
            </p>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button disabled={isAnalyzing}>
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {analysisProgress || '分析中...'}
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-4 w-4" />
                      开始分析
                      <ChevronDown className="ml-2 h-3 w-3" />
                    </>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={analyzeHandlers.get('full')}>
                  <Sparkles className="h-4 w-4 mr-2" />
                  <div>
                    <div className="font-medium">完整分析</div>
                    <div className="text-xs text-muted-foreground">摘要、关键词、实体、评分</div>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={analyzeHandlers.get('quick')}>
                  <Zap className="h-4 w-4 mr-2" />
                  <div>
                    <div className="font-medium">快速分析</div>
                    <div className="text-xs text-muted-foreground">仅摘要和关键词，更快速</div>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={analyzeHandlers.get('quality')}>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  <div>
                    <div className="font-medium">质量检查</div>
                    <div className="text-xs text-muted-foreground">评分和改进建议</div>
                  </div>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : (
          <>
            {/* 质量评分 */}
            {aiQualityScore !== null && aiQualityScore !== undefined && (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      质量评分
                    </CardTitle>
                    <Badge className={cn(qualityInfo.bg, qualityInfo.color)}>
                      {qualityInfo.label}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-3">
                    <div className="text-3xl font-bold">{aiQualityScore}</div>
                    <div className="flex-1">
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className={cn(
                            'h-full transition-all',
                            aiQualityScore >= 90 ? 'bg-green-500' :
                            aiQualityScore >= 70 ? 'bg-blue-500' :
                            aiQualityScore >= 50 ? 'bg-yellow-500' : 'bg-red-500'
                          )}
                          style={{ width: `${aiQualityScore}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 摘要 */}
            {aiSummary && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    AI 摘要
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {aiSummary}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* 关键词 */}
            {aiKeywords && aiKeywords.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Tag className="h-4 w-4" />
                    关键词
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {aiKeywords.map((keyword, index) => (
                      <Badge key={index} variant="secondary">
                        {keyword}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 实体识别 */}
            {aiMetadata?.entities && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">实体识别</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {aiMetadata.entities.people && aiMetadata.entities.people.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <Users className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs font-medium">人员</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {aiMetadata.entities.people.map((person, index) => (
                          <Badge key={index} variant="outline" className="text-xs">
                            {person}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {aiMetadata.entities.projects && aiMetadata.entities.projects.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <FolderOpen className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs font-medium">项目</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {aiMetadata.entities.projects.map((project, index) => (
                          <Badge key={index} variant="outline" className="text-xs">
                            {project}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {aiMetadata.entities.technologies && aiMetadata.entities.technologies.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <Sparkles className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs font-medium">技术</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {aiMetadata.entities.technologies.map((tech, index) => (
                          <Badge key={index} variant="outline" className="text-xs">
                            {tech}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* 行动项 */}
            {aiMetadata?.actionItems && aiMetadata.actionItems.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    行动项
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {aiMetadata.actionItems.map((item, index) => (
                      <li key={index} className="text-sm flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {/* 改进建议 */}
            {aiMetadata?.quality_suggestions && aiMetadata.quality_suggestions.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Lightbulb className="h-4 w-4" />
                    改进建议
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {aiMetadata.quality_suggestions.map((suggestion, index) => (
                      <li key={index} className="text-sm flex items-start gap-2">
                        <Lightbulb className="h-4 w-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                        <span>{suggestion}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
