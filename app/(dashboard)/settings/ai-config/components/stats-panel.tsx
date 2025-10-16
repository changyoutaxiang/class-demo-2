'use client';

import { useState, useEffect } from 'react';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import type { AIConfigStats } from '@/types/ai-config';
import {
  Activity,
  Zap,
  TrendingUp,
  Target,
  Brain,
  DollarSign,
  BarChart3,
  Loader2,
  RefreshCw
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase/client';

interface EnhancedStatsPanelProps {
  stats: AIConfigStats;
  onStatsUpdate?: () => void;
}

interface UsageStats {
  summary: {
    totalTokens: number;
    totalCost: number;
    totalCalls: number;
    modelsUsed: number;
  };
  period: string;
}

export function EnhancedStatsPanel({ stats, onStatsUpdate }: EnhancedStatsPanelProps) {
  const [usageStats, setUsageStats] = useState<UsageStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadUsageStats = async () => {
    setLoading(true);
    setError(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.id) {
        throw new Error('用户未登录');
      }

      const response = await fetch(
        `/api/ai-usage-stats?period=day`
      );

      if (!response.ok) {
        throw new Error('获取使用统计失败');
      }

      const data = await response.json();
      setUsageStats(data);
    } catch (error) {
      console.error('Failed to load usage stats:', error);
      setError(error instanceof Error ? error.message : '未知错误');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsageStats();
  }, []);

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('zh-CN').format(num);
  };

  const formatCost = (cost: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    }).format(cost);
  };

  const formatTokens = (tokens: number) => {
    if (tokens >= 1000000) {
      return `${(tokens / 1000000).toFixed(1)}M`;
    } else if (tokens >= 1000) {
      return `${(tokens / 1000).toFixed(1)}K`;
    }
    return formatNumber(tokens);
  };

  const statCards = [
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

  const usageStatCards = usageStats ? [
    {
      label: '今日Token使用',
      value: formatTokens(usageStats.summary.totalTokens),
      subtext: '24小时内',
      icon: Brain,
      color: 'bg-blue-500',
      bgLight: 'bg-blue-50',
      iconColor: 'text-blue-600',
    },
    {
      label: '今日成本',
      value: formatCost(usageStats.summary.totalCost),
      subtext: 'USD',
      icon: DollarSign,
      color: 'bg-green-500',
      bgLight: 'bg-green-50',
      iconColor: 'text-green-600',
    },
    {
      label: '今日调用',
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
  ] : [];

  return (
    <div className="space-y-6">
      {/* 原有的AI配置统计 */}
      <div className="bg-white border-b border-gray-200">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">AI功能配置统计</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={onStatsUpdate}
              className="bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              刷新
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {statCards.map((stat, index) => (
              <div
                key={index}
                className="relative overflow-hidden rounded-lg border border-gray-200 bg-white p-4 hover:shadow-md transition-all duration-200 hover:scale-[1.02]"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                    <p className="mt-2 text-3xl font-bold text-gray-900">{stat.value}</p>
                    <p className="mt-1 text-xs text-gray-500">{stat.subtext}</p>
                  </div>
                  <div className={`${stat.bgLight} rounded-lg p-2`}>
                    <stat.icon className={`h-6 w-6 ${stat.iconColor}`} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 新增的AI使用统计 */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 border-b border-gray-200">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Brain className="h-5 w-5 text-blue-600" />
                AI使用统计 (今日)
              </h3>
              <p className="text-sm text-gray-600 mt-1">
                实时显示您的AI模型使用情况和成本
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadUsageStats}
              disabled={loading}
              className="bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              刷新
            </Button>
          </div>

          {error ? (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600 text-sm">加载失败: {error}</p>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-blue-600 mr-2" />
              <span className="text-gray-600">加载统计数据...</span>
            </div>
          ) : usageStatCards.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {usageStatCards.map((stat, index) => (
                <div
                  key={index}
                  className="relative overflow-hidden rounded-lg border border-gray-200 bg-white p-4 hover:shadow-lg transition-all duration-200 hover:scale-[1.02]"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                      <p className="mt-2 text-2xl font-bold text-gray-900">{stat.value}</p>
                      <p className="mt-1 text-xs text-gray-500">{stat.subtext}</p>
                    </div>
                    <div className={`${stat.bgLight} rounded-lg p-2`}>
                      <stat.icon className={`h-6 w-6 ${stat.iconColor}`} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Brain className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">暂无使用数据</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}