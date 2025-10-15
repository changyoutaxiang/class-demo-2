'use client';

/**
 * InsightsPanel - AI配置洞察面板
 *
 * 功能:
 * - 展示AI功能配置统计数据
 * - 展示AI使用统计(Token、成本、调用次数)
 * - 支持时间范围切换(今日、本周、本月)
 * - 可视化图表展示趋势数据
 * - 懒加载优化,按需加载
 *
 * M4.1: 基础InsightsPanel组件
 */

import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Zap,
  TrendingUp,
  Target,
  Brain,
  DollarSign,
  BarChart3,
  Loader2,
  RefreshCw,
  Calendar,
  ChevronDown,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { AIConfigStats } from '@/types/ai-config';
import { aiConfigKeys } from '@/lib/ai-config/query-hooks';
import { InsightsCharts } from './insights-charts';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

// ==================== 类型定义 ====================

type TimePeriod = 'day' | 'week' | 'month' | 'all';

interface UsageStats {
  summary: {
    totalTokens: number;
    totalCost: number;
    totalCalls: number;
    modelsUsed: number;
  };
  period: string;
}

interface StatCardProps {
  label: string;
  value: string | number;
  subtext: string;
  icon: React.ElementType;
  color: string;
  bgLight: string;
  iconColor: string;
}

interface InsightsPanelProps {
  /** 初始化的配置统计数据 */
  initialStats?: AIConfigStats;
  /** 刷新回调 */
  onRefresh?: () => void;
}

// ==================== 子组件 ====================

/**
 * 统计卡片组件
 */
function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  bgLight,
  iconColor,
}: StatCardProps) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-gray-200 bg-white p-4 hover:shadow-md transition-all duration-200 hover:scale-[1.02]">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600">{label}</p>
          <p className="mt-2 text-3xl font-bold text-gray-900 truncate">{value}</p>
          <p className="mt-1 text-xs text-gray-500 truncate">{subtext}</p>
        </div>
        <div className={`${bgLight} rounded-lg p-2 flex-shrink-0`}>
          <Icon className={`h-6 w-6 ${iconColor}`} />
        </div>
      </div>
    </div>
  );
}

/**
 * 加载骨架屏
 */
function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="h-32 rounded-lg border border-gray-200 bg-gray-50 animate-pulse"
        />
      ))}
    </div>
  );
}

/**
 * 空状态组件
 */
function EmptyState() {
  return (
    <div className="text-center py-12">
      <Brain className="h-16 w-16 text-gray-400 mx-auto mb-4" />
      <p className="text-gray-500 text-lg">暂无使用数据</p>
      <p className="text-gray-400 text-sm mt-2">开始使用AI功能后,这里将显示统计信息</p>
    </div>
  );
}

/**
 * 错误状态组件
 */
function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
      <p className="text-red-600 font-medium mb-3">加载失败</p>
      <p className="text-red-500 text-sm mb-4">{message}</p>
      <Button
        variant="outline"
        size="sm"
        onClick={onRetry}
        className="border-red-300 text-red-600 hover:bg-red-50"
      >
        <RefreshCw className="h-4 w-4 mr-2" />
        重试
      </Button>
    </div>
  );
}

// ==================== 工具函数 ====================

/**
 * 格式化数字为千分位
 * @example formatNumber(1000000) => "1,000,000"
 */
export function formatNumber(num: number): string {
  return new Intl.NumberFormat('zh-CN').format(num);
}

/**
 * 格式化成本为美元货币
 * @example formatCost(1.2345) => "$1.2345"
 */
export function formatCost(cost: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(cost);
}

/**
 * 格式化Token数量(简化大数字)
 * @example formatTokens(1500000) => "1.5M"
 * @example formatTokens(5000) => "5.0K"
 */
