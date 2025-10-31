/**
 * 团队成员卡片组件
 *
 * 显示项目团队成员列表、任务数和任务列表
 * 支持展开/折叠查看每个成员的具体任务
 */

'use client';

import { memo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Users, ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MemberTask {
  id: string;
  name: string;
  status: 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';
  priority: 'urgent' | 'high' | 'medium' | 'low';
}

interface TeamMember {
  userId: string;
  role: string;
  name: string;
  avatar?: string | null;
  taskCount: number;
  tasks: MemberTask[];
}

interface TeamMembersCardProps {
  members: TeamMember[];
  className?: string;
}

// 角色映射
const ROLE_MAP: Record<string, string> = {
  owner: '负责人',
  member: '成员',
  viewer: '观察者',
};

// 任务状态样式配置（支持 6 种状态）
const TASK_STATUS_CONFIG = {
  planning: {
    label: '规划中',
    className: 'bg-slate-500/10 text-slate-400 border-slate-400/30',
  },
  todo: {
    label: '待办',
    className: 'bg-yellow-500/10 text-yellow-400 border-yellow-400/30',
  },
  in_progress: {
    label: '进行中',
    className: 'bg-blue-500/10 text-blue-400 border-blue-400/30',
  },
  done: {
    label: '已完成',
    className: 'bg-green-500/10 text-green-400 border-green-400/30',
  },
  blocked: {
    label: '受阻',
    className: 'bg-red-500/10 text-red-400 border-red-400/30',
  },
  pending: {
    label: '待定',
    className: 'bg-purple-500/10 text-purple-400 border-purple-400/30',
  },
} as const;

// 优先级样式配置（同时定义文本色和背景色）
const PRIORITY_CONFIG = {
  urgent: {
    textColor: 'text-red-400',
    dotColor: 'bg-red-400',
  },
  high: {
    textColor: 'text-orange-400',
    dotColor: 'bg-orange-400',
  },
  medium: {
    textColor: 'text-blue-400',
    dotColor: 'bg-blue-400',
  },
  low: {
    textColor: 'text-slate-400',
    dotColor: 'bg-slate-400',
  },
} as const;

/**
 * 团队成员卡片
 */
export const TeamMembersCard = memo(function TeamMembersCard({
  members,
  className,
}: TeamMembersCardProps) {
  // 展开状态：记录每个成员的展开/折叠状态
  const [expandedMembers, setExpandedMembers] = useState<Set<string>>(new Set());

  // 切换展开/折叠
  const toggleMember = (userId: string) => {
    setExpandedMembers((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  };

  if (!members || members.length === 0) {
    return (
      <Card className={cn('bg-gradient-to-br from-card to-purple-500/5', className)}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-purple-300">
            <Users className="h-5 w-5" />
            团队成员
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-400">暂无团队成员</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('bg-gradient-to-br from-card to-purple-500/5', className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-purple-300">
          <Users className="h-5 w-5" />
          团队成员
          <Badge variant="secondary" className="ml-auto">
            {members.length}
          </Badge>
        </CardTitle>
      </CardHeader>

      <CardContent>
        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
          {members.slice(0, 6).map((member) => {
            const isExpanded = expandedMembers.has(member.userId);
            const hasTasks = member.tasks.length > 0;

            return (
              <div
                key={member.userId}
                className="rounded-lg bg-white/5 overflow-hidden transition hover:bg-white/10"
              >
                {/* 成员基础信息 */}
                <div className="flex items-center gap-3 p-2">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={member.avatar || undefined} alt={member.name} />
                    <AvatarFallback className="text-xs">
                      {member.name.slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-slate-200 truncate">
                      {member.name}
                    </div>
                    <div className="text-xs text-slate-400">
                      {ROLE_MAP[member.role] || member.role}
                    </div>
                  </div>

                  <Badge variant="outline" className="border-purple-400/40 text-purple-300">
                    {member.taskCount} 任务
                  </Badge>

                  {/* 展开/折叠按钮（只有有任务时才显示） */}
                  {hasTasks && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 text-slate-400 hover:text-slate-200"
                      onClick={() => toggleMember(member.userId)}
                      aria-label={isExpanded ? '折叠任务列表' : '展开任务列表'}
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </Button>
                  )}
                </div>

                {/* 任务列表（展开时显示） */}
                {isExpanded && hasTasks && (
                  <div className="px-2 pb-2 space-y-1">
                    {member.tasks.map((task) => {
                      const statusConfig = TASK_STATUS_CONFIG[task.status];
                      const priorityConfig = PRIORITY_CONFIG[task.priority];

                      return (
                        <div
                          key={task.id}
                          className="flex items-center gap-2 pl-11 pr-2 py-1.5 text-xs rounded bg-slate-800/50"
                        >
                          {/* 优先级指示器（彩色圆点） */}
                          <div
                            className={cn('h-1.5 w-1.5 rounded-full flex-shrink-0', priorityConfig.dotColor)}
                            aria-label={`优先级: ${task.priority}`}
                          />

                          {/* 任务名称 */}
                          <span className="flex-1 truncate text-slate-300">
                            {task.name}
                          </span>

                          {/* 任务状态徽章 */}
                          <Badge
                            variant="outline"
                            className={cn('text-xs border', statusConfig.className)}
                          >
                            {statusConfig.label}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {members.length > 6 && (
            <div className="text-xs text-center text-slate-500 pt-2">
              还有 {members.length - 6} 位成员…
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
});

TeamMembersCard.displayName = 'TeamMembersCard';

export default TeamMembersCard;
