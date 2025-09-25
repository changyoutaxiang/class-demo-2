'use client';
import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useRiskStore } from '@/store/riskStore';
import { useProjectStore } from '@/store/project-store';
import { RiskMatrix } from '@/components/risk/RiskMatrix';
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
import { Plus, Shield, AlertTriangle, TrendingUp, Edit, Trash2 } from 'lucide-react';
import { ProjectRisk } from '@/types/professional';
import { toast } from 'sonner';

// 内部组件
interface RisksContentProps {
  projectId: string | null;
}

function RisksContent({ projectId }: RisksContentProps) {

  const {
    risks,
    fetchRisks,
    createRisk,
    updateRisk,
    deleteRisk,
    getRiskStatistics,
    isLoading
  } = useRiskStore();

  const { projects, fetchProjects } = useProjectStore();

  const [selectedProject, setSelectedProject] = useState<string>(projectId || 'all');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingRisk, setEditingRisk] = useState<ProjectRisk | null>(null);
  const [formData, setFormData] = useState<Partial<ProjectRisk>>({
    risk_name: '',
    description: '',
    category: 'technical',
    probability: 1,
    impact: 1,
    status: 'identified',
    response_strategy: 'mitigate',
    mitigation_plan: '',
    owner: '',
  });

  useEffect(() => {
    fetchProjects();
    if (projectId) {
      fetchRisks(projectId);
    } else {
      fetchRisks();
    }
  }, []);

  useEffect(() => {
    if (selectedProject && selectedProject !== 'all') {
      fetchRisks(selectedProject);
    } else {
      fetchRisks();
    }
  }, [selectedProject]);

  const handleCreateRisk = async () => {
    if (!selectedProject || selectedProject === 'all') {
      toast.error('请选择具体项目');
      return;
    }

    if (!formData.risk_name) {
      toast.error('请输入风险名称');
      return;
    }

    try {
      await createRisk({
        ...formData,
        project_id: selectedProject,
      });
      toast.success('风险创建成功');
      setIsCreateDialogOpen(false);
      resetForm();
    } catch (error) {
      toast.error('创建风险失败');
    }
  };

  const handleUpdateRisk = async () => {
    if (!editingRisk) return;

    try {
      await updateRisk(editingRisk.id, formData);
      toast.success('风险更新成功');
      setEditingRisk(null);
      resetForm();
    } catch (error) {
      toast.error('更新风险失败');
    }
  };

  const handleDeleteRisk = async (id: string) => {
    if (!confirm('确定要删除这个风险吗？')) return;

    try {
      await deleteRisk(id);
      toast.success('风险删除成功');
    } catch (error) {
      toast.error('删除风险失败');
    }
  };

  const resetForm = () => {
    setFormData({
      risk_name: '',
      description: '',
      category: 'technical',
      probability: 1,
      impact: 1,
      status: 'identified',
      response_strategy: 'mitigate',
      mitigation_plan: '',
      owner: '',
    });
  };

  const startEdit = (risk: ProjectRisk) => {
    setEditingRisk(risk);
    setFormData({
      risk_name: risk.risk_name,
      description: risk.description,
      category: risk.category,
      probability: risk.probability,
      impact: risk.impact,
      status: risk.status,
      response_strategy: risk.response_strategy,
      mitigation_plan: risk.mitigation_plan,
      owner: risk.owner,
    });
    setIsCreateDialogOpen(true);
  };

  const stats = getRiskStatistics(selectedProject === 'all' ? undefined : selectedProject);

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      technical: 'bg-blue-100 text-blue-800',
      schedule: 'bg-purple-100 text-purple-800',
      cost: 'bg-green-100 text-green-800',
      resource: 'bg-yellow-100 text-yellow-800',
      external: 'bg-red-100 text-red-800',
      quality: 'bg-indigo-100 text-indigo-800',
    };
    return colors[category] || 'bg-gray-100 text-gray-800';
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      identified: 'bg-gray-100 text-gray-800',
      assessed: 'bg-blue-100 text-blue-800',
      mitigated: 'bg-green-100 text-green-800',
      closed: 'bg-gray-100 text-gray-800',
      occurred: 'bg-red-100 text-red-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  const getRiskLevelColor = (score: number) => {
    if (score <= 5) return 'bg-green-100 text-green-800';
    if (score <= 10) return 'bg-yellow-100 text-yellow-800';
    if (score <= 15) return 'bg-orange-100 text-orange-800';
    return 'bg-red-100 text-red-800';
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-3xl font-bold">风险管理</h1>
            <p className="text-muted-foreground">识别、评估和应对项目风险</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="选择项目" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">所有项目</SelectItem>
              {projects.map(project => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => { resetForm(); setEditingRisk(null); }}>
                <Plus className="h-4 w-4 mr-2" />
                新建风险
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editingRisk ? '编辑风险' : '创建新风险'}</DialogTitle>
                <DialogDescription>
                  {editingRisk ? '修改风险信息' : '添加新的项目风险'}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="risk_name">风险名称</Label>
                    <Input
                      id="risk_name"
                      value={formData.risk_name}
                      onChange={(e) => setFormData({ ...formData, risk_name: e.target.value })}
                      placeholder="输入风险名称"
                    />
                  </div>
                  <div>
                    <Label htmlFor="category">风险类别</Label>
                    <Select
                      value={formData.category}
                      onValueChange={(value) => setFormData({ ...formData, category: value as any })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="technical">技术风险</SelectItem>
                        <SelectItem value="schedule">进度风险</SelectItem>
                        <SelectItem value="cost">成本风险</SelectItem>
                        <SelectItem value="resource">资源风险</SelectItem>
                        <SelectItem value="external">外部风险</SelectItem>
                        <SelectItem value="quality">质量风险</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label htmlFor="description">风险描述</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="详细描述风险内容"
                    rows={3}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="probability">概率 (1-5)</Label>
                    <Select
                      value={String(formData.probability)}
                      onValueChange={(value) => setFormData({ ...formData, probability: parseInt(value) as any })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 - 极低</SelectItem>
                        <SelectItem value="2">2 - 低</SelectItem>
                        <SelectItem value="3">3 - 中</SelectItem>
                        <SelectItem value="4">4 - 高</SelectItem>
                        <SelectItem value="5">5 - 极高</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="impact">影响 (1-5)</Label>
                    <Select
                      value={String(formData.impact)}
                      onValueChange={(value) => setFormData({ ...formData, impact: parseInt(value) as any })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 - 极低</SelectItem>
                        <SelectItem value="2">2 - 低</SelectItem>
                        <SelectItem value="3">3 - 中</SelectItem>
                        <SelectItem value="4">4 - 高</SelectItem>
                        <SelectItem value="5">5 - 极高</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="response_strategy">应对策略</Label>
                    <Select
                      value={formData.response_strategy}
                      onValueChange={(value) => setFormData({ ...formData, response_strategy: value as any })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="avoid">规避</SelectItem>
                        <SelectItem value="mitigate">减轻</SelectItem>
                        <SelectItem value="transfer">转移</SelectItem>
                        <SelectItem value="accept">接受</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="owner">负责人</Label>
                    <Input
                      id="owner"
                      value={formData.owner}
                      onChange={(e) => setFormData({ ...formData, owner: e.target.value })}
                      placeholder="风险负责人"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="mitigation_plan">缓解计划</Label>
                  <Textarea
                    id="mitigation_plan"
                    value={formData.mitigation_plan}
                    onChange={(e) => setFormData({ ...formData, mitigation_plan: e.target.value })}
                    placeholder="描述风险缓解措施"
                    rows={3}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  取消
                </Button>
                <Button onClick={editingRisk ? handleUpdateRisk : handleCreateRisk}>
                  {editingRisk ? '更新' : '创建'}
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
            <CardTitle className="text-sm font-medium">总风险数</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">已识别的风险项</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">高危风险</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.byLevel.high + stats.byLevel.critical}</div>
            <p className="text-xs text-muted-foreground">需要重点关注</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">平均风险分数</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.averageScore.toFixed(1)}</div>
            <p className="text-xs text-muted-foreground">整体风险水平</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">已缓解</CardTitle>
            <Shield className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.byStatus.mitigated || 0}
            </div>
            <p className="text-xs text-muted-foreground">风险已得到控制</p>
          </CardContent>
        </Card>
      </div>

      {/* 主要内容区域 */}
      <Tabs defaultValue="matrix" className="space-y-4">
        <TabsList>
          <TabsTrigger value="matrix">风险矩阵</TabsTrigger>
          <TabsTrigger value="list">风险列表</TabsTrigger>
          <TabsTrigger value="analysis">风险分析</TabsTrigger>
        </TabsList>

        <TabsContent value="matrix" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>风险评估矩阵</CardTitle>
              <CardDescription>
                基于概率和影响的风险分布图
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RiskMatrix risks={risks} onRiskClick={(risk) => startEdit(risk)} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="list" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>风险登记册</CardTitle>
              <CardDescription>
                所有已识别的项目风险
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>编号</TableHead>
                    <TableHead>风险名称</TableHead>
                    <TableHead>类别</TableHead>
                    <TableHead>概率</TableHead>
                    <TableHead>影响</TableHead>
                    <TableHead>分数</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>负责人</TableHead>
                    <TableHead>操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {risks.map(risk => (
                    <TableRow key={risk.id}>
                      <TableCell>{risk.risk_id}</TableCell>
                      <TableCell className="font-medium">{risk.risk_name}</TableCell>
                      <TableCell>
                        <Badge className={getCategoryColor(risk.category)}>
                          {risk.category}
                        </Badge>
                      </TableCell>
                      <TableCell>{risk.probability}</TableCell>
                      <TableCell>{risk.impact}</TableCell>
                      <TableCell>
                        <Badge className={getRiskLevelColor(risk.risk_score || 0)}>
                          {risk.risk_score}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(risk.status)}>
                          {risk.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{risk.owner || '-'}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => startEdit(risk)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteRisk(risk.id)}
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
                        {category}
                      </Badge>
                      <span className="font-medium">{count}</span>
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
                      <span className="font-medium">{count}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {stats.highestRisk && (
              <Card className="md:col-span-2 border-red-200 bg-red-50">
                <CardHeader>
                  <CardTitle className="text-red-800">最高风险项</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">风险编号：</span>
                      <span>{stats.highestRisk.risk_id}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-medium">风险名称：</span>
                      <span>{stats.highestRisk.risk_name}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-medium">风险分数：</span>
                      <Badge className="bg-red-100 text-red-800">
                        {stats.highestRisk.risk_score}
                      </Badge>
                    </div>
                    <div className="mt-2">
                      <span className="font-medium">缓解计划：</span>
                      <p className="text-sm mt-1">{stats.highestRisk.mitigation_plan || '暂无缓解计划'}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// 使用useSearchParams的包装组件
function RisksPageWrapper() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('project_id');

  return <RisksContent projectId={projectId} />;
}

// 主页面组件
export default function RisksPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-screen">
      <div className="text-muted-foreground flex items-center gap-2">
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        加载中...
      </div>
    </div>}>
      <RisksPageWrapper />
    </Suspense>
  );
}