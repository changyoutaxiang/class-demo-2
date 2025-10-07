'use client';

import React from 'react';
import { ResourceUtilization } from '@/types/professional';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import {
  Users,
  AlertTriangle,
  TrendingUp,
  Clock,
  Activity
} from 'lucide-react';

interface ResourceUtilizationChartProps {
  utilizations: ResourceUtilization[];
}

export function ResourceUtilizationChart({ utilizations }: ResourceUtilizationChartProps) {
  // 获取利用率状态
  const getUtilizationStatus = (rate: number) => {
    if (rate >= 100) return { status: 'overallocated', color: 'bg-red-500', textColor: 'text-red-700' };
    if (rate >= 90) return { status: 'high', color: 'bg-orange-500', textColor: 'text-orange-700' };
    if (rate >= 70) return { status: 'optimal', color: 'bg-green-500', textColor: 'text-green-700' };
    if (rate >= 50) return { status: 'moderate', color: 'bg-blue-500', textColor: 'text-blue-700' };
    return { status: 'low', color: 'bg-gray-500', textColor: 'text-gray-700' };
  };

  // 获取利用率统计
  const getUtilizationStats = () => {
    const total = utilizations.length;
    const overallocated = utilizations.filter(u => u.utilizationRate >= 100).length;
    const optimal = utilizations.filter(u => u.utilizationRate >= 70 && u.utilizationRate < 90).length;
    const underutilized = utilizations.filter(u => u.utilizationRate < 50).length;
    const averageUtilization = total > 0
      ? utilizations.reduce((sum, u) => sum + u.utilizationRate, 0) / total
      : 0;

    return { total, overallocated, optimal, underutilized, averageUtilization };
  };

  const stats = getUtilizationStats();

  // 获取资源类型图标
  const getResourceTypeIcon = (type: string) => {
    switch (type) {
      case 'human':
        return <Users className="h-4 w-4" />;
      case 'equipment':
        return <Activity className="h-4 w-4" />;
      default:
        return <Clock className="h-4 w-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* 统计概览 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总资源数</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">平均利用率</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.averageUtilization.toFixed(1)}%</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">理想利用率</CardTitle>
            <Activity className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.optimal}</div>
            <p className="text-xs text-muted-foreground">70-90%范围</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">超分配资源</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.overallocated}</div>
            <p className="text-xs text-muted-foreground">≥100%利用率</p>
          </CardContent>
        </Card>
      </div>

      {/* 资源利用率详情 */}
      <Card>
        <CardHeader>
          <CardTitle>资源利用率分析</CardTitle>
          <CardDescription>各资源的当前利用率和分配情况</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {utilizations.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                暂无资源利用率数据
              </div>
            ) : (
              utilizations
                .sort((a, b) => b.utilizationRate - a.utilizationRate)
                .map((utilization: any) => {
                  const status = getUtilizationStatus(utilization.utilizationRate);

                  return (
                    <div key={utilization.resource.id} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          {getResourceTypeIcon(utilization.resource.type)}
                          <div>
                            <div className="font-medium">{utilization.resource.name}</div>
                            <div className="text-sm text-muted-foreground">
                              {utilization.resource.department} • {utilization.resource.type === 'human' ? '人力资源' :
                               utilization.resource.type === 'equipment' ? '设备资源' :
                               utilization.resource.type === 'material' ? '物料资源' : '财务资源'}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Badge className={status.textColor}>
                            {utilization.utilizationRate.toFixed(1)}%
                          </Badge>
                          {utilization.isOverallocated && (
                            <AlertTriangle className="h-4 w-4 text-red-600" />
                          )}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span>利用率</span>
                          <span>{utilization.totalAllocatedHours}h / {utilization.resource.availability_hours * 22}h</span>
                        </div>
                        <Progress
                          value={Math.min(utilization.utilizationRate, 100)}
                          className="h-2"
                        />
                      </div>

                      {utilization.projects.length > 0 && (
                        <div className="ml-6">
                          <div className="text-sm font-medium mb-1">项目分配:</div>
                          <div className="space-y-1">
                            {utilization.projects.map((project: any, index: number) => (
                              <div key={index} className="flex justify-between text-sm text-muted-foreground">
                                <span>项目 {project.project_id}</span>
                                <span>{project.allocated_hours}h</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>
        </CardContent>
      </Card>

      {/* 利用率分布 */}
      <Card>
        <CardHeader>
          <CardTitle>利用率分布统计</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-600">{stats.underutilized}</div>
              <div className="text-sm text-muted-foreground">低利用率</div>
              <div className="text-xs text-muted-foreground">&lt;50%</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {utilizations.filter(u => u.utilizationRate >= 50 && u.utilizationRate < 70).length}
              </div>
              <div className="text-sm text-muted-foreground">中等利用率</div>
              <div className="text-xs text-muted-foreground">50-70%</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{stats.optimal}</div>
              <div className="text-sm text-muted-foreground">理想利用率</div>
              <div className="text-xs text-muted-foreground">70-90%</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-red-600">{stats.overallocated}</div>
              <div className="text-sm text-muted-foreground">超分配</div>
              <div className="text-xs text-muted-foreground">≥100%</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}