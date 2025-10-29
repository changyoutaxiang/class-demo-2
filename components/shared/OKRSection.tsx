'use client'

/**
 * OKR Section 组件
 * 显示项目的 Objective 和 Key Results
 * 支持点击切换 Key Result 的达成状态（奖杯互动效果）
 *
 * 提取自 components/projects/project-card-neo/index.tsx
 */

import { memo } from 'react'
import { Target, Trophy, Circle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ProjectKeyResult } from '@/types'

// ============ 类型定义 ============

interface OKRSectionProps {
  objective?: string | null
  results: ProjectKeyResult[]
  onToggleAchieved?: (krId: string, isAchieved: boolean) => void
  className?: string
}

interface SectionProps {
  children: React.ReactNode
  className?: string
}

// ============ Section 容器组件 ============

const Section = ({ children, className }: SectionProps) => (
  <div
    className={cn(
      "rounded-xl bg-white/[0.03] px-4 py-3 backdrop-blur-sm",
      className
    )}
  >
    {children}
  </div>
)

// ============ OKR Section 主组件 ============

export const OKRSection = memo(function OKRSection({
  objective,
  results,
  onToggleAchieved,
  className,
}: OKRSectionProps) {
  // 判断目标是否有效
  const hasObjective = Boolean(objective && objective.trim())

  // 判断关键结果是否有效（运行时类型检查）
  const hasKeyResults = Array.isArray(results) && results.length > 0

  // 判断是否有任何 OKR 内容
  const hasAnyOKRContent = hasObjective || hasKeyResults

  // 如果 OKR 内容完全为空，则不显示整个区域
  if (!hasAnyOKRContent) {
    return null
  }

  // 键盘和鼠标事件处理函数
  const handleKeyResultToggle = (
    e: React.MouseEvent | React.KeyboardEvent,
    krId: string,
    currentAchieved: boolean
  ) => {
    if (!onToggleAchieved) return

    // 如果是键盘事件，只响应 Enter 和 Space
    if ('key' in e && !['Enter', ' '].includes(e.key)) return

    e.stopPropagation()
    e.preventDefault() // 防止 Space 触发页面滚动
    onToggleAchieved(krId, !currentAchieved)
  }

  return (
    <Section className={cn("space-y-2 bg-red-500/5", className)}>
      {/* 标题行：🎯 目标 */}
      <div className="flex items-center gap-2 text-red-300">
        <Target className="h-4 w-4 flex-shrink-0" />
        <span className="text-sm font-medium">目标</span>
      </div>

      {/* 目标内容 */}
      <p className="text-sm font-medium text-slate-100 leading-relaxed pl-6">
        {hasObjective ? objective : "暂无目标（请设置项目 OKR）"}
      </p>

      {/* 关键结果列表 */}
      <div className="space-y-1.5 pl-6">
        {hasKeyResults ? (
          results.slice(0, 3).map((kr, index) => {
            const isAchieved = kr.isAchieved || false
            const krId = kr.id || `kr-${index}`
            const hasValidId = Boolean(kr.id)

            return (
              <div
                key={krId}
                role={onToggleAchieved && hasValidId ? "button" : undefined}
                tabIndex={onToggleAchieved && hasValidId ? 0 : undefined}
                aria-label={
                  onToggleAchieved && hasValidId
                    ? `${kr.title}，${isAchieved ? '已达成' : '未达成'}，点击切换状态`
                    : undefined
                }
                aria-pressed={onToggleAchieved && hasValidId ? isAchieved : undefined}
                className={cn(
                  "group flex items-center gap-2 text-sm rounded-lg px-2 py-1.5 -mx-2 transition-all duration-300",
                  isAchieved
                    ? "bg-gradient-to-r from-amber-500/20 via-yellow-500/20 to-amber-500/20 shadow-[0_0_15px_rgba(251,191,36,0.3)]"
                    : "hover:bg-white/5",
                  onToggleAchieved && hasValidId && "cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:ring-offset-2 focus:ring-offset-slate-900"
                )}
                onClick={(e) => {
                  if (hasValidId) {
                    handleKeyResultToggle(e, kr.id!, isAchieved)
                  }
                }}
                onKeyDown={(e) => {
                  if (hasValidId) {
                    handleKeyResultToggle(e, kr.id!, isAchieved)
                  }
                }}
              >
                {/* 复选框图标 */}
                {isAchieved ? (
                  <Trophy className="h-4 w-4 flex-shrink-0 text-amber-400 animate-pulse" />
                ) : (
                  <Circle className="h-4 w-4 flex-shrink-0 text-slate-500 group-hover:text-slate-400 transition-colors" />
                )}

                {/* 关键结果文字 */}
                <span className={cn(
                  "leading-relaxed transition-colors",
                  isAchieved ? "text-amber-200 font-medium" : "text-slate-300"
                )}>
                  {kr.title}
                  {kr.metric && kr.target !== undefined && (
                    <span className={cn(
                      "ml-2 text-xs",
                      isAchieved ? "text-amber-300/80" : "text-slate-400"
                    )}>
                      {kr.current ?? 0}/{kr.target}
                    </span>
                  )}
                </span>
              </div>
            )
          })
        ) : (
          <p className="text-sm text-slate-500">尚未设置关键结果</p>
        )}
      </div>
    </Section>
  )
})
