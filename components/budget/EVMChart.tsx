'use client';

import React from 'react';
import { EVMMetrics } from '@/types/professional';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Target,
  AlertTriangle,
  CheckCircle
} from 'lucide-react';

interface EVMChartProps {
  metrics: EVMMetrics;
}

export function EVMChart({ metrics }: EVMChartProps) {
  const {
    plannedValue,
    earnedValue,
    actualCost,
    costVariance,
    scheduleVariance,
    costPerformanceIndex,
    schedulePerformanceIndex,
    budgetAtCompletion,
    estimateAtCompletion,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    estimateToComplete,
    varianceAtCompletion,
  } = metrics;

  // 格式化货币
  const formatCurrency = (amount: number) => {
    return `¥${amount.toLocaleString('zh-CN')}`;
  };

  // 格式化百分比
  const formatPercentage = (value: number) => {
    return `${(value * 100).toFixed(1)}%`;
  };

  // 获取绩效指标颜色
  const getPerformanceColor = (value: number, threshold = 1) => {
    if (value >= threshold) return 'text-green-600';
    if (value >= threshold * 0.9) return 'text-yellow-600';
    return 'text-red-600';
  };

  // 获取方差颜色
  const getVarianceColor = (value: number) => {
    if (value >= 0) return 'text-green-600';
    if (value >= -0.1 * plannedValue) return 'text-yellow-600';
    return 'text-red-600';
  };

  // 进度百分比
  const scheduleProgress = plannedValue > 0 ? (earnedValue / plannedValue) * 100 : 0;
  const costEfficiency = actualCost > 0 ? (earnedValue / actualCost) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* 核心指标卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">计划价值 (PV)</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(plannedValue)}</div>
            <p className="text-xs text-muted-foreground">
              基准计划的预算价值
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">挣得价值 (EV)</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(earnedValue)}</div>
            <p className="text-xs text-muted-foreground">
              已完成工作的预算价值
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">实际成本 (AC)</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(actualCost)}</div>
            <p className="text-xs text-muted-foreground">
              已完成工作的实际成本
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 绩效指标 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>绩效指标</CardTitle>
            <CardDescription>成本和进度绩效分析</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">成本绩效指数 (CPI)</span>
              <div className="flex items-center space-x-2">
                <Badge className={getPerformanceColor(costPerformanceIndex)}>
                  {costPerformanceIndex.toFixed(2)}
                </Badge>
                {costPerformanceIndex >= 1 ? (
                  <TrendingUp className="h-4 w-4 text-green-600" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-red-600" />
                )}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">进度绩效指数 (SPI)</span>
              <div className="flex items-center space-x-2">
                <Badge className={getPerformanceColor(schedulePerformanceIndex)}>
                  {schedulePerformanceIndex.toFixed(2)}
                </Badge>
                {schedulePerformanceIndex >= 1 ? (
                  <TrendingUp className="h-4 w-4 text-green-600" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-red-600" />
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>成本效率</span>
                <span>{formatPercentage(costPerformanceIndex)}</span>
              </div>
              <Progress value={Math.min(costEfficiency, 150)} className="h-2" />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>进度完成度</span>
                <span>{formatPercentage(schedulePerformanceIndex)}</span>
              </div>
              <Progress value={Math.min(scheduleProgress, 100)} className="h-2" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>方差分析</CardTitle>
            <CardDescription>成本和进度偏差情况</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">成本偏差 (CV)</span>
              <div className="flex items-center space-x-2">
                <span className={`text-sm font-bold ${getVarianceColor(costVariance)}`}>
                  {formatCurrency(costVariance)}
                </span>
                {costVariance >= 0 ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                )}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">进度偏差 (SV)</span>
              <div className="flex items-center space-x-2">
                <span className={`text-sm font-bold ${getVarianceColor(scheduleVariance)}`}>
                  {formatCurrency(scheduleVariance)}
                </span>
                {scheduleVariance >= 0 ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                )}
              </div>
            </div>

            <div className="pt-4 border-t">
              <div className="text-sm text-muted-foreground mb-2">项目预测</div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-xs">预算总额 (BAC)</span>
                  <span className="text-xs font-medium">{formatCurrency(budgetAtCompletion)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs">完工估算 (EAC)</span>
                  <span className="text-xs font-medium">{formatCurrency(estimateAtCompletion)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs">完工偏差 (VAC)</span>
                  <span className={`text-xs font-medium ${getVarianceColor(varianceAtCompletion)}`}>
                    {formatCurrency(varianceAtCompletion)}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 健康状态总结 */}
      <Card>
        <CardHeader>
          <CardTitle>项目健康状态</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center">
              <div className={`text-2xl font-bold ${getPerformanceColor(costPerformanceIndex)}`}>
                {costPerformanceIndex >= 1 ? '良好' : costPerformanceIndex >= 0.9 ? '注意' : '警告'}
              </div>
              <div className="text-sm text-muted-foreground">成本控制</div>
            </div>
            <div className="text-center">
              <div className={`text-2xl font-bold ${getPerformanceColor(schedulePerformanceIndex)}`}>
                {schedulePerformanceIndex >= 1 ? '按期' : schedulePerformanceIndex >= 0.9 ? '轻微延期' : '严重延期'}
              </div>
              <div className="text-sm text-muted-foreground">进度控制</div>
            </div>
            <div className="text-center">
              <div className={`text-2xl font-bold ${getVarianceColor(varianceAtCompletion)}`}>
                {varianceAtCompletion >= 0 ? '预算内' : '超预算'}
              </div>
              <div className="text-sm text-muted-foreground">预算状态</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}