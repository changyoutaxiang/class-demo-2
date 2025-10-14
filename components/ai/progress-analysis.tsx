"use client";

import { useState} from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  TrendingUp,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  TrendingDown,
  AlertTriangle,
  CheckCircle,
  Clock,
  Zap,
  Brain,
  Loader2,
  RefreshCw,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { toast } from "sonner";
import { useTimezone } from "@/lib/hooks/useTimezone";

interface ProgressAnalysisProps {
  projectId: string;
  projectName: string;
  className?: string;
}

interface AnalysisResult {
  overallHealth: 'excellent' | 'good' | 'warning' | 'critical';
  progressPercentage: number;
  completedTasks: number;
  totalTasks: number;
  blockedTasks: number;
  overdueTasks: number;
  estimatedCompletion: string;
  insights: {
    type: 'success' | 'warning' | 'error' | 'info';
    title: string;
    description: string;
  }[];
  recommendations: string[];
  risks: {
    level: 'high' | 'medium' | 'low';
    description: string;
    impact: string;
  }[];
}

export function ProgressAnalysis({ projectId, projectName, className }: ProgressAnalysisProps) {
  const { formatters } = useTimezone();
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // 移除自动分析,只在用户主动点击时执行

  const analyzeProgress = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/ai/analyze-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, projectName })
      });

      if (!response.ok) {
        throw new Error('分析失败');
      }

      const data = await response.json();
      setAnalysis(data.analysis);
      setLastUpdated(new Date());
    } catch (error: unknown) {
      toast.error('进度分析失败', {
        description: error instanceof Error ? error.message : String(error)});
    } finally {
      setLoading(false);
    }
  };

  const getHealthColor = (health: string) => {
    switch (health) {
      case 'excellent':
        return 'bg-green-500';
      case 'good':
        return 'bg-blue-500';
      case 'warning':
        return 'bg-yellow-500';
      case 'critical':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getHealthLabel = (health: string) => {
    switch (health) {
      case 'excellent':
        return '优秀';
      case 'good':
        return '良好';
      case 'warning':
        return '警告';
      case 'critical':
        return '严重';
      default:
        return '未知';
    }
  };

  const getInsightIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      case 'error':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      default:
        return <Brain className="h-4 w-4 text-blue-500" />;
    }
  };

  const getRiskIcon = (level: string) => {
    switch (level) {
      case 'high':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      case 'medium':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'low':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      default:
        return null;
    }
  };

  if (!expanded) {
    return (
      <Card className={`bg-[#1e293b] border-[#475569] ${className}`}>
        <CardHeader className="cursor-pointer" onClick={() => setExpanded(true)}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-purple-400" />
              <CardTitle className="text-lg">AI 进度分析</CardTitle>
              {analysis && (
                <Badge className={getHealthColor(analysis.overallHealth)}>
                  {getHealthLabel(analysis.overallHealth)}
                </Badge>
              )}
            </div>
            <ChevronDown className="h-5 w-5 text-gray-400" />
          </div>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className={`bg-[#1e293b] border-[#475569] ${className}`}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-purple-400" />
            <CardTitle className="text-lg">AI 进度分析</CardTitle>
            {analysis && (
              <Badge className={getHealthColor(analysis.overallHealth)}>
                {getHealthLabel(analysis.overallHealth)}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            {lastUpdated && (
              <span className="text-xs text-gray-400">
                {formatters.formatTime(lastUpdated)} 更新
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={analyzeProgress}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExpanded(false)}
            >
              <ChevronUp className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {loading && !analysis ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-purple-400" />
            <span className="ml-2 text-gray-400">AI正在分析项目进度...</span>
          </div>
        ) : analysis ? (
          <>
            {/* 进度概览 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <p className="text-sm text-gray-400">整体进度</p>
                <div className="flex items-center gap-2">
                  <Progress value={analysis.progressPercentage} className="flex-1" />
                  <span className="text-sm font-medium">{analysis.progressPercentage}%</span>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-gray-400">已完成任务</p>
                <p className="text-2xl font-bold">{analysis.completedTasks}/{analysis.totalTasks}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-gray-400">阻塞任务</p>
                <p className="text-2xl font-bold text-red-400">{analysis.blockedTasks}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-gray-400">逾期任务</p>
                <p className="text-2xl font-bold text-yellow-400">{analysis.overdueTasks}</p>
              </div>
            </div>

            {/* 预计完成时间 */}
            {analysis.estimatedCompletion && (
              <div className="flex items-center gap-2 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                <Clock className="h-5 w-5 text-blue-400" />
                <div>
                  <p className="text-sm font-medium">预计完成时间</p>
                  <p className="text-xs text-gray-400">{analysis.estimatedCompletion}</p>
                </div>
              </div>
            )}

            {/* AI 洞察 */}
            {analysis.insights && analysis.insights.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Zap className="h-4 w-4 text-yellow-400" />
                  AI 洞察
                </h3>
                <div className="space-y-2">
                  {analysis.insights.map((insight, index) => (
                    <div
                      key={index}
                      className="flex items-start gap-2 p-3 bg-gray-800/50 rounded-lg"
                    >
                      {getInsightIcon(insight.type)}
                      <div className="flex-1">
                        <p className="text-sm font-medium">{insight.title}</p>
                        <p className="text-xs text-gray-400">{insight.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 风险识别 */}
            {analysis.risks && analysis.risks.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-400" />
                  风险识别
                </h3>
                <div className="space-y-2">
                  {analysis.risks.map((risk, index) => (
                    <div
                      key={index}
                      className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg"
                    >
                      {getRiskIcon(risk.level)}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm font-medium">{risk.description}</p>
                          <Badge variant="outline" className="text-xs">
                            {risk.level === 'high' ? '高' : risk.level === 'medium' ? '中' : '低'}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-400">影响: {risk.impact}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AI 建议 */}
            {analysis.recommendations && analysis.recommendations.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Brain className="h-4 w-4 text-purple-400" />
                  AI 建议
                </h3>
                <div className="space-y-1">
                  {analysis.recommendations.map((recommendation, index) => (
                    <div
                      key={index}
                      className="flex items-start gap-2 p-2 bg-purple-500/10 rounded"
                    >
                      <CheckCircle className="h-4 w-4 text-purple-400 mt-0.5" />
                      <p className="text-sm text-gray-300">{recommendation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-8 space-y-3">
            <Brain className="h-12 w-12 mx-auto text-purple-400/50" />
            <div className="space-y-1">
              <p className="text-gray-300 font-medium">准备就绪</p>
              <p className="text-sm text-gray-500">点击右上角的刷新按钮开始AI分析</p>
            </div>
            <Button
              onClick={analyzeProgress}
              className="bg-purple-500 hover:bg-purple-600 text-white"
            >
              <Brain className="h-4 w-4 mr-2" />
              开始分析
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}