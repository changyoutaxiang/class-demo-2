'use client';

import React, { useState, useMemo } from 'react';
import { Task, Subtask } from '@/types';
import {
  BaselineSnapshot,
  BaselineComparison,
  createBaseline,
  compareWithBaseline,
  generateBaselineReport,
  saveBaselineToStorage,
  getBaselinesFromStorage,
  deleteBaselineFromStorage
} from '@/lib/gantt/baseline';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Save,
  TrendingUp,
  TrendingDown,
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle,
  Trash2
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface BaselineViewProps {
  projectId: string;
  tasks: Task[];
  subtasks: Subtask[];
}

export function BaselineView({ projectId, tasks, subtasks }: BaselineViewProps) {
  const [selectedBaseline, setSelectedBaseline] = useState<BaselineSnapshot | null>(null);
  const [baselines, setBaselines] = useState<BaselineSnapshot[]>(() =>
    getBaselinesFromStorage(projectId)
  );
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newBaselineName, setNewBaselineName] = useState('');
  const [newBaselineDesc, setNewBaselineDesc] = useState('');
  const { toast } = useToast();

  // 计算基线对比
  const comparison = useMemo(() => {
    if (!selectedBaseline) return null;
    const comparisons = compareWithBaseline(selectedBaseline, tasks, subtasks);
    return generateBaselineReport(selectedBaseline, comparisons);
  }, [selectedBaseline, tasks, subtasks]);

  // 创建新基线
  const handleCreateBaseline = () => {
    if (!newBaselineName.trim()) {
      toast({
        title: "错误",
        description: "请输入基线名称",
        variant: "destructive",
      });
      return;
    }

    const baseline = createBaseline(
      projectId,
      newBaselineName,
      tasks,
      subtasks,
      newBaselineDesc
    );

    saveBaselineToStorage(baseline);
    setBaselines(getBaselinesFromStorage(projectId));
    setIsCreateDialogOpen(false);
    setNewBaselineName('');
    setNewBaselineDesc('');

    toast({
      title: "成功",
      description: "基线已创建",
    });
  };

  // 删除基线
  const handleDeleteBaseline = (baselineId: string) => {
    deleteBaselineFromStorage(projectId, baselineId);
    setBaselines(getBaselinesFromStorage(projectId));
    if (selectedBaseline?.id === baselineId) {
      setSelectedBaseline(null);
    }

    toast({
      title: "成功",
      description: "基线已删除",
    });
  };

  // 获取状态标识
  const getStatusBadge = (status: string) => {
    const config = {
      ahead: { label: '超前', variant: 'default' as const, icon: TrendingUp, color: 'text-green-600' },
      on_track: { label: '按计划', variant: 'secondary' as const, icon: CheckCircle, color: 'text-blue-600' },
      behind: { label: '延后', variant: 'destructive' as const, icon: TrendingDown, color: 'text-red-600' },
      at_risk: { label: '风险', variant: 'destructive' as const, icon: AlertTriangle, color: 'text-orange-600' }
    };

    const { label, variant, icon: Icon, color } = config[status as keyof typeof config] || config.on_track;

    return (
      <Badge variant={variant} className="flex items-center gap-1">
        <Icon className={`h-3 w-3 ${color}`} />
        {label}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      {/* 基线管理工具栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Select
            value={selectedBaseline?.id || ''}
            onValueChange={(value) => {
              const baseline = baselines.find(b => b.id === value);
              setSelectedBaseline(baseline || null);
            }}
          >
            <SelectTrigger className="w-64">
              <SelectValue placeholder="选择基线进行对比" />
            </SelectTrigger>
            <SelectContent>
              {baselines.map(baseline => (
                <SelectItem key={baseline.id} value={baseline.id}>
                  {baseline.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {selectedBaseline && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDeleteBaseline(selectedBaseline.id)}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              删除基线
            </Button>
          )}
        </div>

        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Save className="h-4 w-4 mr-2" />
              创建基线
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>创建项目基线</DialogTitle>
              <DialogDescription>
                保存当前项目状态作为基线，用于后续进度对比
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">基线名称</label>
                <Input
                  value={newBaselineName}
                  onChange={(e) => setNewBaselineName(e.target.value)}
                  placeholder="例如：项目启动基线"
                />
              </div>
              <div>
                <label className="text-sm font-medium">描述（可选）</label>
                <Textarea
                  value={newBaselineDesc}
                  onChange={(e) => setNewBaselineDesc(e.target.value)}
                  placeholder="描述这个基线的用途和创建背景"
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button
                  variant="outline"
                  onClick={() => setIsCreateDialogOpen(false)}
                >
                  取消
                </Button>
                <Button onClick={handleCreateBaseline}>
                  创建
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* 基线对比概览 */}
      {comparison && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">总任务数</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{comparison.summary.totalTasks}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">按计划进行</CardTitle>
                <CheckCircle className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {comparison.summary.onTrack + comparison.summary.ahead}
                </div>
                <Progress
                  value={((comparison.summary.onTrack + comparison.summary.ahead) / comparison.summary.totalTasks) * 100}
                  className="mt-2"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">存在风险</CardTitle>
                <AlertTriangle className="h-4 w-4 text-orange-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-600">
                  {comparison.summary.atRisk}
                </div>
                <Progress
                  value={(comparison.summary.atRisk / comparison.summary.totalTasks) * 100}
                  className="mt-2 bg-orange-100"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">已延后</CardTitle>
                <TrendingDown className="h-4 w-4 text-red-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">
                  {comparison.summary.behind}
                </div>
                <Progress
                  value={(comparison.summary.behind / comparison.summary.totalTasks) * 100}
                  className="mt-2 bg-red-100"
                />
              </CardContent>
            </Card>
          </div>

          {/* 建议 */}
          {comparison.recommendations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <AlertTriangle className="mr-2 h-5 w-5 text-orange-600" />
                  建议措施
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {comparison.recommendations.map((rec, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-orange-600 mr-2">•</span>
                      {rec}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* 详细对比表 */}
          <Card>
            <CardHeader>
              <CardTitle>基线对比详情</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>任务名称</TableHead>
                    <TableHead>类型</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>开始偏差</TableHead>
                    <TableHead>结束偏差</TableHead>
                    <TableHead>工时偏差</TableHead>
                    <TableHead>进度偏差</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {comparison.details.map((item) => (
                    <TableRow key={item.taskId}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {item.type === 'task' ? '任务' : '子任务'}
                        </Badge>
                      </TableCell>
                      <TableCell>{getStatusBadge(item.status)}</TableCell>
                      <TableCell>
                        <span className={
                          item.variance.startDays > 0 ? 'text-red-600' :
                          item.variance.startDays < 0 ? 'text-green-600' : ''
                        }>
                          {item.variance.startDays > 0 ? '+' : ''}{item.variance.startDays}天
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={
                          item.variance.endDays > 0 ? 'text-red-600' :
                          item.variance.endDays < 0 ? 'text-green-600' : ''
                        }>
                          {item.variance.endDays > 0 ? '+' : ''}{item.variance.endDays}天
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={
                          item.variance.hoursDiff > 0 ? 'text-red-600' :
                          item.variance.hoursDiff < 0 ? 'text-green-600' : ''
                        }>
                          {item.variance.hoursDiff > 0 ? '+' : ''}{item.variance.hoursDiff}h
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={
                          item.variance.progressDiff < 0 ? 'text-red-600' :
                          item.variance.progressDiff > 0 ? 'text-green-600' : ''
                        }>
                          {item.variance.progressDiff > 0 ? '+' : ''}{item.variance.progressDiff}%
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {/* 无基线状态 */}
      {baselines.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <Calendar className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">还没有项目基线</h3>
            <p className="text-muted-foreground mb-4">
              创建基线快照，用于跟踪项目进度与计划的偏差
            </p>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <Save className="h-4 w-4 mr-2" />
              创建第一个基线
            </Button>
          </CardContent>
        </Card>
      )}

      {/* 未选择基线状态 */}
      {baselines.length > 0 && !selectedBaseline && (
        <Card>
          <CardContent className="text-center py-12">
            <TrendingUp className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">选择基线进行对比</h3>
            <p className="text-muted-foreground">
              请从上方下拉菜单中选择一个基线，查看项目进度偏差分析
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}