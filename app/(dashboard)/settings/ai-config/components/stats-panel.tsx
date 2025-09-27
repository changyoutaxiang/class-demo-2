'use client';

import type { AIConfigStats } from '@/types/ai-config';
import { Activity, Zap, TrendingUp, Target } from 'lucide-react';

interface StatsPanelProps {
  stats: AIConfigStats;
}

export function StatsPanel({ stats }: StatsPanelProps) {
  const statCards = [
    {
      label: 'AI功能总数',
      value: stats.total_features,
      subtext: `${stats.enabled_features} 个已启用`,
      icon: Target,
      color: 'bg-blue-500',
    },
    {
      label: '可用模型',
      value: stats.active_models,
      subtext: `共 ${stats.total_models} 个模型`,
      icon: Zap,
      color: 'bg-green-500',
    },
    {
      label: '总调用次数',
      value: stats.total_usage_count,
      subtext: stats.most_used_feature
        ? `最常用: ${stats.most_used_feature.feature_name}`
        : '暂无使用记录',
      icon: TrendingUp,
      color: 'bg-purple-500',
    },
    {
      label: '平均温度',
      value: stats.average_temperature.toFixed(2),
      subtext: '所有功能的平均值',
      icon: Activity,
      color: 'bg-orange-500',
    },
  ];

  return (
    <div className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {statCards.map((stat, index) => (
          <div
            key={index}
            className="relative overflow-hidden rounded-lg border border-gray-200 bg-white p-4 hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                <p className="mt-2 text-3xl font-bold text-gray-900">{stat.value}</p>
                <p className="mt-1 text-xs text-gray-500">{stat.subtext}</p>
              </div>
              <div className={`${stat.color} rounded-lg p-2`}>
                <stat.icon className="h-6 w-6 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}