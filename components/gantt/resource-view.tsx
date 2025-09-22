'use client';

import React, { useMemo } from 'react';
import { Task, Subtask } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Users, Clock, AlertCircle, TrendingUp } from 'lucide-react';

interface ResourceViewProps {
  tasks: Task[];
  subtasks: Subtask[];
}

interface ResourceLoad {
  owner: string;
  tasks: Task[];
  subtasks: Subtask[];
  totalHours: number;
  completedHours: number;
  inProgressHours: number;
  plannedHours: number;
  loadPercentage: number;
  overloaded: boolean;
}

const STANDARD_WORK_HOURS = 40; // 每周标准工作小时

export function ResourceView({ tasks, subtasks }: ResourceViewProps) {
  // 按负责人分组计算资源负载
  const resourceLoads = useMemo(() => {
    const loadMap = new Map<string, ResourceLoad>();

    // 处理任务
    tasks.forEach(task => {
      if (!task.owner) return;

      let load = loadMap.get(task.owner);
      if (!load) {
        load = {
          owner: task.owner,
          tasks: [],
          subtasks: [],
          totalHours: 0,
          completedHours: 0,
          inProgressHours: 0,
          plannedHours: 0,
          loadPercentage: 0,
          overloaded: false
        };
        loadMap.set(task.owner, load);
      }

      load.tasks.push(task);
      const hours = task.estimated_hours || 0;
      load.totalHours += hours;

      switch (task.status) {
        case 'done':
          load.completedHours += hours;
          break;
        case 'in_progress':
          load.inProgressHours += hours;
          break;
        default:
          load.plannedHours += hours;
      }
    });

    // 处理子任务
    subtasks.forEach(subtask => {
      if (!subtask.owner) return;

      let load = loadMap.get(subtask.owner);
      if (!load) {
        load = {
          owner: subtask.owner,
          tasks: [],
          subtasks: [],
          totalHours: 0,
          completedHours: 0,
          inProgressHours: 0,
          plannedHours: 0,
          loadPercentage: 0,
          overloaded: false
        };
        loadMap.set(subtask.owner, load);
      }

      load.subtasks.push(subtask);
      const hours = subtask.estimated_hours || 0;
      load.totalHours += hours;

      switch (subtask.status) {
        case 'done':
          load.completedHours += hours;
          break;
        case 'in_progress':
          load.inProgressHours += hours;
          break;
        default:
          load.plannedHours += hours;
      }
    });

    // 计算负载百分比
    loadMap.forEach(load => {
      load.loadPercentage = (load.totalHours / STANDARD_WORK_HOURS) * 100;
      load.overloaded = load.loadPercentage > 100;
    });

    return Array.from(loadMap.values()).sort((a, b) =>
      b.loadPercentage - a.loadPercentage
    );
  }, [tasks, subtasks]);

  // 计算整体资源统计
  const overallStats = useMemo(() => {
    const totalResources = resourceLoads.length;
    const overloadedResources = resourceLoads.filter(r => r.overloaded).length;
    const totalHours = resourceLoads.reduce((sum, r) => sum + r.totalHours, 0);
    const completedHours = resourceLoads.reduce((sum, r) => sum + r.completedHours, 0);
    const averageLoad = totalResources > 0 ? totalHours / totalResources : 0;

    return {
      totalResources,
      overloadedResources,
      totalHours,
      completedHours,
      averageLoad,
      completionRate: totalHours > 0 ? (completedHours / totalHours) * 100 : 0
    };
  }, [resourceLoads]);

  return (
    <div className="space-y-6">
      {/* 整体统计 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总资源数</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallStats.totalResources}</div>
            <p className="text-xs text-muted-foreground">
              参与项目的人员
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">超负荷资源</CardTitle>
            <AlertCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {overallStats.overloadedResources}
            </div>
            <p className="text-xs text-muted-foreground">
              需要调整任务分配
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">平均负载</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {overallStats.averageLoad.toFixed(1)}h
            </div>
            <p className="text-xs text-muted-foreground">
              每人平均工作小时
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">完成率</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {overallStats.completionRate.toFixed(1)}%
            </div>
            <Progress
              value={overallStats.completionRate}
              className="mt-2"
            />
          </CardContent>
        </Card>
      </div>

      {/* 资源列表 */}
      <Card>
        <CardHeader>
          <CardTitle>资源分配详情</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {resourceLoads.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                暂无资源分配数据
              </p>
            ) : (
              resourceLoads.map(resource => (
                <div
                  key={resource.owner}
                  className="flex items-center space-x-4 p-4 rounded-lg border"
                >
                  <Avatar>
                    <AvatarImage src={`/avatars/${resource.owner}.png`} />
                    <AvatarFallback>
                      {resource.owner.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium">{resource.owner}</span>
                        {resource.overloaded && (
                          <Badge variant="destructive" className="text-xs">
                            超负荷
                          </Badge>
                        )}
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {resource.totalHours}h / {STANDARD_WORK_HOURS}h
                      </span>
                    </div>

                    <Progress
                      value={Math.min(resource.loadPercentage, 100)}
                      className={resource.overloaded ? 'bg-red-100' : ''}
                    />

                    <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                      <span>
                        任务: {resource.tasks.length} |
                        子任务: {resource.subtasks.length}
                      </span>
                      <div className="flex space-x-3">
                        <span className="text-green-600">
                          已完成: {resource.completedHours}h
                        </span>
                        <span className="text-blue-600">
                          进行中: {resource.inProgressHours}h
                        </span>
                        <span className="text-gray-600">
                          待开始: {resource.plannedHours}h
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-2xl font-bold">
                      {resource.loadPercentage.toFixed(0)}%
                    </div>
                    <p className="text-xs text-muted-foreground">负载率</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* 资源冲突提示 */}
      {overallStats.overloadedResources > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader>
            <CardTitle className="text-orange-800 flex items-center">
              <AlertCircle className="mr-2 h-5 w-5" />
              资源冲突警告
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-orange-700">
            <p className="mb-2">
              发现 {overallStats.overloadedResources} 个资源超负荷运转，建议采取以下措施：
            </p>
            <ul className="list-disc list-inside space-y-1">
              <li>重新分配部分任务给负载较低的成员</li>
              <li>延长项目工期或调整任务优先级</li>
              <li>考虑增加项目资源或寻求外部支持</li>
              <li>检查任务工时估算是否合理</li>
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}