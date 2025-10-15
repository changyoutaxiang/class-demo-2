'use client'

/**
 * 团队协作模块
 * 显示总成员数、平均利用率、关键角色和成员列表
 */

import { Users, TrendingUp, User, AlertCircle } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import type { SandboxTeam, SandboxTeamMember } from '@/types/project-sandbox'

interface TeamSectionProps {
  data: SandboxTeam
}

export function TeamSection({ data }: TeamSectionProps) {
  // 空状态
  if (data.totalMembers === 0) {
    return (
      <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
          <Users className="h-5 w-5" />
          团队协作
        </h3>
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <Users className="mb-3 h-10 w-10 text-slate-600" />
          <p className="text-sm text-slate-400">暂无团队成员</p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
      <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
        <Users className="h-5 w-5" />
        团队协作
      </h3>

      {/* 团队概览 */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-white/5 bg-white/5 p-3">
          <div className="mb-1 flex items-center gap-2">
            <Users className="h-4 w-4 text-blue-400" />
            <span className="text-xs text-slate-400">总成员</span>
          </div>
          <p className="text-2xl font-bold text-white">{data.totalMembers}</p>
        </div>
        <div className="rounded-lg border border-white/5 bg-white/5 p-3">
          <div className="mb-1 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-green-400" />
            <span className="text-xs text-slate-400">平均利用率</span>
          </div>
          <p className="text-2xl font-bold text-white">{data.averageUtilization}%</p>
        </div>
      </div>

      {/* 关键角色 */}
      {data.keyRoles.length > 0 && (
        <div className="mb-4 rounded-lg border border-purple-500/20 bg-purple-500/10 p-3">
          <p className="text-xs font-medium text-purple-400">关键角色</p>
          <p className="mt-1 text-sm text-white">{data.keyRoles.join(' · ')}</p>
        </div>
      )}

      {/* 成员列表 */}
      <div className="space-y-2">
        {data.members.map((member) => (
          <MemberCard key={member.id} member={member} />
        ))}
      </div>
    </Card>
  )
}

// 成员卡片
function MemberCard({ member }: { member: SandboxTeamMember }) {
  const statusConfig = {
    available: {
      color: 'text-green-400',
      bg: 'border-green-500/20 bg-green-500/5',
      label: '空闲',
    },
    busy: {
      color: 'text-yellow-400',
      bg: 'border-yellow-500/20 bg-yellow-500/5',
      label: '繁忙',
    },
    overloaded: {
      color: 'text-red-400',
      bg: 'border-red-500/20 bg-red-500/5',
      label: '过载',
    },
  }

  const config = statusConfig[member.status]

  return (
    <div
      className={`rounded-lg border p-3 transition-all hover:scale-[1.01] ${config.bg}`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Avatar className="h-8 w-8">
            <AvatarImage src={member.avatarUrl || undefined} alt={member.name} />
            <AvatarFallback className="bg-slate-700 text-xs">
              {member.name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="text-sm font-medium text-white">{member.name}</p>
            <p className="text-xs text-slate-500">
              {member.role}
              {member.department && ` · ${member.department}`}
            </p>
          </div>
        </div>
        {member.status !== 'available' && (
          <AlertCircle className={`h-4 w-4 flex-shrink-0 ${config.color}`} />
        )}
      </div>

      {/* 工时和利用率 */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">
            工时: {member.actualHours}h / {member.allocatedHours}h
          </span>
          <span className={`font-semibold ${config.color}`}>{member.utilization}%</span>
        </div>
        <Progress value={Math.min(member.utilization, 100)} className="h-1" />
      </div>
    </div>
  )
}
