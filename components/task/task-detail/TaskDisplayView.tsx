/**
 * TaskDisplayView - 任务信息只读展示组件
 *
 * 职责:
 * - 显示任务详细信息（只读，不可编辑）
 * - 显示日期和工时信息
 * - 显示负责人信息（通过编辑按钮进入编辑页面修改）
 */

'use client';

import { memo, useState, useEffect } from 'react';
import { Label } from '@/components/ui/label';
import { Calendar, User } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { Task } from '../types';

interface TaskDisplayViewProps {
  task: Task;
}

interface AssigneeUser {
  id: string;
  email: string;
  name?: string;
  avatar?: string;
}

export const TaskDisplayView = memo(function TaskDisplayView({
  task,
}: TaskDisplayViewProps) {
  const [assigneeUser, setAssigneeUser] = useState<AssigneeUser | null>(null);
  const [loadingAssignee, setLoadingAssignee] = useState(false);

  // 获取负责人信息
  useEffect(() => {
    const fetchAssignee = async () => {
      if (!task || !task.assigned_to) {
        setAssigneeUser(null);
        return;
      }

      setLoadingAssignee(true);
      try {
        const response = await fetch(`/api/project-members?project_id=${task.project_id}`);
        if (!response.ok) throw new Error('获取项目成员失败');

        const data = await response.json();
        const member = data.members?.find((m: any) => m.user_id === task.assigned_to);
        setAssigneeUser(member?.user || null);
      } catch (error) {
        console.error('获取负责人信息失败:', error);
        setAssigneeUser(null);
      } finally {
        setLoadingAssignee(false);
      }
    };

    fetchAssignee();
  }, [task, task?.assigned_to, task?.project_id]);

  if (!task) return null;

  // 获取用户名首字母
  const getUserInitials = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-4">
      {/* 负责人显示（只读） */}
      <div>
        <Label className="text-sm text-gray-300 mb-2 block">任务负责人</Label>
        {loadingAssignee ? (
          <div className="text-sm text-gray-400">加载中...</div>
        ) : assigneeUser ? (
          <div className="flex items-center gap-3 p-2 rounded-lg bg-[#0f172a] border border-[#475569]">
            <Avatar className="h-8 w-8">
              <AvatarImage src={assigneeUser.avatar} alt={assigneeUser.name || ''} />
              <AvatarFallback className="bg-blue-600 text-white text-xs">
                {getUserInitials(assigneeUser.name || assigneeUser.email)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-medium text-white">
                {assigneeUser.name || assigneeUser.email}
              </p>
              {assigneeUser.name && (
                <p className="text-xs text-gray-400">{assigneeUser.email}</p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-[#0f172a] border border-[#475569] text-gray-400">
            <User className="h-4 w-4" />
            <span className="text-sm">未分配</span>
          </div>
        )}
      </div>

      {/* 日期信息 */}
      <div className="grid grid-cols-2 gap-4">
        <div className="flex items-center gap-2 text-sm">
          <Calendar className="h-4 w-4 text-gray-400" />
          <span className="text-gray-400">开始日期:</span>
          <span className="text-white">
            {task.start_date ? new Date(task.start_date).toLocaleDateString('zh-CN') : "未设置"}
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Calendar className="h-4 w-4 text-gray-400" />
          <span className="text-gray-400">截止日期:</span>
          <span className="text-white">
            {task.due_date ? new Date(task.due_date).toLocaleDateString('zh-CN') : "未设置"}
          </span>
        </div>
      </div>

      {/* 其他信息 */}
      {task.end_date && (
        <div className="flex items-center gap-2 text-sm">
          <Calendar className="h-4 w-4 text-gray-400" />
          <span className="text-gray-400">结束日期:</span>
          <span className="text-white">
            {new Date(task.end_date).toLocaleDateString('zh-CN')}
          </span>
        </div>
      )}
    </div>
  );
});
