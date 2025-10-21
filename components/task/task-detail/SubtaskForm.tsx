/**
 * SubtaskForm - 子任务表单组件
 *
 * 职责:
 * - 创建新子任务
 * - 编辑已有子任务
 * - 表单验证和数据处理
 */

'use client';

import { useState, useEffect, memo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import type { Subtask, SubtaskEditFormData, SubtaskStatus } from '../types';

interface SubtaskFormProps {
  subtask?: Subtask | null;
  taskId: string;
  onSubmit: (data: SubtaskEditFormData) => void;
  onCancel: () => void;
}

// 状态选项
const statusOptions: Array<{ value: SubtaskStatus; label: string }> = [
  { value: 'planning', label: '规划中' },
  { value: 'todo', label: '待办' },
  { value: 'in_progress', label: '进行中' },
  { value: 'done', label: '已完成' },
  { value: 'blocked', label: '阻塞' },
  { value: 'pending', label: '挂起' },
];

export const SubtaskForm = memo(function SubtaskForm({
  subtask,
  taskId,
  onSubmit,
  onCancel,
}: SubtaskFormProps) {
  const [formData, setFormData] = useState<SubtaskEditFormData>({
    name: '',
    description: null,
    status: 'todo',
    owner: null,
    user_id: null,
    due_date: null,
    estimated_cost: null,
    position: null,
  });

  // 初始化表单数据
  useEffect(() => {
    if (subtask) {
      setFormData({
        name: subtask.name,
        description: subtask.description || null,
        status: subtask.status || 'todo',
        assigned_to: subtask.assigned_to || null,
        user_id: subtask.user_id || null,
        due_date: subtask.due_date || null,
        estimated_cost: subtask.estimated_cost || null,
        position: subtask.position || null,
      });
    }
  }, [subtask]);

  // 使用 useCallback 缓存事件处理函数
  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();

    // 基本验证
    if (!formData.name.trim()) {
      toast.error('请输入子任务名称');
      return;
    }

    onSubmit(formData);
  }, [formData, onSubmit]);

  const handleChange = useCallback((field: keyof SubtaskEditFormData, value: unknown) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  }, []);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* 子任务名称 */}
      <div className="space-y-2">
        <Label htmlFor="subtask-name" className="text-gray-300">
          名称 <span className="text-red-500">*</span>
        </Label>
        <Input
          id="subtask-name"
          value={formData.name}
          onChange={(e) => handleChange('name', e.target.value)}
          placeholder="输入子任务名称"
          className="bg-gray-700 border-gray-600 text-gray-100"
          required
        />
      </div>

      {/* 描述 */}
      <div className="space-y-2">
        <Label htmlFor="subtask-description" className="text-gray-300">
          描述
        </Label>
        <Textarea
          id="subtask-description"
          value={formData.description || ''}
          onChange={(e) => handleChange('description', e.target.value || null)}
          placeholder="输入子任务描述"
          className="bg-gray-700 border-gray-600 text-gray-100 min-h-[80px]"
          rows={3}
        />
      </div>

      {/* 状态和截止日期 */}
      <div className="grid grid-cols-2 gap-4">
        {/* 状态 */}
        <div className="space-y-2">
          <Label htmlFor="subtask-status" className="text-gray-300">
            状态
          </Label>
          <Select
            value={formData.status || 'todo'}
            onValueChange={(value) => handleChange('status', value)}
          >
            <SelectTrigger
              id="subtask-status"
              className="bg-gray-700 border-gray-600 text-gray-100"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 截止日期 */}
        <div className="space-y-2">
          <Label htmlFor="subtask-due-date" className="text-gray-300">
            截止日期
          </Label>
          <Input
            id="subtask-due-date"
            type="date"
            value={formData.due_date || ''}
            onChange={(e) => handleChange('due_date', e.target.value || null)}
            className="bg-gray-700 border-gray-600 text-gray-100"
          />
        </div>
      </div>

      {/* 预计成本和排序 */}
      <div className="grid grid-cols-2 gap-4">
        {/* 预计成本 */}
        <div className="space-y-2">
          <Label htmlFor="subtask-cost" className="text-gray-300">
            预计成本(小时)
          </Label>
          <Input
            id="subtask-cost"
            type="number"
            min="0"
            step="0.5"
            value={formData.estimated_cost || ''}
            onChange={(e) =>
              handleChange(
                'estimated_cost',
                e.target.value ? parseFloat(e.target.value) : null
              )
            }
            placeholder="0.0"
            className="bg-gray-700 border-gray-600 text-gray-100"
          />
        </div>

        {/* 排序 */}
        <div className="space-y-2">
          <Label htmlFor="subtask-position" className="text-gray-300">
            排序
          </Label>
          <Input
            id="subtask-position"
            type="number"
            min="0"
            value={formData.position || ''}
            onChange={(e) =>
              handleChange(
                'position',
                e.target.value ? parseInt(e.target.value) : null
              )
            }
            placeholder="0"
            className="bg-gray-700 border-gray-600 text-gray-100"
          />
        </div>
      </div>

      {/* 负责人 */}
      <div className="space-y-2">
        <Label htmlFor="subtask-owner" className="text-gray-300">
          负责人
        </Label>
        <Input
          id="subtask-owner"
          value={formData.owner || ''}
          onChange={(e) => handleChange('owner', e.target.value || null)}
          placeholder="输入负责人"
          className="bg-gray-700 border-gray-600 text-gray-100"
        />
      </div>

      {/* 操作按钮 */}
      <div className="flex gap-2 justify-end pt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          取消
        </Button>
        <Button type="submit">
          {subtask ? '保存' : '创建'}
        </Button>
      </div>
    </form>
  );
});
