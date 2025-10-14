'use client';

import React from 'react';
import { PERTAnalysis} from '@/types/professional';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Clock,
  AlertTriangle,
  TrendingUp,
  Target,
  Calculator,
  BarChart3
} from 'lucide-react';
import { useTimezone } from '@/lib/hooks/useTimezone';

interface PERTAnalysisChartProps {
  analysis: PERTAnalysis;
  showDetailed?: boolean;
}

export function PERTAnalysisChart({ analysis, showDetailed = true }: PERTAnalysisChartProps) {
  const { formatters } = useTimezone();
  const { three_point_estimate, probability_ranges, risk_assessment } = analysis;

  // 获取风险颜色
  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'low':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'medium':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'high':
        return 'text-red-600 bg-red-50 border-red-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  // 获取风险标签
  const getRiskLabel = (risk: string) => {
    switch (risk) {
      case 'low':
        return '低风险';
      case 'medium':
        return '中等风险';
      case 'high':
        return '高风险';
      default:
        return '未知';
    }
  };

  // 格式化时间
  const formatDuration = (value: number, unit: string) => {
    return `${value.toFixed(1)} ${unit === 'hours' ? '小时' : unit === 'days' ? '天' : '周'}`;
  };

  return (
    <div className="space-y-6">
      {/* 三点估算概览 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Calculator className="h-5 w-5" />
            <span>三点估算结果</span>
          </CardTitle>
          <CardDescription>基于PERT方法的时间估算分析</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {formatDuration(three_point_estimate.optimistic, three_point_estimate.unit)}
              </div>
              <div className="text-sm text-muted-foreground">乐观估算 (O)</div>
            </div>
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {formatDuration(three_point_estimate.most_likely, three_point_estimate.unit)}
              </div>
              <div className="text-sm text-muted-foreground">最可能估算 (M)</div>
            </div>
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-red-600">
                {formatDuration(three_point_estimate.pessimistic, three_point_estimate.unit)}
              </div>
              <div className="text-sm text-muted-foreground">悲观估算 (P)</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center space-x-2 mb-2">
                <Target className="h-4 w-4 text-blue-600" />
                <span className="font-medium">期望时间 (TE)</span>
              </div>
              <div className="text-xl font-bold text-blue-600">
                {formatDuration(three_point_estimate.expected, three_point_estimate.unit)}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                公式: (O + 4M + P) / 6
              </div>
            </div>

            <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg">
              <div className="flex items-center space-x-2 mb-2">
                <TrendingUp className="h-4 w-4 text-orange-600" />
                <span className="font-medium">标准差 (σ)</span>
              </div>
              <div className="text-xl font-bold text-orange-600">
                {formatDuration(three_point_estimate.standard_deviation, three_point_estimate.unit)}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                公式: (P - O) / 6
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 风险评估 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <AlertTriangle className="h-5 w-5" />
            <span>风险评估</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className={`p-4 border rounded-lg ${getRiskColor(risk_assessment.schedule_risk)}`}>
              <div className="font-medium mb-2">进度风险等级</div>
              <div className="text-xl font-bold">
                {getRiskLabel(risk_assessment.schedule_risk)}
              </div>
            </div>

            <div className="p-4 border rounded-lg">
              <div className="font-medium mb-2">变异系数</div>
              <div className="text-xl font-bold">
                {risk_assessment.variability.toFixed(1)}%
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                标准差/期望值 × 100%
              </div>
            </div>

            <div className="p-4 border rounded-lg">
              <div className="font-medium mb-2">建议缓冲时间</div>
              <div className="text-xl font-bold">
                {formatDuration(risk_assessment.buffer_recommendation, three_point_estimate.unit)}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                基于风险水平调整
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 概率分布 */}
      {showDetailed && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <BarChart3 className="h-5 w-5" />
              <span>完成时间概率分布</span>
            </CardTitle>
            <CardDescription>基于正态分布的概率区间</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {probability_ranges.map((range, index) => (
                <div key={index} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">
                      {range.confidence}% 概率区间
                    </span>
                    <Badge variant="outline">
                      {formatDuration(range.min_duration, three_point_estimate.unit)} -
                      {formatDuration(range.max_duration, three_point_estimate.unit)}
                    </Badge>
                  </div>

                  {/* 可视化概率区间 */}
                  <div className="relative">
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${
                          range.confidence === 68 ? 'bg-green-500' :
                          range.confidence === 95 ? 'bg-blue-500' : 'bg-purple-500'
                        }`}
                        style={{ width: `${range.confidence}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground mt-1">
                      <span>{formatDuration(range.min_duration, three_point_estimate.unit)}</span>
                      <span className="font-medium">
                        期望: {formatDuration(three_point_estimate.expected, three_point_estimate.unit)}
                      </span>
                      <span>{formatDuration(range.max_duration, three_point_estimate.unit)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 详细数据 */}
      {showDetailed && (
        <Card>
          <CardHeader>
            <CardTitle>统计数据</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <div className="text-muted-foreground">方差</div>
                <div className="font-medium">
                  {three_point_estimate.variance.toFixed(3)}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">置信水平</div>
                <div className="font-medium">
                  {three_point_estimate.confidence_level}%
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">估算单位</div>
                <div className="font-medium">
                  {three_point_estimate.unit === 'hours' ? '小时' :
                   three_point_estimate.unit === 'days' ? '天' : '周'}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">更新时间</div>
                <div className="font-medium">
                  {formatters.formatDateTime(three_point_estimate.updated_at)}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}