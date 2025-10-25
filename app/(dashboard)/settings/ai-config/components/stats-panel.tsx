'use client';

import type { AIConfigStats } from '@/types/ai-config';
import {
  Activity,
  Zap,
  TrendingUp,
  Target,
  RefreshCw
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EnhancedStatsPanelProps {
  stats: AIConfigStats;
  onStatsUpdate?: () => void;
}

export function EnhancedStatsPanel({ stats, onStatsUpdate }: EnhancedStatsPanelProps) {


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
    </div>
  );
}