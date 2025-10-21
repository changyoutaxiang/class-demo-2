"use client";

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

interface TaskCreateDialogProps {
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

export function TaskCreateDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  onSubmit,
  isSubmitting,
  projectId,
}: TaskCreateDialogProps) {
  const updateFormData = (field: string, value: unknown) => {
    onFormDataChange({ ...formData, [field]: value });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-2xl">
        <DialogHeader>
          <DialogTitle>创建新任务</DialogTitle>
          <DialogDescription className="text-gray-400">
            为项目添加新的任务
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">任务名称 *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => updateFormData('name', e.target.value)}
                className="bg-[#0f172a] border-[#475569]"
                placeholder="输入任务名称"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="status">状态</Label>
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
            <Label htmlFor="description">任务描述</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => updateFormData('description', e.target.value)}
              className="bg-[#0f172a] border-[#475569] min-h-[100px]"
              placeholder="详细描述任务内容"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="priority">优先级</Label>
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
              <Label htmlFor="assigned-to">负责人</Label>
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
            <Label htmlFor="due_date">完成日期</Label>
            <Input
              id="due_date"
              type="date"
              value={formData.due_date}
              onChange={(e) => updateFormData('due_date', e.target.value)}
              className="bg-[#0f172a] border-[#475569]"
            />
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
                创建中...
              </>
            ) : (
              "创建"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}