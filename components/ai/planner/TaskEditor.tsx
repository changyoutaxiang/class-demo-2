'use client';

import { usePlannerStore } from '@/lib/stores/ai-planner-store';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useState, useEffect } from 'react';
import type { TaskInfo } from '@/types/ai-planner';

interface TaskEditorProps {
  taskIndex: number;
  onClose: () => void;
}

/**
 * 任务编辑器组件
 *
 * 功能:
 * - 弹窗形式编辑单个任务
 * - 支持编辑所有任务字段
 * - 表单验证
 */
export function TaskEditor({ taskIndex, onClose }: TaskEditorProps) {
  const { result, updateTask, editedTasks } = usePlannerStore();
  const [formData, setFormData] = useState<Partial<TaskInfo>>({});

  // 初始化表单数据
  useEffect(() => {
    if (!result) return;
    const task = result.tasks[taskIndex];
    const edited = editedTasks[taskIndex];
    setFormData({
      ...task,
      ...edited,
    });
  }, [taskIndex, result, editedTasks]);

  if (!result) return null;

  const handleChange = (field: keyof TaskInfo, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    // 验证必填字段
    if (!formData.title?.trim()) {
      alert('任务标题不能为空');
      return;
    }
    if (!formData.description?.trim()) {
      alert('任务描述不能为空');
      return;
    }

    updateTask(taskIndex, formData);
    onClose();
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] bg-[#1e293b] border-gray-700 text-white">
        <DialogHeader>
          <DialogTitle className="text-xl">
            编辑任务 {taskIndex + 1}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* 任务标题 */}
          <div className="space-y-2">
            <Label htmlFor="task-title" className="text-gray-300">
              任务标题 <span className="text-red-500">*</span>
            </Label>
            <Input
              id="task-title"
              value={formData.title || ''}
              onChange={(e) => handleChange('title', e.target.value)}
              placeholder="简洁描述任务内容"
              className="bg-[#0f172a] border-gray-600 text-white"
            />
          </div>

          {/* 任务描述 */}
          <div className="space-y-2">
            <Label htmlFor="task-description" className="text-gray-300">
              任务描述 <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="task-description"
              value={formData.description || ''}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="详细描述任务的具体内容和要求"
              className="resize-none bg-[#0f172a] border-gray-600 text-white min-h-[100px]"
            />
          </div>

          {/* 负责人 */}
          <div className="space-y-2">
            <Label htmlFor="task-owner" className="text-gray-300">
              负责人
            </Label>
            <Input
              id="task-owner"
              value={formData.owner || ''}
              onChange={(e) => handleChange('owner', e.target.value)}
              placeholder="例如: 张三、前端团队"
              className="bg-[#0f172a] border-gray-600 text-white"
            />
          </div>

          {/* 预估工期 */}
          <div className="space-y-2">
            <Label htmlFor="task-estimate" className="text-gray-300">
              预估工期
            </Label>
            <Input
              id="task-estimate"
              value={formData.estimate || ''}
              onChange={(e) => handleChange('estimate', e.target.value)}
              placeholder="例如: 3天、1周、2人日"
              className="bg-[#0f172a] border-gray-600 text-white"
            />
          </div>

          {/* 依赖项 */}
          <div className="space-y-2">
            <Label htmlFor="task-dependencies" className="text-gray-300">
              依赖项(用逗号分隔)
            </Label>
            <Input
              id="task-dependencies"
              value={formData.dependencies?.join(', ') || ''}
              onChange={(e) =>
                handleChange(
                  'dependencies',
                  e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                )
              }
              placeholder="例如: 任务1, 需求评审"
              className="bg-[#0f172a] border-gray-600 text-white"
            />
            <p className="text-xs text-gray-500">
              输入依赖的任务名称或前置条件
            </p>
          </div>

          {/* 备注 */}
          <div className="space-y-2">
            <Label htmlFor="task-notes" className="text-gray-300">
              备注
            </Label>
            <Textarea
              id="task-notes"
              value={formData.notes || ''}
              onChange={(e) => handleChange('notes', e.target.value)}
              placeholder="补充说明、注意事项等"
              className="resize-none bg-[#0f172a] border-gray-600 text-white min-h-[60px]"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            className="border-gray-600 text-gray-300 hover:bg-gray-800"
          >
            取消
          </Button>
          <Button
            onClick={handleSave}
            className="bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600"
          >
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
