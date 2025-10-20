/**
 * 项目编辑对话框 - 统一组件
 *
 * 用于项目管理页面和工作台页面的项目编辑功能
 * 消除代码重复,统一维护
 */

"use client";

import { useState, useCallback, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { UserSelector } from "@/components/members/UserSelector";
import { Loader2, Plus, X, Users } from "lucide-react";
import { toast } from 'sonner';
import { updateProject, getProjectGroups } from '@/lib/services/projects';
import {
  useProjectMembers,
  useAddProjectMember,
  useUpdateProjectMember,
  useRemoveProjectMember,
  useActiveUsers,
} from '@/hooks/use-personnel';
import { useQueryClient } from '@tanstack/react-query';
import { updateProjectMember } from '@/lib/services/members';
import { ProjectStatus as DBProjectStatus } from "@/types";
import { Priority as ProjectPriority } from "@/types";
import type { Project } from '@/types';
import type { ProjectMember, ProjectMemberInsert } from '@/types/personnel';

// 项目组类型定义
interface ProjectGroup {
  id: string;
  name: string;
  color?: string | null;
}

// 表单数据类型
export interface ProjectFormData {
  name: string;
  group_id: string;
  status: DBProjectStatus;
  priority: ProjectPriority;
  start_date: string;
  end_date: string;
  budget: string;
  actual_cost: string;
  okr_objective: string;
  okr_key_results_text: string;
  risk_register_text: string;
}

interface ProjectEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  onSuccess?: () => void;
}

