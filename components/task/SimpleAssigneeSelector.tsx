"use client";

import { useState, useEffect, useMemo } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { X, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface SimpleAssigneeSelectorProps {
  projectId: string;
  assignedTo?: string | null;
  onChange: (userId: string | null) => void;
  className?: string;
}

interface ProjectMember {
  user_id: string;
  user: {
    id: string;
    email: string;
    name?: string;
    avatar?: string;
  };
}

export function SimpleAssigneeSelector({
  projectId,
  assignedTo,
  onChange,
  className,
}: SimpleAssigneeSelectorProps) {
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 获取项目成员列表
  useEffect(() => {
    const fetchMembers = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/project-members?project_id=${projectId}`);
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: '未知错误' }));
          throw new Error(errorData.error || `HTTP ${response.status}`);
        }

        const data = await response.json();
        setMembers(data.members || []);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : '获取项目成员失败';
        console.error('获取项目成员失败:', error);
        setError(errorMsg);
        toast.error(`加载项目成员失败: ${errorMsg}`);
      } finally {
        setLoading(false);
      }
    };

    if (projectId) {
      fetchMembers();
    }
  }, [projectId]);

  // 获取当前负责人信息
  const currentAssignee = useMemo(() => {
    if (!assignedTo) return null;
    return members.find((m) => m.user_id === assignedTo)?.user;
  }, [assignedTo, members]);

  // 获取用户名首字母
  const getUserInitials = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  // 处理选择变更
  const handleValueChange = (value: string) => {
    onChange(value === 'none' ? null : value);
  };

  return (
    <div className={cn('space-y-2', className)}>
      {/* 错误提示 */}
      {error && (
        <div className="text-sm text-red-400 bg-red-950/20 p-2 rounded border border-red-900">
          ⚠️ {error}
        </div>
      )}

      {/* 当前负责人显示 */}
      {currentAssignee && (
        <div className="flex items-center justify-between p-2 rounded-lg bg-[#0f172a] border border-[#475569]">
          <div className="flex items-center gap-3">
            <Avatar className="h-8 w-8">
              {currentAssignee.avatar?.trim() && (
                <AvatarImage src={currentAssignee.avatar} alt={currentAssignee.name || ''} />
              )}
              <AvatarFallback className="bg-blue-600 text-white text-xs">
                {getUserInitials(currentAssignee.name || currentAssignee.email)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-medium text-white">
                {currentAssignee.name || currentAssignee.email}
              </p>
              {currentAssignee.name && (
                <p className="text-xs text-gray-400">{currentAssignee.email}</p>
              )}
            </div>
          </div>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-gray-400 hover:text-red-400 hover:bg-red-950/20"
            onClick={() => onChange(null)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* 负责人选择器 */}
      <Select
        value={assignedTo || 'none'}
        onValueChange={handleValueChange}
        disabled={loading}
      >
        <SelectTrigger className="bg-[#0f172a] border-[#475569] text-white">
          <SelectValue placeholder={loading ? "加载中..." : "选择负责人"} />
        </SelectTrigger>
        <SelectContent className="bg-[#1e293b] border-[#475569]">
          <SelectItem value="none">
            <div className="flex items-center gap-2 text-gray-400">
              <User className="h-4 w-4" />
              <span>无负责人</span>
            </div>
          </SelectItem>
          {members.map((member) => {
            const userName = member.user?.name || member.user?.email || '未知用户';
            const avatarUrl = member.user?.avatar?.trim() || undefined; // 空字符串转为 undefined
            return (
              <SelectItem key={member.user_id} value={member.user_id}>
                <div className="flex items-center gap-2">
                  <Avatar className="h-6 w-6">
                    {avatarUrl && <AvatarImage src={avatarUrl} alt={userName} />}
                    <AvatarFallback className="bg-blue-600 text-white text-xs">
                      {getUserInitials(userName)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-white">{userName}</span>
                </div>
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}
