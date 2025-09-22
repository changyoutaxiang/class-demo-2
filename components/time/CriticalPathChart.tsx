'use client';

import React, { useState } from 'react';
import { CriticalPathAnalysis, CriticalPathNode } from '@/types/professional';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  Target,
  Clock,
  AlertTriangle,
  TrendingUp,
  BarChart3,
  Network,
  Lightbulb,
  Zap,
  Shield
} from 'lucide-react';

interface CriticalPathChartProps {
  analysis: CriticalPathAnalysis;
  showDetails?: boolean;
}

export function CriticalPathChart({ analysis, showDetails = true }: CriticalPathChartProps) {
  const [selectedNode, setSelectedNode] = useState<CriticalPathNode | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const {
    nodes,
    critical_path,
    project_duration,
    critical_path_duration,
    recommendations
  } = analysis;

  // 统计数据
  const criticalNodes = nodes.filter(node => node.is_critical);
  const totalNodes = nodes.length;
  const criticalRatio = (criticalNodes.length / totalNodes) * 100;

  // 浮动时间统计
  const floatStats = {
    high: nodes.filter(n => n.total_float > 2).length,
    medium: nodes.filter(n => n.total_float > 0 && n.total_float <= 2).length,
    zero: nodes.filter(n => n.total_float === 0).length
  };

  // 获取节点颜色
  const getNodeColor = (node: CriticalPathNode) => {
    if (node.is_critical) return 'bg-red-500 border-red-600 text-white';
    if (node.total_float <= 1) return 'bg-yellow-400 border-yellow-500 text-black';
    return 'bg-green-400 border-green-500 text-black';
  };

  // 获取浮动时间颜色
  const getFloatColor = (float: number) => {
    if (float === 0) return 'text-red-600 bg-red-50';
    if (float <= 1) return 'text-yellow-600 bg-yellow-50';
    if (float <= 2) return 'text-blue-600 bg-blue-50';
    return 'text-green-600 bg-green-50';
  };

  // 格式化时间
  const formatTime = (time: number) => `${time.toFixed(1)}天`;

  // 获取推荐图标
  const getRecommendationIcon = (type: string) => {
    switch (type) {
      case 'resource_optimization':
        return <TrendingUp className="h-4 w-4" />;
      case 'schedule_compression':
        return <Zap className="h-4 w-4" />;
      case 'risk_mitigation':
        return <Shield className="h-4 w-4" />;
      default:
        return <Lightbulb className="h-4 w-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* 概览统计 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">项目工期</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatTime(project_duration)}</div>
            <p className="text-xs text-muted-foreground">
              关键路径: {formatTime(critical_path_duration)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">关键任务</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{criticalNodes.length}</div>
            <p className="text-xs text-muted-foreground">
              占比: {criticalRatio.toFixed(1)}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">浮动任务</CardTitle>
            <Clock className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{floatStats.high + floatStats.medium}</div>
            <p className="text-xs text-muted-foreground">
              可调配资源
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">优化建议</CardTitle>
            <Lightbulb className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{recommendations.length}</div>
            <p className="text-xs text-muted-foreground">
              改进机会
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 关键路径可视化 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center space-x-2">
                <Network className="h-5 w-5" />
                <span>关键路径图</span>
              </CardTitle>
              <CardDescription>红色表示关键任务，黄色表示近关键任务</CardDescription>
            </div>
            <Dialog open={showExplanation} onOpenChange={setShowExplanation}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Lightbulb className="h-4 w-4 mr-2" />
                  什么是关键路径?
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>关键路径方法 (CPM) 说明</DialogTitle>
                  <DialogDescription>
                    了解关键路径分析的基本概念和重要性
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium mb-2">什么是关键路径？</h4>
                    <p className="text-sm text-muted-foreground">
                      关键路径是项目网络图中从开始到结束耗时最长的路径，决定了项目的最短完成时间。
                      关键路径上的任务没有浮动时间，任何延误都会直接影响项目完成日期。
                    </p>
                  </div>
                  <div>
                    <h4 className="font-medium mb-2">关键指标说明：</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• <strong>早开始时间(ES)</strong> - 任务最早可以开始的时间</li>
                      <li>• <strong>早完成时间(EF)</strong> - 任务最早可以完成的时间</li>
                      <li>• <strong>晚开始时间(LS)</strong> - 任务最晚必须开始的时间</li>
                      <li>• <strong>晚完成时间(LF)</strong> - 任务最晚必须完成的时间</li>
                      <li>• <strong>总浮动时间(TF)</strong> - 任务可以延误而不影响项目的时间</li>
                      <li>• <strong>自由浮动时间(FF)</strong> - 任务可以延误而不影响后续任务的时间</li>
                    </ul>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* 关键路径序列 */}
            <div>
              <h4 className="font-medium mb-3">关键路径序列 ({critical_path.length} 个任务)</h4>
              <div className="flex flex-wrap gap-2">
                {critical_path.map((taskId, index) => {
                  const node = nodes.find(n => n.task_id === taskId);
                  return (
                    <div key={taskId} className="flex items-center">
                      <Badge
                        className="bg-red-100 text-red-800 hover:bg-red-200 cursor-pointer"
                        onClick={() => setSelectedNode(node || null)}
                      >
                        {node?.task_name || taskId}
                      </Badge>
                      {index < critical_path.length - 1 && (
                        <span className="mx-2 text-muted-foreground">→</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 任务网络图 */}
            <div>
              <h4 className="font-medium mb-3">任务网络图</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {nodes
                  .sort((a, b) => a.early_start - b.early_start)
                  .map((node) => (
                    <div
                      key={node.task_id}
                      className={`p-3 border-2 rounded-lg cursor-pointer transition-all hover:shadow-md ${getNodeColor(node)}`}
                      onClick={() => setSelectedNode(node)}
                    >
                      <div className="font-medium text-sm mb-1">{node.task_name}</div>
                      <div className="text-xs space-y-1">
                        <div>工期: {formatTime(node.duration)}</div>
                        <div>ES: {formatTime(node.early_start)} | EF: {formatTime(node.early_finish)}</div>
                        <div>LS: {formatTime(node.late_start)} | LF: {formatTime(node.late_finish)}</div>
                        <div className={`inline-block px-2 py-1 rounded text-xs ${getFloatColor(node.total_float)}`}>
                          浮动: {formatTime(node.total_float)}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 浮动时间分析 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <BarChart3 className="h-5 w-5" />
            <span>浮动时间分析</span>
          </CardTitle>
          <CardDescription>任务缓冲时间分布情况</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="text-2xl font-bold text-red-600">{floatStats.zero}</div>
              <div className="text-sm text-muted-foreground">关键任务 (0天浮动)</div>
            </div>
            <div className="text-center p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="text-2xl font-bold text-yellow-600">{floatStats.medium}</div>
              <div className="text-sm text-muted-foreground">近关键任务 (≤2天浮动)</div>
            </div>
            <div className="text-center p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="text-2xl font-bold text-green-600">{floatStats.high}</div>
              <div className="text-sm text-muted-foreground">充裕任务 (&gt;2天浮动)</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 优化建议 */}
      {recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Lightbulb className="h-5 w-5" />
              <span>优化建议</span>
            </CardTitle>
            <CardDescription>基于关键路径分析的改进建议</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recommendations.map((rec, index) => (
                <div key={index} className="flex items-start space-x-3 p-4 border rounded-lg">
                  <div className="mt-1">
                    {getRecommendationIcon(rec.type)}
                  </div>
                  <div className="flex-1">
                    <div className="font-medium mb-1">{rec.description}</div>
                    <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                      <div className="flex items-center space-x-1">
                        <span>影响程度:</span>
                        <Progress value={rec.impact * 20} className="w-16 h-2" />
                        <span>{rec.impact}/5</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <span>实施难度:</span>
                        <Progress value={rec.effort * 20} className="w-16 h-2" />
                        <span>{rec.effort}/5</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 任务详情对话框 */}
      {selectedNode && (
        <Dialog open={!!selectedNode} onOpenChange={() => setSelectedNode(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{selectedNode.task_name}</DialogTitle>
              <DialogDescription>
                {selectedNode.is_critical ? '关键任务' : '非关键任务'} - 详细信息
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-sm font-medium">基本信息</div>
                <div className="text-sm text-muted-foreground space-y-1 mt-2">
                  <div>工期: {formatTime(selectedNode.duration)}</div>
                  <div>早开始: {formatTime(selectedNode.early_start)}</div>
                  <div>早完成: {formatTime(selectedNode.early_finish)}</div>
                  <div>晚开始: {formatTime(selectedNode.late_start)}</div>
                  <div>晚完成: {formatTime(selectedNode.late_finish)}</div>
                </div>
              </div>
              <div>
                <div className="text-sm font-medium">浮动时间</div>
                <div className="text-sm text-muted-foreground space-y-1 mt-2">
                  <div>总浮动: {formatTime(selectedNode.total_float)}</div>
                  <div>自由浮动: {formatTime(selectedNode.free_float)}</div>
                  <div className={`inline-block px-2 py-1 rounded text-xs ${
                    selectedNode.is_critical ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                  }`}>
                    {selectedNode.is_critical ? '关键任务' : '非关键任务'}
                  </div>
                </div>
              </div>
            </div>
            {selectedNode.predecessors.length > 0 && (
              <div>
                <div className="text-sm font-medium">前置任务</div>
                <div className="flex flex-wrap gap-1 mt-1">
                  {selectedNode.predecessors.map(predId => (
                    <Badge key={predId} variant="outline" className="text-xs">
                      {nodes.find(n => n.task_id === predId)?.task_name || predId}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {selectedNode.successors.length > 0 && (
              <div>
                <div className="text-sm font-medium">后续任务</div>
                <div className="flex flex-wrap gap-1 mt-1">
                  {selectedNode.successors.map(succId => (
                    <Badge key={succId} variant="outline" className="text-xs">
                      {nodes.find(n => n.task_id === succId)?.task_name || succId}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}