'use client';

import React, { useEffect, useState } from 'react';
import { useResourceStore } from '@/store/resourceStore';
import { useProjectStore } from '@/store/project-store';
import { ResourceUtilizationChart } from '@/components/resource/ResourceUtilizationChart';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Plus,
  Users,
  Activity,
  Wrench,
  DollarSign,
  Edit,
  Trash2,
  AlertTriangle
} from 'lucide-react';

export default function ResourcesPage() {
  const {
    resources,
    allocations,
    isLoading,
    error,
    fetchResources,
    fetchAllocations,
    createResource,
    updateResource,
    deleteResource,
    createAllocation,
    updateAllocation,
    deleteAllocation,
    getResourceUtilization
  } = useResourceStore();

  const { projects, fetchProjects } = useProjectStore();

  const [selectedResourceType, setSelectedResourceType] = useState<string>('all');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [isResourceDialogOpen, setIsResourceDialogOpen] = useState(false);
  const [isAllocationDialogOpen, setIsAllocationDialogOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<any>(null);
  const [editingAllocation, setEditingAllocation] = useState<any>(null);

  // 表单状态
  const [resourceForm, setResourceForm] = useState({
    name: '',
    type: 'human',
    skills: '',
    department: '',
    cost_per_hour: '',
    availability_hours: '',
    efficiency_rating: '1'
  });

  const [allocationForm, setAllocationForm] = useState({
    resource_id: '',
    project_id: '',
    allocated_hours: '',
    start_date: '',
    end_date: ''
  });

  useEffect(() => {
    fetchResources(selectedResourceType, selectedDepartment);
    fetchAllocations();
    fetchProjects();
  }, [selectedResourceType, selectedDepartment]);

  // 获取利用率数据
  const utilizationData = getResourceUtilization();

  // 处理资源表单提交
  const handleResourceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const resourceData = {
        ...resourceForm,
        skills: resourceForm.skills ? resourceForm.skills.split(',').map(s => s.trim()) : [],
        cost_per_hour: resourceForm.cost_per_hour ? parseFloat(resourceForm.cost_per_hour) : undefined,
        availability_hours: parseFloat(resourceForm.availability_hours),
        efficiency_rating: parseFloat(resourceForm.efficiency_rating)
      };

      if (editingResource) {
        await updateResource(editingResource.id, resourceData);
      } else {
        await createResource(resourceData);
      }

      setIsResourceDialogOpen(false);
      setEditingResource(null);
      setResourceForm({
        name: '',
        type: 'human',
        skills: '',
        department: '',
        cost_per_hour: '',
        availability_hours: '',
        efficiency_rating: '1'
      });
    } catch (error) {
      console.error('提交资源失败:', error);
    }
  };

  // 处理分配表单提交
  const handleAllocationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const allocationData = {
        ...allocationForm,
        allocated_hours: parseFloat(allocationForm.allocated_hours)
      };

      if (editingAllocation) {
        await updateAllocation(editingAllocation.id, allocationData);
      } else {
        await createAllocation(allocationData);
      }

      setIsAllocationDialogOpen(false);
      setEditingAllocation(null);
      setAllocationForm({
        resource_id: '',
        project_id: '',
        allocated_hours: '',
        start_date: '',
        end_date: ''
      });
    } catch (error) {
      console.error('提交分配失败:', error);
    }
  };

  // 编辑资源
  const handleEditResource = (resource: any) => {
    setEditingResource(resource);
    setResourceForm({
      name: resource.name,
      type: resource.type,
      skills: resource.skills ? resource.skills.join(', ') : '',
      department: resource.department || '',
      cost_per_hour: resource.cost_per_hour?.toString() || '',
      availability_hours: resource.availability_hours.toString(),
      efficiency_rating: resource.efficiency_rating.toString()
    });
    setIsResourceDialogOpen(true);
  };

  // 编辑分配
  const handleEditAllocation = (allocation: any) => {
    setEditingAllocation(allocation);
    setAllocationForm({
      resource_id: allocation.resource_id,
      project_id: allocation.project_id || '',
      allocated_hours: allocation.allocated_hours.toString(),
      start_date: allocation.start_date,
      end_date: allocation.end_date
    });
    setIsAllocationDialogOpen(true);
  };

  // 删除资源
  const handleDeleteResource = async (resourceId: string) => {
    if (window.confirm('确定要删除这个资源吗？')) {
      try {
        await deleteResource(resourceId);
      } catch (error) {
        console.error('删除资源失败:', error);
      }
    }
  };

  // 删除分配
  const handleDeleteAllocation = async (allocationId: string) => {
    if (window.confirm('确定要删除这个分配吗？')) {
      try {
        await deleteAllocation(allocationId);
      } catch (error) {
        console.error('删除分配失败:', error);
      }
    }
  };

  // 获取资源类型图标
  const getResourceTypeIcon = (type: string) => {
    switch (type) {
      case 'human':
        return <Users className="h-4 w-4" />;
      case 'equipment':
        return <Wrench className="h-4 w-4" />;
      case 'material':
        return <Activity className="h-4 w-4" />;
      case 'financial':
        return <DollarSign className="h-4 w-4" />;
      default:
        return <Activity className="h-4 w-4" />;
    }
  };

  // 获取资源类型标签
  const getResourceTypeLabel = (type: string) => {
    switch (type) {
      case 'human':
        return '人力资源';
      case 'equipment':
        return '设备资源';
      case 'material':
        return '物料资源';
      case 'financial':
        return '财务资源';
      default:
        return '其他资源';
    }
  };

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">资源管理</h1>
          <p className="text-gray-600 mt-2">管理项目资源分配和利用率分析</p>
        </div>
        <div className="flex space-x-2">
          <Dialog open={isResourceDialogOpen} onOpenChange={setIsResourceDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                新建资源
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingResource ? '编辑资源' : '新建资源'}</DialogTitle>
                <DialogDescription>
                  {editingResource ? '修改资源信息' : '添加新的项目资源'}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleResourceSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="name">资源名称</Label>
                  <Input
                    id="name"
                    value={resourceForm.name}
                    onChange={(e) => setResourceForm({...resourceForm, name: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="type">资源类型</Label>
                  <Select
                    value={resourceForm.type}
                    onValueChange={(value) => setResourceForm({...resourceForm, type: value})}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="human">人力资源</SelectItem>
                      <SelectItem value="equipment">设备资源</SelectItem>
                      <SelectItem value="material">物料资源</SelectItem>
                      <SelectItem value="financial">财务资源</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="department">部门</Label>
                  <Input
                    id="department"
                    value={resourceForm.department}
                    onChange={(e) => setResourceForm({...resourceForm, department: e.target.value})}
                  />
                </div>
                <div>
                  <Label htmlFor="skills">技能/特性 (逗号分隔)</Label>
                  <Input
                    id="skills"
                    value={resourceForm.skills}
                    onChange={(e) => setResourceForm({...resourceForm, skills: e.target.value})}
                    placeholder="如: Java, React, 项目管理"
                  />
                </div>
                <div>
                  <Label htmlFor="availability_hours">可用时间(小时/天)</Label>
                  <Input
                    id="availability_hours"
                    type="number"
                    step="0.5"
                    value={resourceForm.availability_hours}
                    onChange={(e) => setResourceForm({...resourceForm, availability_hours: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="cost_per_hour">成本(元/小时)</Label>
                  <Input
                    id="cost_per_hour"
                    type="number"
                    step="0.01"
                    value={resourceForm.cost_per_hour}
                    onChange={(e) => setResourceForm({...resourceForm, cost_per_hour: e.target.value})}
                  />
                </div>
                <div>
                  <Label htmlFor="efficiency_rating">效率评级 (1-5)</Label>
                  <Select
                    value={resourceForm.efficiency_rating}
                    onValueChange={(value) => setResourceForm({...resourceForm, efficiency_rating: value})}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 - 低效</SelectItem>
                      <SelectItem value="2">2 - 一般</SelectItem>
                      <SelectItem value="3">3 - 普通</SelectItem>
                      <SelectItem value="4">4 - 高效</SelectItem>
                      <SelectItem value="5">5 - 优秀</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setIsResourceDialogOpen(false)}>
                    取消
                  </Button>
                  <Button type="submit">
                    {editingResource ? '更新' : '创建'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={isAllocationDialogOpen} onOpenChange={setIsAllocationDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Plus className="h-4 w-4 mr-2" />
                新建分配
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingAllocation ? '编辑分配' : '新建资源分配'}</DialogTitle>
                <DialogDescription>
                  {editingAllocation ? '修改资源分配信息' : '将资源分配到项目或任务'}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAllocationSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="resource_id">选择资源</Label>
                  <Select
                    value={allocationForm.resource_id}
                    onValueChange={(value) => setAllocationForm({...allocationForm, resource_id: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="选择资源" />
                    </SelectTrigger>
                    <SelectContent>
                      {resources.map((resource) => (
                        <SelectItem key={resource.id} value={resource.id}>
                          {resource.name} ({getResourceTypeLabel(resource.type)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="project_id">选择项目</Label>
                  <Select
                    value={allocationForm.project_id}
                    onValueChange={(value) => setAllocationForm({...allocationForm, project_id: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="选择项目" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((project) => (
                        <SelectItem key={project.id} value={project.id}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="allocated_hours">分配时间(小时)</Label>
                  <Input
                    id="allocated_hours"
                    type="number"
                    step="0.5"
                    value={allocationForm.allocated_hours}
                    onChange={(e) => setAllocationForm({...allocationForm, allocated_hours: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="start_date">开始日期</Label>
                  <Input
                    id="start_date"
                    type="date"
                    value={allocationForm.start_date}
                    onChange={(e) => setAllocationForm({...allocationForm, start_date: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="end_date">结束日期</Label>
                  <Input
                    id="end_date"
                    type="date"
                    value={allocationForm.end_date}
                    onChange={(e) => setAllocationForm({...allocationForm, end_date: e.target.value})}
                    required
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setIsAllocationDialogOpen(false)}>
                    取消
                  </Button>
                  <Button type="submit">
                    {editingAllocation ? '更新' : '创建'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* 筛选器 */}
      <div className="flex space-x-4 mb-6">
        <Select value={selectedResourceType} onValueChange={setSelectedResourceType}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="筛选资源类型" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">所有类型</SelectItem>
            <SelectItem value="human">人力资源</SelectItem>
            <SelectItem value="equipment">设备资源</SelectItem>
            <SelectItem value="material">物料资源</SelectItem>
            <SelectItem value="financial">财务资源</SelectItem>
          </SelectContent>
        </Select>

        <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="筛选部门" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">所有部门</SelectItem>
            <SelectItem value="开发部">开发部</SelectItem>
            <SelectItem value="设计部">设计部</SelectItem>
            <SelectItem value="产品部">产品部</SelectItem>
            <SelectItem value="运营部">运营部</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="utilization" className="space-y-6">
        <TabsList>
          <TabsTrigger value="utilization">利用率分析</TabsTrigger>
          <TabsTrigger value="resources">资源列表</TabsTrigger>
          <TabsTrigger value="allocations">分配管理</TabsTrigger>
        </TabsList>

        <TabsContent value="utilization" className="space-y-6">
          <ResourceUtilizationChart utilizations={utilizationData} />
        </TabsContent>

        <TabsContent value="resources" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>资源列表</CardTitle>
              <CardDescription>管理项目中的所有资源</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {resources.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    暂无资源数据
                  </div>
                ) : (
                  resources.map((resource) => (
                    <div key={resource.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center space-x-4">
                        {getResourceTypeIcon(resource.type)}
                        <div>
                          <div className="font-medium">{resource.name}</div>
                          <div className="text-sm text-muted-foreground">
                            {getResourceTypeLabel(resource.type)} • {resource.department}
                          </div>
                          {resource.skills && resource.skills.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {resource.skills.map((skill, index) => (
                                <Badge key={index} variant="secondary" className="text-xs">
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <div className="text-right text-sm">
                          <div>{resource.availability_hours}h/天</div>
                          <div className="text-muted-foreground">
                            效率: {resource.efficiency_rating}/5
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditResource(resource)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteResource(resource.id)}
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

        <TabsContent value="allocations" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>资源分配</CardTitle>
              <CardDescription>管理资源在项目中的分配情况</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {allocations.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    暂无分配数据
                  </div>
                ) : (
                  allocations.map((allocation) => (
                    <div key={allocation.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center space-x-4">
                        <div>
                          <div className="font-medium">
                            {allocation.resource?.name || '未知资源'}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            项目 {allocation.project_id} • {allocation.allocated_hours}小时
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {allocation.start_date} ~ {allocation.end_date}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {allocation.utilization_rate && (
                          <div className="text-right text-sm">
                            <div className="flex items-center space-x-1">
                              <span>利用率: {allocation.utilization_rate.toFixed(1)}%</span>
                              {allocation.utilization_rate >= 100 && (
                                <AlertTriangle className="h-4 w-4 text-red-600" />
                              )}
                            </div>
                          </div>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditAllocation(allocation)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteAllocation(allocation.id)}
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
      </Tabs>
    </div>
  );
}