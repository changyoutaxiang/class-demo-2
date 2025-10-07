'use client';
import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useBudgetStore } from '@/store/budgetStore';
import { useProjectStore } from '@/store/project-store';
import { getProjectGroups } from '@/lib/services/projects';
import { EVMChart } from '@/components/budget/EVMChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Plus, DollarSign, TrendingUp, AlertTriangle, PieChart, Edit, Trash2, RefreshCw } from 'lucide-react';
import { ProjectBudget } from '@/types/professional';
import { toast } from 'sonner';
// 内部组件
interface BudgetsContentProps {
  projectId: string | null;
}
function BudgetsContent({ projectId }: BudgetsContentProps) {
  const {
    budgets,
    fetchBudgets,
    createBudget,
    updateBudget,
    deleteBudget,
    getBudgetStatistics,
    getEVMMetrics,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    isLoading
  } = useBudgetStore();
  const { projects, fetchProjects } = useProjectStore();
  const [selectedProject, setSelectedProject] = useState<string>(projectId || 'all');
  const [projectGroups, setProjectGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<ProjectBudget | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [formData, setFormData] = useState<Partial<ProjectBudget>>({
    budget_name: '',
    description: '',
    category: 'development',
    planned_value: 0,
    actual_cost: 0,
    earned_value: 0,
    status: 'draft',
  });
  useEffect(() => {
    fetchProjects();
    // 获取项目组数据
    getProjectGroups().then(setProjectGroups);
    if (projectId) {
      fetchBudgets(projectId);
    } else {
      fetchBudgets();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (selectedProject && selectedProject !== 'all') {
      // 检查是否选择的是项目组
      if (selectedProject.startsWith('group_')) {
        // 获取该项目组下所有项目的ID
        const groupId = selectedProject.replace('group_', '');
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const _groupProjects = projects.filter(p => p.project_group_id === groupId);
        // 获取该项目组下所有项目的预算
        fetchBudgets(); // 先获取所有预算
      } else {
        // 选择的是具体项目
        fetchBudgets(selectedProject);
      }
    } else {
      fetchBudgets();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProject, projects]);
  const handleCreateBudget = async () => {
    if (!selectedProject || selectedProject === 'all') {
      toast.error('请选择具体项目');
      return;
    }
    if (!formData.budget_name) {
      toast.error('请输入预算名称');
      return;
    }
    try {
      await createBudget({
        ...formData,
        project_id: selectedProject,
      });
      toast.success('预算创建成功');
      setIsCreateDialogOpen(false);
      resetForm();
    } catch {
      toast.error('创建预算失败');
    }
  };
  const handleUpdateBudget = async () => {
    if (!editingBudget) return;
    try {
      await updateBudget(editingBudget.id, formData);
      toast.success('预算更新成功');
      setEditingBudget(null);
      resetForm();
    } catch {
      toast.error('更新预算失败');
    }
  };
  const handleDeleteBudget = async (id: string) => {
    if (!confirm('确定要删除这个预算吗？')) return;
    try {
      await deleteBudget(id);
      toast.success('预算删除成功');
    } catch {
      toast.error('删除预算失败');
    }
  };
  const handleSyncBudgets = async () => {
    setIsSyncing(true);
    try {
      const response = await fetch('/api/budgets/sync', {
        method: 'POST',
      });
      if (!response.ok) {
        throw new Error('同步失败');
      }
      const result = await response.json();
      if (result.synced > 0 || result.updated > 0) {
        toast.success(`同步成功！新增 ${result.synced} 条，更新 ${result.updated} 条预算记录`);
        // 重新加载预算列表
        if (selectedProject && selectedProject !== 'all') {
          await fetchBudgets(selectedProject);
        } else {
          await fetchBudgets();
        }
      } else {
        toast.info('所有项目预算已是最新状态');
      }
    } catch (error) {
      console.error('同步预算失败:', error);
      toast.error('同步预算失败');
    } finally {
      setIsSyncing(false);
    }
  };
  const resetForm = () => {
    setFormData({
      budget_name: '',
      description: '',
      category: 'development',
      planned_value: 0,
      actual_cost: 0,
      earned_value: 0,
      status: 'draft',
    });
  };
  const startEdit = (budget: ProjectBudget) => {
    setEditingBudget(budget);
    setFormData({
      budget_name: budget.budget_name || '',
      description: budget.description || '',
      category: budget.category || 'development',
      planned_value: budget.planned_value || 0,
      actual_cost: budget.actual_cost || 0,
      earned_value: budget.earned_value || 0,
      status: budget.status || 'active',
    });
    setIsCreateDialogOpen(true);
  };
  // 根据选择获取筛选后的预算数据
  const getFilteredBudgets = () => {
    if (selectedProject === 'all') {
      return budgets;
    } else if (selectedProject.startsWith('group_')) {
      const groupId = selectedProject.replace('group_', '');
      const groupProjects = projects.filter(p => p.project_group_id === groupId);
      const projectIds = groupProjects.map(p => p.id);
      return budgets.filter(b => projectIds.includes(b.project_id));
    } else {
      return budgets.filter(b => b.project_id === selectedProject);
    }
  };
  const filteredBudgets = getFilteredBudgets();
  // 使用筛选后的预算计算统计数据
  const stats = (() => {
    if (selectedProject === 'all') {
      return getBudgetStatistics();
    } else if (selectedProject.startsWith('group_')) {
      const groupId = selectedProject.replace('group_', '');
      const groupProjects = projects.filter(p => p.project_group_id === groupId);
      const projectIds = groupProjects.map(p => p.id);
      return getBudgetStatistics(projectIds);
    } else {
      return getBudgetStatistics(selectedProject);
    }
  })();
  const evmMetrics = (() => {
    if (selectedProject === 'all') {
      return getEVMMetrics();
    } else if (selectedProject.startsWith('group_')) {
      const groupId = selectedProject.replace('group_', '');
      const groupProjects = projects.filter(p => p.project_group_id === groupId);
      const projectIds = groupProjects.map(p => p.id);
      return getEVMMetrics(projectIds);
    } else {
      return getEVMMetrics(selectedProject);
    }
  })();
  const getCategoryColor = (category?: string) => {
    if (!category) return 'bg-gray-100 text-gray-800';
    const colors: Record<string, string> = {
      development: 'bg-blue-100 text-blue-800',
      design: 'bg-purple-100 text-purple-800',
      marketing: 'bg-green-100 text-green-800',
      operations: 'bg-yellow-100 text-yellow-800',
      infrastructure: 'bg-red-100 text-red-800',
      other: 'bg-gray-100 text-gray-800',
    };
    return colors[category] || 'bg-gray-100 text-gray-800';
  };
  const getCategoryLabel = (category?: string) => {
    if (!category) return '未分类';
    const labels: Record<string, string> = {
      development: '开发费用',
      design: '设计费用',
      marketing: '营销费用',
      operations: '运营费用',
      infrastructure: '基础设施',
      other: '其他费用',
    };
    return labels[category] || category;
  };
  const getStatusColor = (status?: string) => {
    if (!status) return 'bg-gray-100 text-gray-800';
    const colors: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-800',
      approved: 'bg-blue-100 text-blue-800',
      active: 'bg-green-100 text-green-800',
      completed: 'bg-purple-100 text-purple-800',
      cancelled: 'bg-red-100 text-red-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };
  const formatCurrency = (amount: number) => {
    return `¥${amount.toLocaleString('zh-CN')}`;
  };
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <DollarSign className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-3xl font-bold">成本管理</h1>
            <p className="text-muted-foreground">预算管理和挣值分析</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-[250px]">
              <SelectValue placeholder="选择项目或项目组" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">所有项目</SelectItem>
              {/* 项目组选项 */}
              {projectGroups.length > 0 && (
                <>
                  <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">项目组</div>
                  {projectGroups.map(group => (
                    <SelectItem key={`group_${group.id}`} value={`group_${group.id}`}>
                      📁 {group.name}
                    </SelectItem>
                  ))}
                </>
              )}
              {/* 项目选项（按项目组分组） */}
              {projectGroups.map(group => {
                const groupProjects = projects.filter(p => p.project_group_id === group.id);
                if (groupProjects.length === 0) return null;
                return (
                  <div key={group.id}>
                    <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground mt-2">
                      {group.name}
                    </div>
                    {groupProjects.map(project => (
                      <SelectItem key={project.id} value={project.id} className="pl-8">
                        {project.name}
                      </SelectItem>
                    ))}
                  </div>
                );
              })}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            onClick={handleSyncBudgets}
            disabled={isSyncing}
            title="将项目预算同步为计划价值（PV）"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? '同步中...' : '同步预算'}
          </Button>
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => { resetForm(); setEditingBudget(null); }}>
                <Plus className="h-4 w-4 mr-2" />
                新建预算
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editingBudget ? '编辑预算' : '创建新预算'}</DialogTitle>
                <DialogDescription>
                  {editingBudget ? '修改预算信息' : '添加新的项目预算'}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="budget_name">预算名称</Label>
                    <Input
                      id="budget_name"
                      value={formData.budget_name || ''}
                      onChange={(e) => setFormData({ ...formData, budget_name: e.target.value })}
                      placeholder="输入预算名称"
                    />
                  </div>
                  <div>
                    <Label htmlFor="category">预算类别</Label>
                    <Select
                      value={formData.category}
                      onValueChange={(value) => setFormData({ ...formData, category: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="development">开发费用</SelectItem>
                        <SelectItem value="design">设计费用</SelectItem>
                        <SelectItem value="marketing">营销费用</SelectItem>
                        <SelectItem value="operations">运营费用</SelectItem>
                        <SelectItem value="infrastructure">基础设施</SelectItem>
                        <SelectItem value="other">其他费用</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label htmlFor="description">预算描述</Label>
                  <Textarea
                    id="description"
                    value={formData.description || ''}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="详细描述预算内容"
                    rows={3}
                  />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="planned_value">计划价值 (¥)</Label>
                    <Input
                      id="planned_value"
                      type="number"
                      value={formData.planned_value}
                      onChange={(e) => setFormData({ ...formData, planned_value: parseFloat(e.target.value) || 0 })}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <Label htmlFor="actual_cost">实际成本 (¥)</Label>
                    <Input
                      id="actual_cost"
                      type="number"
                      value={formData.actual_cost}
                      onChange={(e) => setFormData({ ...formData, actual_cost: parseFloat(e.target.value) || 0 })}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <Label htmlFor="earned_value">挣得价值 (¥)</Label>
                    <Input
                      id="earned_value"
                      type="number"
                      value={formData.earned_value}
                      onChange={(e) => setFormData({ ...formData, earned_value: parseFloat(e.target.value) || 0 })}
                      placeholder="0"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="status">状态</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">草稿</SelectItem>
                      <SelectItem value="approved">已批准</SelectItem>
                      <SelectItem value="active">执行中</SelectItem>
                      <SelectItem value="completed">已完成</SelectItem>
                      <SelectItem value="cancelled">已取消</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  取消
                </Button>
                <Button onClick={editingBudget ? handleUpdateBudget : handleCreateBudget}>
                  {editingBudget ? '更新' : '创建'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总预算数</CardTitle>
            <PieChart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">项目预算项目</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总预算额</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.totalBudget)}</div>
            <p className="text-xs text-muted-foreground">计划价值总和</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">实际支出</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.totalActual)}</div>
            <p className="text-xs text-muted-foreground">实际成本总和</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">成本绩效</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.costPerformanceIndex.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">CPI 指数</p>
          </CardContent>
        </Card>
      </div>
      {/* 主要内容区域 */}
      <Tabs defaultValue="evm" className="space-y-4">
        <TabsList>
          <TabsTrigger value="evm">挣值分析</TabsTrigger>
          <TabsTrigger value="budgets">预算列表</TabsTrigger>
          <TabsTrigger value="analysis">成本分析</TabsTrigger>
        </TabsList>
        <TabsContent value="evm" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>挣值管理分析</CardTitle>
              <CardDescription>
                基于EVM方法的项目成本和进度绩效分析
              </CardDescription>
            </CardHeader>
            <CardContent>
              <EVMChart metrics={evmMetrics} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="budgets" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>预算登记册</CardTitle>
              <CardDescription>
                所有项目预算的详细列表
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>编号</TableHead>
                    <TableHead>预算名称</TableHead>
                    <TableHead>类别</TableHead>
                    <TableHead>计划价值</TableHead>
                    <TableHead>实际成本</TableHead>
                    <TableHead>挣得价值</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBudgets.map(budget => (
                    <TableRow key={budget.id}>
                      <TableCell>{budget.budget_id}</TableCell>
                      <TableCell className="font-medium">{budget.budget_name}</TableCell>
                      <TableCell>
                        <Select
                          value={budget.category}
                          onValueChange={async (value) => {
                            try {
                              await updateBudget(budget.id, { category: value });
                              toast.success('类别更新成功');
                            } catch {
                              toast.error('更新类别失败');
                            }
                          }}
                        >
                          <SelectTrigger className="h-auto border-0 p-0 focus:ring-0">
                            <Badge className={getCategoryColor(budget.category)}>
                              {getCategoryLabel(budget.category)}
                            </Badge>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="development">开发费用</SelectItem>
                            <SelectItem value="design">设计费用</SelectItem>
                            <SelectItem value="marketing">营销费用</SelectItem>
                            <SelectItem value="operations">运营费用</SelectItem>
                            <SelectItem value="infrastructure">基础设施</SelectItem>
                            <SelectItem value="other">其他费用</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>{formatCurrency(budget.total_budget || budget.planned_value || 0)}</TableCell>
                      <TableCell>{formatCurrency(budget.actual_cost || 0)}</TableCell>
                      <TableCell>{formatCurrency(budget.earned_value || 0)}</TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(budget.status)}>
                          {budget.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => startEdit(budget)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteBudget(budget.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="analysis" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>按类别分布</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {Object.entries(stats.byCategory).map(([category, count]) => (
                    <div key={category} className="flex items-center justify-between">
                      <Badge className={getCategoryColor(category)}>
                        {getCategoryLabel(category)}
                      </Badge>
                      <span className="font-medium">{count as number}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>按状态分布</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {Object.entries(stats.byStatus).map(([status, count]) => (
                    <div key={status} className="flex items-center justify-between">
                      <Badge className={getStatusColor(status)}>
                        {status}
                      </Badge>
                      <span className="font-medium">{count as number}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
// 使用useSearchParams的包装组件
function BudgetsPageWrapper() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('project_id');
  return <BudgetsContent projectId={projectId} />;
}
// 主页面组件
export default function BudgetsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-screen">
      <div className="text-white">加载中...</div>
    </div>}>
      <BudgetsPageWrapper />
    </Suspense>
  );
}