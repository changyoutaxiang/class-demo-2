'use client';

import { useState, useEffect, useRef } from 'react';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabase/client';
import {
  Brain,
  TrendingUp,
  DollarSign,
  Calendar,
  BarChart3,
  Activity,
  Zap,
  Loader2,
  RefreshCw
} from 'lucide-react';

interface ModelStats {
  model: string;
  tokens: number;
  cost: number;
  calls: number;
}

interface FeatureStats {
  feature_key: string;
  feature_name: string;
  usage_count: number;
  category: string;
}

interface UsageStats {
  period: string;
  dateRange: {
    start: string;
    end: string;
  };
  summary: {
    totalTokens: number;
    totalCost: number;
    totalCalls: number;
    modelsUsed: number;
  };
  modelStats: ModelStats[];
  featureStats: FeatureStats[];
  currency: string;
  hasData?: boolean; // 新增：标记是否有真实数据
}

type TimePeriod = 'day' | 'week' | 'month' | 'ytd';

const TIME_PERIODS = [
  { value: 'day', label: '今日', icon: Calendar },
  { value: 'week', label: '本周', icon: Calendar },
  { value: 'month', label: '本月', icon: Calendar },
  { value: 'ytd', label: '今年', icon: BarChart3 },
] as const;

export default function AIUsageStats() {
  const [stats, setStats] = useState<UsageStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<TimePeriod>('day');

  // 缓存API响应，避免重复请求
  const statsCache = useRef<Map<string, { data: UsageStats; timestamp: number }>>(new Map());
  const CACHE_DURATION_WITH_DATA = 5 * 60 * 1000; // 有数据时缓存5分钟
  const CACHE_DURATION_NO_DATA = 30 * 1000; // 无数据时仅缓存30秒

  const loadStats = async (period: TimePeriod, forceRefresh = false) => {
    setLoading(true);
    setError(null);

    try {
      // 检查缓存
      const now = Date.now();
      const cacheKey = period;
      const cached = statsCache.current.get(cacheKey);

      if (!forceRefresh && cached) {
        // 根据是否有数据使用不同的缓存时间
        const cacheDuration = cached.data.hasData
          ? CACHE_DURATION_WITH_DATA
          : CACHE_DURATION_NO_DATA;

        if ((now - cached.timestamp) < cacheDuration) {
          setStats(cached.data);
          setLoading(false);
          return;
        }
      }

      // 获取用户信息 - 使用Supabase客户端
      const { data: { user } } = await supabase.auth.getUser();

      if (!user?.id) {
        throw new Error('用户未登录');
      }

      const response = await fetch(
        `/api/ai-usage-stats?period=${period}`
      );

      if (!response.ok) {
        throw new Error('获取统计数据失败');
      }

      const data = await response.json();

      // 更新缓存
      statsCache.current.set(cacheKey, {
        data,
        timestamp: now
      });

      setStats(data);
    } catch (error) {
      console.error('Failed to load AI usage stats:', error);
      setError(error instanceof Error ? error.message : '未知错误');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats(selectedPeriod);
  }, [selectedPeriod]);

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

  const getModelShortName = (model: string) => {
    if (model.includes('gemini')) return 'Gemini';
    if (model.includes('gpt-5')) return 'GPT-5';
    if (model.includes('claude')) return 'Claude';
    if (model.includes('deepseek')) return 'DeepSeek';
    return model.split('/')[1] || model;
  };

  if (error) {
    return (
      <Card className="bg-gray-800 border-gray-700">
        <CardContent className="flex items-center justify-center h-64">
          <div className="text-center">
            <p className="text-red-400 mb-4">加载统计数据失败</p>
            <p className="text-gray-400 text-sm mb-4">{error}</p>
            <Button
              onClick={() => loadStats(selectedPeriod)}
              variant="outline"
              size="sm"
              className="bg-gray-700 text-white hover:bg-gray-600"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              重试
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* 时间选择器 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <Brain className="h-6 w-6 text-blue-400" />
            AI 使用统计
          </h2>
          <p className="text-gray-400 mt-1">
            查看您的AI模型使用情况和成本分析
          </p>
        </div>

        <div className="flex items-center gap-2">
          {TIME_PERIODS.map((period) => (
            <Button
              key={period.value}
              variant={selectedPeriod === period.value ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedPeriod(period.value)}
              className={
                selectedPeriod === period.value
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "bg-gray-700 text-gray-300 hover:bg-gray-600"
              }
            >
              <period.icon className="h-4 w-4 mr-1" />
              {period.label}
            </Button>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadStats(selectedPeriod, true)}
            disabled={loading}
            className="bg-gray-700 text-gray-300 hover:bg-gray-600"
            title="强制刷新数据"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {loading ? (
        <Card className="bg-gray-800 border-gray-700">
          <CardContent className="flex items-center justify-center h-64">
            <div className="text-center">
              <Loader2 className="h-8 w-8 animate-spin text-blue-400 mx-auto mb-4" />
              <p className="text-gray-400">正在加载统计数据...</p>
            </div>
          </CardContent>
        </Card>
      ) : stats && !stats.hasData ? (
        // 空状态显示
        <Card className="bg-gray-800 border-gray-700">
          <CardContent className="flex items-center justify-center h-64">
            <div className="text-center">
              <Brain className="h-16 w-16 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400 text-lg mb-2">当前时间范围内没有AI使用数据</p>
              <p className="text-gray-500 text-sm mb-4">
                尝试使用AI功能后刷新查看统计信息
              </p>
              <Button
                onClick={() => loadStats(selectedPeriod, true)}
                variant="outline"
                size="sm"
                className="bg-gray-700 text-white hover:bg-gray-600"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                刷新数据
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : stats ? (
        <>
          {/* 总览统计卡片 */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-gray-800 border-gray-700">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">总Token数</p>
                    <p className="text-2xl font-bold text-white mt-1">
                      {formatTokens(stats.summary.totalTokens)}
                    </p>
                  </div>
                  <div className="h-12 w-12 bg-blue-500/20 rounded-lg flex items-center justify-center">
                    <Activity className="h-6 w-6 text-blue-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gray-800 border-gray-700">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">总成本</p>
                    <p className="text-2xl font-bold text-white mt-1">
                      {formatCost(stats.summary.totalCost)}
                    </p>
                  </div>
                  <div className="h-12 w-12 bg-green-500/20 rounded-lg flex items-center justify-center">
                    <DollarSign className="h-6 w-6 text-green-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gray-800 border-gray-700">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">总调用次数</p>
                    <p className="text-2xl font-bold text-white mt-1">
                      {formatNumber(stats.summary.totalCalls)}
                    </p>
                  </div>
                  <div className="h-12 w-12 bg-purple-500/20 rounded-lg flex items-center justify-center">
                    <Zap className="h-6 w-6 text-purple-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gray-800 border-gray-700">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">使用模型数</p>
                    <p className="text-2xl font-bold text-white mt-1">
                      {stats.summary.modelsUsed}
                    </p>
                  </div>
                  <div className="h-12 w-12 bg-orange-500/20 rounded-lg flex items-center justify-center">
                    <Brain className="h-6 w-6 text-orange-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 模型使用详情 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="bg-gray-800 border-gray-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  模型使用分布
                </CardTitle>
                <CardDescription className="text-gray-400">
                  各模型的使用情况和成本
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {stats.modelStats.length > 0 ? (
                    stats.modelStats.map((model, index) => (
                      <div key={model.model} className="flex items-center justify-between p-3 bg-gray-700/50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-blue-500/20 rounded-full flex items-center justify-center">
                            <Brain className="h-4 w-4 text-blue-400" />
                          </div>
                          <div>
                            <p className="text-white font-medium">
                              {getModelShortName(model.model)}
                            </p>
                            <p className="text-gray-400 text-xs">
                              {formatNumber(model.calls)} 次调用
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-white font-medium">
                            {formatTokens(model.tokens)}
                          </p>
                          <p className="text-gray-400 text-xs">
                            {formatCost(model.cost)}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-400 text-center py-8">
                      暂无使用数据
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gray-800 border-gray-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  功能使用排行
                </CardTitle>
                <CardDescription className="text-gray-400">
                  最常用的AI功能
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {stats.featureStats.length > 0 ? (
                    stats.featureStats.slice(0, 8).map((feature, index) => (
                      <div key={feature.feature_key} className="flex items-center justify-between p-3 bg-gray-700/50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-purple-500/20 rounded-full flex items-center justify-center">
                            <span className="text-purple-400 text-sm font-bold">
                              {index + 1}
                            </span>
                          </div>
                          <div>
                            <p className="text-white font-medium text-sm">
                              {feature.feature_name}
                            </p>
                            <Badge variant="outline" className="text-xs mt-1 bg-gray-600 text-gray-300 border-gray-500">
                              {feature.category}
                            </Badge>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-white font-medium">
                            {formatNumber(feature.usage_count)}
                          </p>
                          <p className="text-gray-400 text-xs">次使用</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-400 text-center py-8">
                      暂无使用数据
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}