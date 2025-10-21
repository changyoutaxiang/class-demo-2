/**
 * TaskEditDialog - 看板快速编辑对话框
 *
 * 使用场景:
 * - 看板视图中的快速任务编辑
 * - 只关注核心字段（名称、描述、状态、优先级、负责人、日期、成本）
 * - 轻量级、快速响应的编辑体验
 *
 * 与 TaskDetailDialog 的区别:
 * - TaskDetailDialog: 完整的任务详情查看+编辑，包含子任务、笔记本等扩展功能
 * - TaskEditDialog: 快速编辑核心信息，无子任务和笔记本管理
 *
 * @see components/task/task-detail/TaskDetailDialog.tsx - 完整任务详情对话框
 */

"use client";

import { memo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { TaskStatus } from "@/types";
import { SimpleAssigneeSelector } from "@/components/task/SimpleAssigneeSelector";

interface TaskEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: {
    name: string;
    description: string;
    status: TaskStatus;
    priority: "urgent" | "high" | "medium" | "low";
    /** 任务负责人 UUID，null 表示未分配 */
    assigned_to: string | null;
    estimated_hours: number;
    due_date: string;
    doc_url: string;
    estimated_cost: string;
    actual_cost: string;
  };
  onFormDataChange: (updates: any) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  /** 项目 ID，用于获取项目成员列表 */
  projectId: string;
}

export const TaskEditDialog = memo(function TaskEditDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  onSubmit,
  isSubmitting,
  projectId,
}: TaskEditDialogProps) {
  // 使用 useCallback 缓存表单更新函数，避免不必要的重渲染
  const updateFormData = useCallback((field: string, value: unknown) => {
    onFormDataChange({ ...formData, [field]: value });
  }, [formData, onFormDataChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-2xl">
        <DialogHeader>
          <DialogTitle>编辑任务</DialogTitle>
          <DialogDescription className="text-gray-400">
            修改任务信息
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">任务名称 *</Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => updateFormData('name', e.target.value)}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-status">状态</Label>
              <Select
                value={formData.status}
                onValueChange={(value) => updateFormData('status', value as TaskStatus)}
              >
                <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1e293b] border-[#475569]">
                  <SelectItem value="planning" className="text-white">规划中</SelectItem>
                  <SelectItem value="todo" className="text-white">待办</SelectItem>
                  <SelectItem value="in_progress" className="text-white">进行中</SelectItem>
                  <SelectItem value="done" className="text-white">已完成</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-description">任务描述</Label>
            <Textarea
              id="edit-description"
              value={formData.description}
              onChange={(e) => updateFormData('description', e.target.value)}
              className="bg-[#0f172a] border-[#475569] min-h-[100px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-priority">优先级</Label>
              <Select
                value={formData.priority}
                onValueChange={(value) => updateFormData('priority', value as "urgent" | "high" | "medium" | "low")}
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
            <div className="space-y-2">
              <Label htmlFor="edit-assigned-to">负责人</Label>
              <SimpleAssigneeSelector
                projectId={projectId}
                assignedTo={formData.assigned_to ?? undefined}
                onChange={(userId) => {
                  updateFormData('assigned_to', userId || null);
                }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-due_date">完成日期</Label>
            <Input
              id="edit-due_date"
              type="date"
              value={formData.due_date}
              onChange={(e) => updateFormData('due_date', e.target.value)}
              className="bg-[#0f172a] border-[#475569]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-estimated_cost">预估成本 (元)</Label>
              <Input
                id="edit-estimated_cost"
                type="number"
                placeholder="0"
                value={formData.estimated_cost}
                onChange={(e) => updateFormData('estimated_cost', e.target.value)}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-actual_cost">实际成本 (元)</Label>
              <Input
                id="edit-actual_cost"
                type="number"
                placeholder="0"
                value={formData.actual_cost}
                onChange={(e) => updateFormData('actual_cost', e.target.value)}
                className="bg-[#0f172a] border-[#475569]"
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
            onClick={onSubmit}
            disabled={isSubmitting}
            className="bg-[#3b82f6] hover:bg-[#2563eb]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                保存中...
              </>
            ) : (
              "保存"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});