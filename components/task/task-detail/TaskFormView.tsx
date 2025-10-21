/**
 * TaskFormView - 任务编辑表单组件
 *
 * 职责:
 * - 渲染任务编辑表单
 * - 处理表单输入变化
 * - 负责人、日期、工时等字段编辑
 */

'use client';

import { memo } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SimpleAssigneeSelector } from '@/components/task/SimpleAssigneeSelector';
import { TASK_STATUS_OPTIONS } from '../utils/task-helpers';
import { PRIORITY_OPTIONS } from '../utils/priority-helpers';
import type { TaskEditFormData } from '../types';

interface TaskFormViewProps {
  formData?: TaskEditFormData | null;
  onChange?: (field: keyof TaskEditFormData, value: unknown) => void;
  projectId: string;
}

export const TaskFormView = memo(function TaskFormView({
  formData,
  onChange,
  projectId,
}: TaskFormViewProps) {
  if (!formData) return null;

  return (
    <div className="space-y-4">
      {/* 任务描述 */}
      <div>
        <Label htmlFor="task-description" className="text-sm text-gray-300">
          任务描述
        </Label>
        <Textarea
          id="task-description"
          value={formData.description || ''}
          onChange={(e) => onChange?.('description', e.target.value)}
          placeholder="任务描述(可选)"
          rows={3}
          className="bg-[#0f172a] border-[#475569] text-white mt-1"
        />
      </div>

      {/* 状态和优先级 */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="task-status" className="text-sm text-gray-300">
            状态
          </Label>
          <Select
            value={formData.status || 'todo'}
            onValueChange={(value) => onChange?.('status', value)}
          >
            <SelectTrigger
              id="task-status"
              className="bg-[#0f172a] border-[#475569] text-white mt-1"
            >
              <SelectValue placeholder="选择状态" />
            </SelectTrigger>
            <SelectContent className="bg-[#1e293b] border-[#475569]">
              {TASK_STATUS_OPTIONS.map((option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                  className="text-white hover:bg-[#475569]"
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${option.color}`} />
                    {option.label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="task-priority" className="text-sm text-gray-300">
            优先级
          </Label>
          <Select
            value={formData.priority || 'medium'}
            onValueChange={(value) => onChange?.('priority', value)}
          >
            <SelectTrigger
              id="task-priority"
              className="bg-[#0f172a] border-[#475569] text-white mt-1"
            >
              <SelectValue placeholder="选择优先级" />
            </SelectTrigger>
            <SelectContent className="bg-[#1e293b] border-[#475569]">
              {PRIORITY_OPTIONS.map((option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                  className="text-white hover:bg-[#475569]"
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${option.color}`} />
                    {option.label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 负责人 */}
      <div>
        <Label className="text-sm text-gray-300 mb-2 block">任务负责人</Label>
        <SimpleAssigneeSelector
          projectId={projectId}
          assignedTo={formData.owner || formData.user_id}
          onChange={(userId) => {
            onChange?.('owner', userId);
            onChange?.('user_id', userId);
          }}
        />
      </div>

      {/* 日期和工时 */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="task-start-date" className="text-sm text-gray-300">
            开始日期
          </Label>
          <Input
            id="task-start-date"
            type="date"
            value={formData.start_date || ''}
            onChange={(e) => onChange?.('start_date', e.target.value)}
            className="bg-[#0f172a] border-[#475569] text-white mt-1"
          />
        </div>
        <div>
          <Label htmlFor="task-due-date" className="text-sm text-gray-300">
            截止日期
          </Label>
          <Input
            id="task-due-date"
            type="date"
            value={formData.due_date || ''}
            onChange={(e) => onChange?.('due_date', e.target.value)}
            className="bg-[#0f172a] border-[#475569] text-white mt-1"
          />
        </div>
        <div>
          <Label htmlFor="task-estimated-hours" className="text-sm text-gray-300">
            预估工时
          </Label>
          <Input
            id="task-estimated-hours"
            type="number"
            min="0"
            step="0.5"
            value={formData.estimated_hours || 0}
            onChange={(e) => onChange?.('estimated_hours', Number(e.target.value))}
            className="bg-[#0f172a] border-[#475569] text-white mt-1"
            placeholder="小时"
          />
        </div>
      </div>
    </div>
  );
});
