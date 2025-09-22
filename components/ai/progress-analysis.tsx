"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Brain,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Clock,
  Target,
  Lightbulb,
  AlertCircle,
  Calendar
} from "lucide-react";
import { toast } from "sonner";

interface ProgressAnalysis {
  overallRisk: 'low' | 'medium' | 'high' | 'critical';
  riskFactors: Array<{
    type: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
    impact: string;
  }>;
  recommendations: string[];
  predictions: {
    expectedCompletionDate?: string;
    probabilityOfOnTimeCompletion: number;
    estimatedDelayDays?: number;
  };
  insights: {
    strengths: string[];
    concerns: string[];
    suggestions: string[];
  };
}

interface ProgressAnalysisProps {
  projectId: string;
  projectName: string;
}

const riskColors = {
  low: { bg: "bg-green-500", text: "text-green-300", border: "border-green-500" },
  medium: { bg: "bg-yellow-500", text: "text-yellow-300", border: "border-yellow-500" },
  high: { bg: "bg-orange-500", text: "text-orange-300", border: "border-orange-500" },
  critical: { bg: "bg-red-500", text: "text-red-300", border: "border-red-500" }
};

const severityColors = {
  low: "bg-green-100 text-green-800 border-green-200",
  medium: "bg-yellow-100 text-yellow-800 border-yellow-200",
  high: "bg-red-100 text-red-800 border-red-200"
};

export function ProgressAnalysis({ projectId, projectName }: ProgressAnalysisProps) {
  const [analysis, setAnalysis] = useState<ProgressAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyzeProgress = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/ai/progress-analysis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ projectId })
      });

      if (!response.ok) {
        throw new Error('分析失败');
      }

      const data = await response.json();
      setAnalysis(data.analysis);
      toast.success('AI进度分析完成');
    } catch (error) {
      console.error('Analysis error:', error);
      setError('分析失败，请稍后重试');
      toast.error('AI分析失败');
    } finally {
      setLoading(false);
    }
  };

  if (!analysis) {
    return (
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Brain className="h-5 w-5" />
            AI进度分析
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-gray-400">
            使用AI技术分析项目 "{projectName}" 的进度状况，识别风险并提供改进建议。
          </p>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-md">
              <p className="text-red-300 text-sm">{error}</p>
            </div>
          )}

          <Button
            onClick={analyzeProgress}
            disabled={loading}
            className="w-full bg-[#3b82f6] hover:bg-[#2563eb] text-white"
          >
            {loading ? (
              <>
                <div className="animate-spin mr-2 h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                分析中...
              </>
            ) : (
              <>
                <Brain className="h-4 w-4 mr-2" />
                开始AI分析
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const riskColor = riskColors[analysis.overallRisk];

  return (
    <div className="space-y-6">
      {/* 总体风险评估 */}
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader>
          <CardTitle className="text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5" />
              AI进度分析结果
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={analyzeProgress}
              disabled={loading}
              className="bg-[#1e293b] border-[#475569] text-white hover:bg-[#475569]"
            >
              重新分析
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className={`p-4 rounded-lg border-2 ${riskColor.border} bg-opacity-10`}>
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full ${riskColor.bg}`} />
              <div>
                <h3 className="text-lg font-semibold text-white">
                  总体风险等级：
                  <span className={`ml-2 ${riskColor.text}`}>
                    {analysis.overallRisk === 'low' && '低风险'}
                    {analysis.overallRisk === 'medium' && '中等风险'}
                    {analysis.overallRisk === 'high' && '高风险'}
                    {analysis.overallRisk === 'critical' && '严重风险'}
                  </span>
                </h3>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 预测信息 */}
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Target className="h-5 w-5" />
            项目预测
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-3 bg-[#0f172a] rounded-lg border border-[#475569]">
              <div className="flex items-center gap-2 mb-1">
                <Clock className="h-4 w-4 text-blue-400" />
                <span className="text-sm text-gray-400">按时完成概率</span>
              </div>
              <p className="text-xl font-bold text-white">
                {(analysis.predictions.probabilityOfOnTimeCompletion * 100).toFixed(0)}%
              </p>
            </div>

            {analysis.predictions.expectedCompletionDate && (
              <div className="p-3 bg-[#0f172a] rounded-lg border border-[#475569]">
                <div className="flex items-center gap-2 mb-1">
                  <Calendar className="h-4 w-4 text-green-400" />
                  <span className="text-sm text-gray-400">预计完成日期</span>
                </div>
                <p className="text-xl font-bold text-white">
                  {new Date(analysis.predictions.expectedCompletionDate).toLocaleDateString('zh-CN')}
                </p>
              </div>
            )}

            {analysis.predictions.estimatedDelayDays && (
              <div className="p-3 bg-[#0f172a] rounded-lg border border-[#475569]">
                <div className="flex items-center gap-2 mb-1">
                  <AlertTriangle className="h-4 w-4 text-orange-400" />
                  <span className="text-sm text-gray-400">预计延期天数</span>
                </div>
                <p className="text-xl font-bold text-white">
                  {analysis.predictions.estimatedDelayDays} 天
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 风险因素 */}
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              风险因素
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[300px]">
              <div className="space-y-3">
                {analysis.riskFactors.map((risk, index) => (
                  <div
                    key={index}
                    className="p-3 bg-[#0f172a] rounded-lg border border-[#475569]"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="font-medium text-white">{risk.type}</h4>
                      <Badge variant="outline" className={severityColors[risk.severity]}>
                        {risk.severity === 'low' && '低'}
                        {risk.severity === 'medium' && '中'}
                        {risk.severity === 'high' && '高'}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-400 mb-2">{risk.description}</p>
                    <div className="text-xs text-gray-500">
                      <strong>影响:</strong> {risk.impact}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* 改进建议 */}
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Lightbulb className="h-5 w-5" />
              改进建议
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[300px]">
              <div className="space-y-2">
                {analysis.recommendations.map((recommendation, index) => (
                  <div
                    key={index}
                    className="flex items-start gap-3 p-3 bg-[#0f172a] rounded-lg border border-[#475569]"
                  >
                    <CheckCircle className="h-4 w-4 text-green-400 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-gray-300">{recommendation}</p>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {/* 深度洞察 */}
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            深度洞察
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* 优势 */}
            <div>
              <h4 className="font-medium text-green-400 mb-3 flex items-center gap-2">
                <CheckCircle className="h-4 w-4" />
                项目优势
              </h4>
              <div className="space-y-2">
                {analysis.insights.strengths.map((strength, index) => (
                  <div key={index} className="text-sm text-gray-300 bg-green-500/10 p-2 rounded border-l-2 border-green-500">
                    {strength}
                  </div>
                ))}
              </div>
            </div>

            {/* 关注点 */}
            <div>
              <h4 className="font-medium text-yellow-400 mb-3 flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                关注点
              </h4>
              <div className="space-y-2">
                {analysis.insights.concerns.map((concern, index) => (
                  <div key={index} className="text-sm text-gray-300 bg-yellow-500/10 p-2 rounded border-l-2 border-yellow-500">
                    {concern}
                  </div>
                ))}
              </div>
            </div>

            {/* 改进建议 */}
            <div>
              <h4 className="font-medium text-blue-400 mb-3 flex items-center gap-2">
                <Lightbulb className="h-4 w-4" />
                改进方向
              </h4>
              <div className="space-y-2">
                {analysis.insights.suggestions.map((suggestion, index) => (
                  <div key={index} className="text-sm text-gray-300 bg-blue-500/10 p-2 rounded border-l-2 border-blue-500">
                    {suggestion}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}