'use client';

import React, { useEffect, useState } from 'react';
import { useTimeEstimateStore } from '@/store/timeEstimateStore';
import { useTaskStore } from '@/store/task-store';
import { useProjectStore } from '@/store/project-store';
import { useAlertStore } from '@/store/alertStore';
import { PERTAnalysisChart } from '@/components/time/PERTAnalysisChart';
import { CriticalPathChart } from '@/components/time/CriticalPathChart';
import { ScheduleAlertsPanel } from '@/components/time/ScheduleAlertsPanel';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Plus,
  Clock,
  Calculator,
  TrendingUp,
  AlertTriangle,
  Target,
  Edit,
  Trash2,
  RefreshCw
} from 'lucide-react';

export default function TimeManagementPage() {
  const {
    estimates,
    isLoading,
    error,
    fetchEstimates,
    createEstimate,
    updateEstimate,
    deleteEstimate,
    getPERTAnalysis,
    getCombinedAnalysis
  } = useTimeEstimateStore();

  const { tasks, fetchTasks } = useTaskStore();
  const { projects, fetchProjects } = useProjectStore();
  const {
    alerts,
    fetchAlerts,
    resolveAlert,
    deleteAlert,
    performAutoCheck
  } = useAlertStore();

  const [selectedTask, setSelectedTask] = useState<string>('all');
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [isEstimateDialogOpen, setIsEstimateDialogOpen] = useState(false);
  const [editingEstimate, setEditingEstimate] = useState<any>(null);
  const [criticalPathAnalysis, setCriticalPathAnalysis] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // 表单状态
  const [estimateForm, setEstimateForm] = useState({
    task_id: '',
    optimistic: '',
    most_likely: '',
    pessimistic: '',
    unit: 'hours',
    confidence_level: '68'
  });

  useEffect(() => {
    fetchEstimates();
    fetchTasks();
    fetchProjects();
    fetchAlerts();
  }, []);

  // 执行关键路径分析
  const handleCriticalPathAnalysis = async (projectId: string) => {
    if (projectId === 'all') {
      alert('请选择一个具体项目进行关键路径分析');
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await fetch(`/api/critical-path?project_id=${projectId}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '分析失败');
      }

      const analysis = await response.json();
      setCriticalPathAnalysis(analysis);
    } catch (error) {
      console.error('关键路径分析失败:', error);
      alert(`分析失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 执行自动预警检查
  const handleAutoCheck = async (projectId: string) => {
    if (projectId === 'all') {
      alert('请选择一个具体项目进行预警检查');
      return;
    }

    try {
      const result = await performAutoCheck(projectId);
      alert(`预警检查完成，生成了 ${result.alerts_generated} 个新预警`);
    } catch (error) {
      console.error('自动检查失败:', error);
      alert(`检查失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  };

  // 解决预警
  const handleResolveAlert = async (alertId: string) => {
    try {
      await resolveAlert(alertId);
    } catch (error) {
      console.error('解决预警失败:', error);
    }
  };

  // 删除预警
  const handleDeleteAlert = async (alertId: string) => {
    try {
      await deleteAlert(alertId);
    } catch (error) {
      console.error('删除预警失败:', error);
    }
  };

  // 筛选估算数据
  const filteredEstimates = selectedTask === 'all'
    ? estimates
    : estimates.filter(e => e.task_id === selectedTask);

  // 获取任务名称
  const getTaskName = (taskId: string) => {
    const task = tasks.find(t => t.id === taskId);
    return task ? task.title : `任务 ${taskId}`;
  };

  // 处理表单提交
  const handleEstimateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const estimateData = {
        ...estimateForm,
        optimistic: parseFloat(estimateForm.optimistic),
        most_likely: parseFloat(estimateForm.most_likely),
        pessimistic: parseFloat(estimateForm.pessimistic),
        confidence_level: parseInt(estimateForm.confidence_level)
      };

      if (editingEstimate) {
        await updateEstimate(editingEstimate.id, estimateData);
      } else {
        await createEstimate(estimateData);
      }

      setIsEstimateDialogOpen(false);
      setEditingEstimate(null);
      setEstimateForm({
        task_id: '',
        optimistic: '',
        most_likely: '',
        pessimistic: '',
        unit: 'hours',
        confidence_level: '68'
      });
    } catch (error) {
      console.error('提交估算失败:', error);
    }
  };

  // 编辑估算
  const handleEditEstimate = (estimate: any) => {
    setEditingEstimate(estimate);
    setEstimateForm({
      task_id: estimate.task_id,
      optimistic: estimate.optimistic.toString(),
      most_likely: estimate.most_likely.toString(),
      pessimistic: estimate.pessimistic.toString(),
      unit: estimate.unit,
      confidence_level: estimate.confidence_level.toString()
    });
    setIsEstimateDialogOpen(true);
  };

  // 删除估算
  const handleDeleteEstimate = async (estimateId: string) => {
    if (window.confirm('确定要删除这个时间估算吗？')) {
      try {
        await deleteEstimate(estimateId);
      } catch (error) {
        console.error('删除估算失败:', error);
      }
    }
  };

  // 获取选中任务的PERT分析
  const selectedTaskAnalysis = selectedTask !== 'all' ? getPERTAnalysis(selectedTask) : null;

  // 获取组合分析（所有任务）
  const combinedAnalysis = getCombinedAnalysis(estimates.map(e => e.task_id));

  // 格式化持续时间
  const formatDuration = (value: number, unit: string) => {
    return `${value.toFixed(1)} ${unit === 'hours' ? '小时' : unit === 'days' ? '天' : '周'}`;
  };

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">时间管理</h1>
          <p className="text-gray-600 mt-2">三点估算和PERT分析工具</p>
        </div>
        <Dialog open={isEstimateDialogOpen} onOpenChange={setIsEstimateDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              新建估算
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingEstimate ? '编辑时间估算' : '新建时间估算'}</DialogTitle>
              <DialogDescription>
                使用三点估算方法评估任务所需时间
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleEstimateSubmit} className="space-y-4">
              <div>
                <Label htmlFor="task_id">选择任务</Label>
                <Select
                  value={estimateForm.task_id}
                  onValueChange={(value) => setEstimateForm({...estimateForm, task_id: value})}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择任务" />
                  </SelectTrigger>
                  <SelectContent>
                    {tasks.map((task) => (
                      <SelectItem key={task.id} value={task.id}>
                        {task.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="optimistic">乐观估算 (O)</Label>
                  <Input
                    id="optimistic"
                    type="number"
                    step="0.1"
                    value={estimateForm.optimistic}
                    onChange={(e) => setEstimateForm({...estimateForm, optimistic: e.target.value})}
                    placeholder="最短时间"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="most_likely">最可能估算 (M)</Label>
                  <Input
                    id="most_likely"
                    type="number"
                    step="0.1"
                    value={estimateForm.most_likely}
                    onChange={(e) => setEstimateForm({...estimateForm, most_likely: e.target.value})}
                    placeholder="最可能时间"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="pessimistic">悲观估算 (P)</Label>
                  <Input
                    id="pessimistic"
                    type="number"
                    step="0.1"
                    value={estimateForm.pessimistic}
                    onChange={(e) => setEstimateForm({...estimateForm, pessimistic: e.target.value})}
                    placeholder="最长时间"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="unit">时间单位</Label>
                  <Select
                    value={estimateForm.unit}
                    onValueChange={(value) => setEstimateForm({...estimateForm, unit: value})}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hours">小时</SelectItem>
                      <SelectItem value="days">天</SelectItem>
                      <SelectItem value="weeks">周</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="confidence_level">置信水平</Label>
                  <Select
                    value={estimateForm.confidence_level}
                    onValueChange={(value) => setEstimateForm({...estimateForm, confidence_level: value})}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="68">68% (1σ)</SelectItem>
                      <SelectItem value="95">95% (2σ)</SelectItem>
                      <SelectItem value="99">99.7% (3σ)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setIsEstimateDialogOpen(false)}>
                  取消
                </Button>
                <Button type="submit">
                  {editingEstimate ? '更新' : '创建'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* 筛选器 */}
      <div className="flex space-x-4 mb-6">
        <Select value={selectedTask} onValueChange={setSelectedTask}>
          <SelectTrigger className="w-64">
            <SelectValue placeholder="筛选任务" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">所有任务</SelectItem>
            {tasks.map((task) => (
              <SelectItem key={task.id} value={task.id}>
                {task.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="estimates" className="space-y-6">
        <TabsList>
          <TabsTrigger value="estimates">估算列表</TabsTrigger>
          <TabsTrigger value="analysis">PERT分析</TabsTrigger>
          <TabsTrigger value="critical-path">关键路径</TabsTrigger>
          <TabsTrigger value="alerts">进度预警</TabsTrigger>
          <TabsTrigger value="combined">组合分析</TabsTrigger>
        </TabsList>

        <TabsContent value="estimates" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>时间估算列表</CardTitle>
              <CardDescription>管理项目任务的三点时间估算</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredEstimates.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    暂无时间估算数据
                  </div>
                ) : (
                  filteredEstimates.map((estimate) => (
                    <div key={estimate.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="space-y-2">
                        <div className="font-medium">{getTaskName(estimate.task_id)}</div>
                        <div className="flex space-x-4 text-sm text-muted-foreground">
                          <span>乐观: {formatDuration(estimate.optimistic, estimate.unit)}</span>
                          <span>最可能: {formatDuration(estimate.most_likely, estimate.unit)}</span>
                          <span>悲观: {formatDuration(estimate.pessimistic, estimate.unit)}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Badge className="bg-blue-100 text-blue-800">
                            期望: {formatDuration(estimate.expected, estimate.unit)}
                          </Badge>
                          <Badge variant="outline">
                            σ: {formatDuration(estimate.standard_deviation, estimate.unit)}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditEstimate(estimate)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteEstimate(estimate.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analysis" className="space-y-6">
          {selectedTaskAnalysis ? (
            <PERTAnalysisChart analysis={selectedTaskAnalysis} />
          ) : (
            <Card>
              <CardContent className="py-8">
                <div className="text-center text-muted-foreground">
                  <Calculator className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>请选择一个任务查看PERT分析结果</p>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="critical-path" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>关键路径分析</CardTitle>
              <CardDescription>识别项目中的关键任务和最短完成时间</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center space-x-4 mb-6">
                <Select value={selectedProject} onValueChange={setSelectedProject}>
                  <SelectTrigger className="w-64">
                    <SelectValue placeholder="选择项目" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">选择项目</SelectItem>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  onClick={() => handleCriticalPathAnalysis(selectedProject)}
                  disabled={isAnalyzing || selectedProject === 'all'}
                >
                  {isAnalyzing ? '分析中...' : '开始分析'}
                </Button>
              </div>

              {criticalPathAnalysis ? (
                <CriticalPathChart analysis={criticalPathAnalysis} />
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Target className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>请选择项目并点击"开始分析"查看关键路径</p>
                  <p className="text-sm mt-2">
                    关键路径分析需要项目中的任务设置了持续时间和依赖关系
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alerts" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>进度预警系统</CardTitle>
              <CardDescription>智能监控项目进度风险，提供自动预警和建议措施</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center space-x-4 mb-6">
                <Select value={selectedProject} onValueChange={setSelectedProject}>
                  <SelectTrigger className="w-64">
                    <SelectValue placeholder="选择项目" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">所有项目</SelectItem>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  onClick={() => handleAutoCheck(selectedProject)}
                  disabled={isLoading || selectedProject === 'all'}
                  variant="outline"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  {isLoading ? '检查中...' : '自动检查'}
                </Button>
              </div>

              <ScheduleAlertsPanel
                alerts={alerts}
                onResolveAlert={handleResolveAlert}
                onDeleteAlert={handleDeleteAlert}
                onAutoCheck={handleAutoCheck}
                isLoading={isLoading}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="combined" className="space-y-6">
          {combinedAnalysis ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <TrendingUp className="h-5 w-5" />
                  <span>项目组合分析</span>
                </CardTitle>
                <CardDescription>所有任务的综合时间分析</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                  <div className="text-center p-4 border rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">
                      {combinedAnalysis.totalExpected}
                    </div>
                    <div className="text-sm text-muted-foreground">总期望时间</div>
                  </div>
                  <div className="text-center p-4 border rounded-lg">
                    <div className="text-2xl font-bold text-orange-600">
                      {combinedAnalysis.totalStandardDeviation}
                    </div>
                    <div className="text-sm text-muted-foreground">总标准差</div>
                  </div>
                  <div className="text-center p-4 border rounded-lg">
                    <div className="text-2xl font-bold text-green-600">
                      {combinedAnalysis.totalVariance}
                    </div>
                    <div className="text-sm text-muted-foreground">总方差</div>
                  </div>
                  <div className="text-center p-4 border rounded-lg">
                    <div className="text-2xl font-bold text-purple-600">
                      {combinedAnalysis.taskCount}
                    </div>
                    <div className="text-sm text-muted-foreground">任务数量</div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-medium">项目完成时间概率分布</h4>
                  {combinedAnalysis.combinedRanges.map((range: any, index: number) => (
                    <div key={index} className="space-y-2">
                      <div className="flex justify-between">
                        <span>{range.confidence}% 概率区间</span>
                        <span className="font-medium">
                          {range.min_duration.toFixed(1)} - {range.max_duration.toFixed(1)}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${
                            range.confidence === 68 ? 'bg-green-500' :
                            range.confidence === 95 ? 'bg-blue-500' : 'bg-purple-500'
                          }`}
                          style={{ width: `${range.confidence}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-8">
                <div className="text-center text-muted-foreground">
                  <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>暂无足够的估算数据进行组合分析</p>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}