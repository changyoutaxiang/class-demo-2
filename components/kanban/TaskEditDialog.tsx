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

interface TaskEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: {
    name: string;
    description: string;
    status: TaskStatus;
    priority: "urgent" | "high" | "medium" | "low";
    owner: string;
    estimated_hours: number;
    start_date: string;
    due_date: string;
    doc_url: string;
    estimated_cost: string;
    actual_cost: string;
  };
  onFormDataChange: (updates: any) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
}

export function TaskEditDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  onSubmit,
  isSubmitting,
}: TaskEditDialogProps) {
  const updateFormData = (field: string, value: unknown) => {
    onFormDataChange({ ...formData, [field]: value });
  };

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
                  <SelectItem value="blocked" className="text-white">阻塞中</SelectItem>
                  <SelectItem value="pending" className="text-white">搁置中</SelectItem>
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
              <Label htmlFor="edit-owner">负责人</Label>
              <Input
                id="edit-owner"
                value={formData.owner}
                onChange={(e) => updateFormData('owner', e.target.value)}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-start_date">开始日期</Label>
              <Input
                id="edit-start_date"
                type="date"
                value={formData.start_date}
                onChange={(e) => updateFormData('start_date', e.target.value)}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-due_date">截止日期</Label>
              <Input
                id="edit-due_date"
                type="date"
                value={formData.due_date}
                onChange={(e) => updateFormData('due_date', e.target.value)}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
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
}