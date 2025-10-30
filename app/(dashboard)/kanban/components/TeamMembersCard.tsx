/**
 * 团队成员卡片组件
 *
 * 显示项目团队成员列表和任务数
 */

'use client';

import { memo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Users } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TeamMember {
  userId: string;
  role: string;
  name: string;
  avatar?: string | null;
  taskCount?: number;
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

/**
 * 团队成员卡片
 */
export const TeamMembersCard = memo(function TeamMembersCard({
  members,
  className,
}: TeamMembersCardProps) {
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
        <div className="space-y-2">
          {members.slice(0, 6).map((member) => (
            <div
              key={member.userId}
              className="flex items-center gap-3 rounded-lg bg-white/5 p-2 transition hover:bg-white/10"
            >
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

              {typeof member.taskCount === 'number' && (
                <Badge variant="outline" className="border-purple-400/40 text-purple-300">
                  {member.taskCount} 任务
                </Badge>
              )}
            </div>
          ))}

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