export function formatTokens(tokens: number): string {
  if (tokens >= 1000000) {
    return `${(tokens / 1000000).toFixed(1)}M`;
  } else if (tokens >= 1000) {
    return `${(tokens / 1000).toFixed(1)}K`;
  }
  return formatNumber(tokens);
}

/**
 * 获取时间范围标签
 * @example getPeriodLabel('day') => "今日"
 */
export function getPeriodLabel(period: TimePeriod): string {
  const labels: Record<TimePeriod, string> = {
    day: '今日',
    week: '本周',
    month: '本月',
    all: '全部',
  };
  return labels[period];
}

// ==================== 主组件 ====================

export function InsightsPanel({ initialStats, onRefresh }: InsightsPanelProps) {
  const [period, setPeriod] = useState<TimePeriod>('day');

  // 获取AI配置统计数据
  const {
    data: stats,
    isLoading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useQuery({
    queryKey: aiConfigKeys.stats(),
    queryFn: async () => {
      const response = await fetch('/api/ai-config/stats');
      if (!response.ok) {
        throw new Error('获取配置统计失败');
      }
      return response.json() as Promise<AIConfigStats>;
    },
    initialData: initialStats,
    staleTime: 2 * 60 * 1000, // 2分钟
    refetchInterval: 5 * 60 * 1000, // 5分钟自动刷新
    refetchIntervalInBackground: false,
    retry: 2, // 失败后重试2次
    retryDelay: 1000, // 重试延迟1秒
  });

  // 获取AI使用统计数据
  const {
    data: usageStats,
    isLoading: usageLoading,
    error: usageError,
    refetch: refetchUsage,
  } = useQuery({
    queryKey: [...aiConfigKeys.all, 'usage-stats', period] as const,
    queryFn: async () => {
      const response = await fetch(`/api/ai-usage-stats?period=${period}`);
      if (!response.ok) {
        throw new Error('获取使用统计失败');
      }
      return response.json() as Promise<UsageStats>;
    },
    staleTime: 1 * 60 * 1000, // 1分钟
    retry: 2,
    retryDelay: 1000,
  });

  // AI配置统计卡片数据
  const configStatCards: StatCardProps[] = useMemo(() => {
    if (!stats) return [];

    return [
      {
        label: 'AI功能总数',
        value: stats.total_features,
        subtext: `${stats.enabled_features} 个已启用`,
        icon: Target,
        color: 'bg-blue-500',
        bgLight: 'bg-blue-50',
        iconColor: 'text-blue-600',
      },
      {
        label: '可用模型',
        value: stats.active_models,
        subtext: `共 ${stats.total_models} 个模型`,
        icon: Zap,
        color: 'bg-green-500',
        bgLight: 'bg-green-50',
        iconColor: 'text-green-600',
      },
      {
        label: '总调用次数',
        value: stats.total_usage_count,
        subtext: stats.most_used_feature
          ? `最常用: ${stats.most_used_feature.feature_name}`
          : '暂无使用记录',
        icon: TrendingUp,
        color: 'bg-purple-500',
        bgLight: 'bg-purple-50',
        iconColor: 'text-purple-600',
      },
      {
        label: '平均温度',
        value: stats.average_temperature.toFixed(2),
        subtext: '所有功能的平均值',
        icon: Activity,
        color: 'bg-orange-500',
        bgLight: 'bg-orange-50',
        iconColor: 'text-orange-600',
      },
    ];
  }, [stats]);

  // AI使用统计卡片数据
  const usageStatCards: StatCardProps[] = useMemo(() => {
    if (!usageStats) return [];

    return [
      {
        label: `${getPeriodLabel(period)}Token使用`,
        value: formatTokens(usageStats.summary.totalTokens),
        subtext: usageStats.period,
        icon: Brain,
        color: 'bg-blue-500',
        bgLight: 'bg-blue-50',
        iconColor: 'text-blue-600',
      },
      {
        label: `${getPeriodLabel(period)}成本`,
        value: formatCost(usageStats.summary.totalCost),
        subtext: 'USD',
        icon: DollarSign,
        color: 'bg-green-500',
        bgLight: 'bg-green-50',
        iconColor: 'text-green-600',
      },
      {
        label: `${getPeriodLabel(period)}调用`,
        value: formatNumber(usageStats.summary.totalCalls),
        subtext: '次',
        icon: BarChart3,
        color: 'bg-purple-500',
        bgLight: 'bg-purple-50',
        iconColor: 'text-purple-600',
      },
      {
        label: '使用模型数',
        value: usageStats.summary.modelsUsed,
        subtext: '个不同模型',
        icon: Zap,
        color: 'bg-orange-500',
        bgLight: 'bg-orange-50',
        iconColor: 'text-orange-600',
      },
    ];
  }, [usageStats, period]);

  // 刷新所有数据
  const handleRefreshAll = () => {
    refetchStats();
    refetchUsage();
    onRefresh?.();
  };

  return (
    <Tabs defaultValue="overview" className="space-y-6">
      {/* 标签页导航 */}
      <div className="flex items-center justify-between border-b border-gray-200">
        <TabsList className="bg-transparent">
          <TabsTrigger value="overview" className="data-[state=active]:border-blue-600">
            概览
          </TabsTrigger>
          <TabsTrigger value="charts" className="data-[state=active]:border-blue-600">
            趋势图表
          </TabsTrigger>
        </TabsList>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefreshAll}
          disabled={statsLoading || usageLoading}
          className="bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
          aria-label="刷新所有数据"
        >
          {(statsLoading || usageLoading) ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <RefreshCw className="h-4 w-4 mr-2" />
          )}
          刷新
        </Button>
      </div>

      {/* 概览标签页 */}
      <TabsContent value="overview" className="space-y-6 mt-6">
        {/* AI配置统计 */}
        <Card className="border-gray-200">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-semibold text-gray-900">
              AI功能配置统计
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsError ? (
              <ErrorState
                message={
                  statsError instanceof Error ? statsError.message : '未知错误'
                }
                onRetry={() => refetchStats()}
              />
            ) : statsLoading && !stats ? (
              <LoadingSkeleton />
            ) : stats ? (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {configStatCards.map((stat, index) => (
                  <StatCard key={index} {...stat} />
                ))}
              </div>
            ) : (
              <EmptyState />
            )}
          </CardContent>
        </Card>

        {/* AI使用统计 */}
        <Card className="border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Brain className="h-5 w-5 text-blue-600" />
                  AI使用统计
                </CardTitle>
                <p className="text-sm text-gray-600 mt-1">
                  实时显示您的AI模型使用情况和成本
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Select
                  value={period}
                  onValueChange={(value) => setPeriod(value as TimePeriod)}
                >
                  <SelectTrigger
                    className="w-[140px] bg-white border-gray-300"
                    aria-label="选择时间范围"
                  >
                    <Calendar className="h-4 w-4 mr-2" />
                    <SelectValue placeholder="选择时间" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day">今日</SelectItem>
                    <SelectItem value="week">本周</SelectItem>
                    <SelectItem value="month">本月</SelectItem>
                    <SelectItem value="all">全部</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {usageError ? (
              <ErrorState
                message={
                  usageError instanceof Error ? usageError.message : '未知错误'
                }
                onRetry={() => refetchUsage()}
              />
            ) : usageLoading ? (
              <LoadingSkeleton />
            ) : usageStatCards.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {usageStatCards.map((stat, index) => (
                  <StatCard key={index} {...stat} />
                ))}
              </div>
            ) : (
              <EmptyState />
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* 趋势图表标签页 */}
      <TabsContent value="charts" className="mt-6">
        <InsightsCharts
          trendData={[]}
          modelDistribution={[]}
          isLoading={usageLoading}
        />
      </TabsContent>
    </Tabs>
  );
}

export default InsightsPanel;