export function ProjectEditDialog({
  open,
  onOpenChange,
  project,
  onSuccess,
}: ProjectEditDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([]);

  // 表单数据
  const [formData, setFormData] = useState<ProjectFormData>({
    name: "",
    group_id: "",
    status: "planning" as DBProjectStatus,
    priority: "medium" as ProjectPriority,
    start_date: "",
    end_date: "",
    budget: "",
    actual_cost: "",
    okr_objective: "",
    okr_key_results_text: "",
    risk_register_text: "",
  });

  // 成员选择相关状态
  const [selectedMembers, setSelectedMembers] = useState<Array<{ userId: string; role: string; memberId?: string }>>([]);
  const [tempUserId, setTempUserId] = useState<string>('');
  const [tempUserRole, setTempUserRole] = useState<string>('member');

  // TanStack Query hooks
  const queryClient = useQueryClient();
  const { data: users = [] } = useActiveUsers();
  const { data: projectMembers = [], isLoading: isLoadingMembers } = useProjectMembers(project?.id);
  const addMember = useAddProjectMember();
  const updateMember = useUpdateProjectMember();
  const removeMember = useRemoveProjectMember();

  // 辅助函数：将字符串转换为数字（处理空字符串和无效数字）
  const parseNumber = (value: string): number | undefined => {
    if (!value || value.trim() === '') return undefined;
    const num = parseFloat(value);
    return isNaN(num) ? undefined : num;
  };

  // 加载项目组数据
  const loadProjectGroups = useCallback(async () => {
    try {
      const groups = await getProjectGroups();
      if (!groups || groups.length === 0) {
        toast.warning('暂无项目组，请先在项目管理页面创建项目组');
      }
      setProjectGroups(groups || []);
    } catch (error) {
      console.error('加载项目组失败:', error);
      toast.error('加载项目组失败，请稍后重试');
      setProjectGroups([]);
    }
  }, []);

  // 辅助函数:根据用户ID获取用户信息
  const getUserById = useCallback((userId: string) => {
    return users.find(u => u.id === userId);
  }, [users]);

  // 重置表单
  const resetForm = useCallback(() => {
    setFormData({
      name: "",
      group_id: "",
      status: "planning" as DBProjectStatus,
      priority: "medium" as ProjectPriority,
      start_date: "",
      end_date: "",
      budget: "",
      actual_cost: "",
      okr_objective: "",
      okr_key_results_text: "",
      risk_register_text: "",
    });
    setSelectedMembers([]);
    setTempUserId('');
    setTempUserRole('member');
  }, []);

  // 当项目数据变化时,填充表单
  useEffect(() => {
    if (!project || !open) {
      resetForm();
      return;
    }

    // 将 OKR 和风险数组转换回文本格式
    const keyResultsText = Array.isArray(project.okr_key_results)
      ? project.okr_key_results.map(kr => kr.title).join("\n")
      : "";
    const risksText = Array.isArray(project.risk_register)
      ? project.risk_register.map(r => r.title).join("\n")
      : "";

    // 修复预算字段回显逻辑
    const budgetValue =
      project.budget_detail?.total_budget ??
      project.budget ??
      project.total_budget ??
      null;

    const actualCostValue =
      project.budget_detail?.actual_cost ??
      project.actual_cost ??
      null;

    setFormData({
      name: project.name,
      group_id: project.project_group_id || "",
      status: (project.status || "planning") as DBProjectStatus,
      priority: (project.priority || "medium") as ProjectPriority,
      start_date: project.start_date || "",
      end_date: project.estimated_end_date || "",
      budget: budgetValue !== null && budgetValue !== undefined ? budgetValue.toString() : "",
      actual_cost: actualCostValue !== null && actualCostValue !== undefined ? actualCostValue.toString() : "",
      okr_objective: project.okr_objective || "",
      okr_key_results_text: keyResultsText,
      risk_register_text: risksText,
    });

    // 加载项目组数据
    loadProjectGroups();
  }, [project, open, loadProjectGroups, resetForm]);

  // 同步项目成员数据到本地状态
  useEffect(() => {
    if (!project || !projectMembers) {
      return;
    }

    // 将 API 返回的成员数据转换为本地状态格式
    const membersList = projectMembers.map(member => ({
      userId: member.user.id,  // ✅ 修复：使用嵌套的 user 对象
      role: member.role,
      memberId: member.id,
    }));

    // 比较内容是否真的变化（避免不必要的状态更新和无限循环）
    const hasChanged =
      membersList.length !== selectedMembers.length ||
      membersList.some((m, idx) =>
        m.userId !== selectedMembers[idx]?.userId ||
        m.role !== selectedMembers[idx]?.role
      );

    if (hasChanged) {
      setSelectedMembers(membersList);
    }
  }, [projectMembers, project, selectedMembers]);

  // 处理编辑项目
  const handleSubmit = useCallback(async () => {
    if (!project || !formData.name) {
      toast.error("请填写必填字段");
      return;
    }

    // 日期验证：结束日期不能早于开始日期
    if (formData.start_date && formData.end_date) {
      const startDate = new Date(formData.start_date);
      const endDate = new Date(formData.end_date);
      if (endDate < startDate) {
        toast.error("结束日期不能早于开始日期");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const parseKeyResults = (text: string) =>
        text
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((title, index) => ({ id: `kr-${index}`, title }));

      const parseRisks = (text: string) =>
        text
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((title, index) => ({ id: `risk-${index}`, title }));

      // 准备项目数据（将空字符串转换为 undefined，避免数据库日期字段错误）
      const projectData = {
        name: formData.name,
        group_id: formData.group_id || undefined,
        status: formData.status,
        priority: formData.priority,
        start_date: formData.start_date || undefined,
        end_date: formData.end_date || undefined,
        budget: parseNumber(formData.budget),
        actual_cost: parseNumber(formData.actual_cost),
        okr_objective: formData.okr_objective || undefined,
        okr_key_results: parseKeyResults(formData.okr_key_results_text),
        risk_register: parseRisks(formData.risk_register_text),
      };

      await updateProject(project.id, projectData);

      // 同步成员列表
      const existingMemberIds = projectMembers.map(m => m.user.id);  // ✅ 修复类型访问
      const selectedUserIds = selectedMembers.map(m => m.userId);

      let removedCount = 0;
      let addedCount = 0;
      let updatedCount = 0;
      const failedOperations: string[] = [];

      // 删除被移除的成员
      for (const existingMember of projectMembers) {
        if (!selectedUserIds.includes(existingMember.user.id)) {  // ✅ 修复类型访问
          try {
            await removeMember.mutateAsync(existingMember.id);
            removedCount++;
          } catch (error) {
            console.error('删除成员失败:', error);
            const user = getUserById(existingMember.user.id);  // ✅ 修复类型访问
            failedOperations.push(`删除 ${user?.name || '未知用户'} 失败`);
          }
        }
      }

      // 添加新成员和更新角色
      for (const selectedMember of selectedMembers) {
        try {
          const existingMember = projectMembers.find(m => m.user.id === selectedMember.userId);  // ✅ 修复类型访问

          if (!existingMember) {
            // 新成员 - 添加
            const memberData: ProjectMemberInsert = {
              project_id: project.id,
              user_id: selectedMember.userId,
              role: selectedMember.role,
            };
            await addMember.mutateAsync(memberData);
            addedCount++;
          } else if (existingMember.role !== selectedMember.role) {
            // 现有成员 - 角色变化,更新
            await updateMember.mutateAsync({
              memberId: existingMember.id,
              updates: { role: selectedMember.role },
            });
            updatedCount++;
          }
        } catch (error) {
          console.error('成员操作失败:', error);
          const user = getUserById(selectedMember.userId);
          failedOperations.push(`操作 ${user?.name || '未知用户'} 失败`);
        }
      }

      // 构建反馈消息
      const operations = [];
      if (addedCount > 0) operations.push(`添加 ${addedCount} 人`);
      if (removedCount > 0) operations.push(`移除 ${removedCount} 人`);
      if (updatedCount > 0) operations.push(`更新 ${updatedCount} 人角色`);

      if (failedOperations.length === 0) {
        if (operations.length > 0) {
          toast.success(`项目更新成功！成员变更: ${operations.join('、')}`);
        } else {
          toast.success("项目信息更新成功");
        }
      } else {
        if (operations.length > 0) {
          toast.success(`项目更新成功！成员变更: ${operations.join('、')}`);
        } else {
          toast.success("项目信息更新成功");
        }
        toast.warning(`部分成员操作失败:\n${failedOperations.join('\n')}`);
      }

      onOpenChange(false);
      resetForm();
      onSuccess?.();
    } catch (error) {
      console.error("更新项目失败:", error);
      toast.error("更新项目失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  }, [
    project,
    formData,
    selectedMembers,
    projectMembers,
    addMember,
    updateMember,
    removeMember,
    getUserById,
    resetForm,
    onSuccess,
    onOpenChange
  ]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-5xl sm:max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>编辑项目</DialogTitle>
          <DialogDescription className="text-gray-400">
            修改项目信息
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-6 py-4">
          {/* 左栏 - 选择区 (50%) */}
          <div className="space-y-4">
            {/* 项目名称 + 项目组 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">项目名称</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-group">项目组</Label>
                <Select
                  value={formData.group_id}
                  onValueChange={(value) => setFormData({ ...formData, group_id: value })}
                >
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue placeholder="选择项目组" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    {projectGroups.map((group: any) => (
                      <SelectItem key={group.id} value={group.id} className="text-white">
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* 状态 + 优先级 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-status">状态</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value as DBProjectStatus })}
                >
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    <SelectItem value="planning" className="text-white">规划中</SelectItem>
                    <SelectItem value="in_progress" className="text-white">进行中</SelectItem>
                    <SelectItem value="completed" className="text-white">已完成</SelectItem>
                    <SelectItem value="archived" className="text-white">已归档</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-priority">优先级</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(value) => setFormData({ ...formData, priority: value as ProjectPriority })}
                >
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    <SelectItem value="urgent" className="text-white">紧急</SelectItem>
                    <SelectItem value="high" className="text-white">高</SelectItem>
                    <SelectItem value="medium" className="text-white">中</SelectItem>
                    <SelectItem value="low" className="text-white">低</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* 开始日期 + 结束日期 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-start_date">开始日期</Label>
                <Input
                  id="edit-start_date"
                  type="date"
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-end_date">结束日期</Label>
                <Input
                  id="edit-end_date"
                  type="date"
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>

            {/* 项目预算 + 实际成本 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-budget">项目预算 (元)</Label>
                <Input
                  id="edit-budget"
                  type="number"
                  placeholder="0"
                  value={formData.budget}
                  onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-actual-cost">实际成本 (元)</Label>
                <Input
                  id="edit-actual-cost"
                  type="number"
                  placeholder="0"
                  value={formData.actual_cost}
                  onChange={(e) => setFormData({ ...formData, actual_cost: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>

            {/* 项目成员区域 */}
            <div className="space-y-3 pt-4 border-t border-[#475569]">
              <Label>项目成员 ({selectedMembers.length})</Label>

              {isLoadingMembers ? (
                <div className="flex items-center justify-center py-8 bg-[#0f172a] rounded-lg border border-[#475569]">
                  <div className="flex items-center gap-2 text-gray-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm">加载成员中...</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-0 border border-[#475569] rounded-lg overflow-hidden bg-[#0f172a]">
                  {/* 已有成员列表 */}
                  {selectedMembers.map((member, index) => {
                    const user = getUserById(member.userId);
                    if (!user) return null;

                    return (
                      <div key={index} className="flex flex-col gap-2 p-3 border-b border-[#475569] last:border-b-0">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium truncate">{user.name}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              // 如果是负责人，提示用户先改变角色
                              if (member.role === 'owner') {
                                toast.warning("无法直接删除负责人，请先将其角色改为其他角色");
                                return;
                              }

                              if (member.memberId) {
                                try {
                                  await removeMember.mutateAsync(member.memberId);
                                  toast.success("成员已移除");
                                  setSelectedMembers(selectedMembers.filter((_, i) => i !== index));
                                } catch (error) {
                                  console.error('删除成员失败:', error);
                                  toast.error("删除成员失败，请重试");
                                }
                              } else {
                                setSelectedMembers(selectedMembers.filter((_, i) => i !== index));
                                toast.success("成员已移除");
                              }
                            }}
                            disabled={removeMember.isPending}
                            className="h-6 w-6 p-0 text-gray-400 hover:text-white disabled:opacity-50"
                          >
                            {removeMember.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-4 w-4" />}
                          </Button>
                        </div>
                        <Select
                          value={member.role}
                          onValueChange={async (value) => {
                            // 如果要设置为负责人，需要检查并降级旧负责人
                            if (value === 'owner') {
                              const currentOwnerIndex = selectedMembers.findIndex(m => m.role === 'owner');

                              if (currentOwnerIndex !== -1 && currentOwnerIndex !== index) {
                                // 有其他人是负责人，需要先提升新负责人，再降级旧负责人
                                const currentOwner = selectedMembers[currentOwnerIndex];

                                if (member.memberId && currentOwner.memberId) {
                                  try {
                                    // ✅ 性能优化：直接调用 API 函数,避免中间缓存失效
                                    // 并行执行两次 API 调用
                                    const [result1, result2] = await Promise.all([
                                      updateProjectMember(member.memberId, { role: 'owner' }),
                                      updateProjectMember(currentOwner.memberId, { role: 'admin' }),
                                    ]);

                                    // 检查是否都成功
                                    if (result1.error || result2.error) {
                                      throw new Error(result1.error?.message || result2.error?.message || '更新失败');
                                    }

                                    // 更新本地状态
                                    const updated = [...selectedMembers];
                                    updated[currentOwnerIndex] = { ...updated[currentOwnerIndex], role: 'admin' };
                                    updated[index] = { ...updated[index], role: 'owner' };
                                    setSelectedMembers(updated);

                                    // 手动触发一次缓存失效(而不是两次)
                                    queryClient.invalidateQueries({ queryKey: ['personnel', 'project-members'] });
                                    queryClient.invalidateQueries({ queryKey: ['projects'] });

                                    toast.success("项目负责人已更换");
                                  } catch (error) {
                                    console.error('更换负责人失败:', error);
                                    toast.error("更换负责人失败，请重试");
                                    setSelectedMembers(selectedMembers);
                                  }
                                } else {
                                  toast.error("无法更换负责人");
                                }
                              } else {
                                // 没有其他负责人，直接设置
                                const updated = [...selectedMembers];
                                updated[index] = { ...updated[index], role: 'owner' };
                                setSelectedMembers(updated);

                                if (member.memberId) {
                                  try {
                                    await updateMember.mutateAsync({
                                      memberId: member.memberId,
                                      updates: { role: 'owner' },
                                    });
                                    toast.success("角色已更新为负责人");
                                  } catch (error) {
                                    console.error('更新角色失败:', error);
                                    toast.error("更新角色失败，请重试");
                                    setSelectedMembers(selectedMembers);
                                  }
                                }
                              }
                            } else {
                              // 普通角色变更
                              // ✅ 特殊处理: 如果当前是owner要降级,需要先有其他owner
                              if (member.role === 'owner') {
                                toast.error("无法直接降级负责人，请先将其他成员设为负责人");
                                return;
                              }

                              const updated = [...selectedMembers];
                              updated[index] = { ...updated[index], role: value };
                              setSelectedMembers(updated);

                              if (member.memberId) {
                                try {
                                  await updateMember.mutateAsync({
                                    memberId: member.memberId,
                                    updates: { role: value },
                                  });
                                  toast.success("角色已更新");
                                } catch (error) {
                                  console.error('更新角色失败:', error);
                                  toast.error("更新角色失败，请重试");
                                  setSelectedMembers(selectedMembers);
                                }
                              }
                            }
                          }}
                          disabled={updateMember.isPending}
                        >
                          <SelectTrigger className="w-full h-8 bg-[#1e293b] border-[#475569] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-[#1e293b] border-[#475569]">
                            <SelectItem value="owner" className="text-white text-xs">负责人</SelectItem>
                            <SelectItem value="admin" className="text-white text-xs">管理员</SelectItem>
                            <SelectItem value="member" className="text-white text-xs">成员</SelectItem>
                            <SelectItem value="viewer" className="text-white text-xs">观察者</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })}

                  {/* 添加成员行 */}
                  <div className="flex flex-col gap-2 p-3 bg-[#1e293b]">
                    <UserSelector
                      value={tempUserId}
                      onValueChange={setTempUserId}
                      placeholder="选择成员..."
                      className="bg-[#0f172a] border-[#475569]"
                      showFilters={false}
                    />
                    <div className="flex gap-2">
                      <Select value={tempUserRole} onValueChange={setTempUserRole} disabled={!tempUserId}>
                        <SelectTrigger className="flex-1 h-8 bg-[#0f172a] border-[#475569] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1e293b] border-[#475569]">
                          <SelectItem value="owner" className="text-white text-xs">负责人</SelectItem>
                          <SelectItem value="admin" className="text-white text-xs">管理员</SelectItem>
                          <SelectItem value="member" className="text-white text-xs">成员</SelectItem>
                          <SelectItem value="viewer" className="text-white text-xs">观察者</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        onClick={async () => {
                          if (!tempUserId) {
                            toast.warning("请先选择用户");
                            return;
                          }
                          if (selectedMembers.some(m => m.userId === tempUserId)) {
                            toast.warning("该用户已添加");
                            return;
                          }

                          // 如果要添加的是负责人，需要先降级现有负责人
                          if (tempUserRole === 'owner') {
                            const currentOwnerIndex = selectedMembers.findIndex(m => m.role === 'owner');

                            if (currentOwnerIndex !== -1) {
                              const currentOwner = selectedMembers[currentOwnerIndex];

                              if (currentOwner.memberId) {
                                try {
                                  // 先降级现有负责人
                                  await updateMember.mutateAsync({
                                    memberId: currentOwner.memberId,
                                    updates: { role: 'admin' },
                                  });

                                  // 更新本地状态
                                  const updatedMembers = [...selectedMembers];
                                  updatedMembers[currentOwnerIndex] = { ...updatedMembers[currentOwnerIndex], role: 'admin' };
                                  setSelectedMembers(updatedMembers);
                                } catch (error) {
                                  console.error('降级现有负责人失败:', error);
                                  toast.error("无法添加新负责人，请先手动降级现有负责人");
                                  return;
                                }
                              }
                            }
                          }

                          if (project) {
                            try {
                              const memberData: ProjectMemberInsert = {
                                project_id: project.id,
                                user_id: tempUserId,
                                role: tempUserRole,
                              };
                              await addMember.mutateAsync(memberData);

                              setSelectedMembers([...selectedMembers, { userId: tempUserId, role: tempUserRole }]);
                              setTempUserId('');
                              setTempUserRole('member');

                              if (tempUserRole === 'owner') {
                                toast.success("新负责人已添加，原负责人已降为管理员");
                              } else {
                                toast.success("成员已添加并保存");
                              }
                            } catch (error) {
                              console.error('添加成员失败:', error);
                              toast.error("添加成员失败，请重试");
                            }
                          }
                        }}
                        disabled={!tempUserId || addMember.isPending}
                        className="h-8 px-3 bg-[#3b82f6] hover:bg-[#2563eb] disabled:opacity-50"
                      >
                        {addMember.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
                      </Button>
                    </div>
                  </div>

                  {/* 空状态 */}
                  {selectedMembers.length === 0 && (
                    <div className="py-8 text-center border-b border-[#475569]">
                      <Users className="h-8 w-8 text-gray-500 mx-auto mb-2" />
                      <p className="text-sm text-gray-400">暂无成员</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 右栏 - 输入区 (50%) */}
          <div className="space-y-4">
            {/* OKR 目标 */}
            <div className="space-y-2">
              <Label htmlFor="edit-okr-objective">OKR 目标</Label>
              <Textarea
                id="edit-okr-objective"
                value={formData.okr_objective}
                onChange={(e) => setFormData({ ...formData, okr_objective: e.target.value })}
                placeholder="描述项目当前的主要目标"
                className="bg-[#0f172a] border-[#475569] min-h-[120px]"
              />
            </div>

            {/* 关键结果 */}
            <div className="space-y-2">
              <Label htmlFor="edit-okr-key-results">关键结果</Label>
              <Textarea
                id="edit-okr-key-results"
                value={formData.okr_key_results_text}
                onChange={(e) => setFormData({ ...formData, okr_key_results_text: e.target.value })}
                placeholder="每行一个关键结果"
                className="bg-[#0f172a] border-[#475569] min-h-[120px]"
              />
            </div>

            {/* 项目风险 */}
            <div className="space-y-2">
              <Label htmlFor="edit-risk-register">项目风险</Label>
              <Textarea
                id="edit-risk-register"
                value={formData.risk_register_text}
                onChange={(e) => setFormData({ ...formData, risk_register_text: e.target.value })}
                placeholder="每行一条风险记录"
                className="bg-[#0f172a] border-[#475569] min-h-[120px]"
              />
            </div>
          </div>

        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-[#475569] text-gray-300 hover:bg-[#475569]"
          >
            取消
          </Button>
          <Button
            type="submit"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="bg-[#3b82f6] hover:bg-[#2563eb]"
          >
            {isSubmitting ? '保存中...' : '保存'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
