/**
 * 甘特图时间轴缩放控制组件
 */

"use client"

import React from 'react'
import { Button } from '@/components/ui/button'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

export type ZoomLevel = 'day' | 'week' | 'month'

interface ZoomControlsProps {
  currentZoom: ZoomLevel
  onZoomChange: (zoom: ZoomLevel) => void
  className?: string
}

/**
 * 时间轴缩放控制按钮
 */
export function ZoomControls({ currentZoom, onZoomChange, className = '' }: ZoomControlsProps) {
  const zoomOptions: { level: ZoomLevel; label: string; icon: React.ReactNode }[] = [
    {
      level: 'day',
      label: '日视图',
      icon: <ZoomIn className="h-4 w-4" />,
    },
    {
      level: 'week',
      label: '周视图',
      icon: <div className="h-4 w-4 border-2 border-current rounded-sm" />,
    },
    {
      level: 'month',
      label: '月视图',
      icon: <ZoomOut className="h-4 w-4" />,
    },
  ]

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="text-sm text-slate-400 mr-2">缩放:</span>
      <TooltipProvider>
        {zoomOptions.map((option) => (
          <Tooltip key={option.level}>
            <TooltipTrigger asChild>
              <Button
                variant={currentZoom === option.level ? 'default' : 'ghost'}
                size="sm"
                onClick={() => onZoomChange(option.level)}
                className="h-8 px-3 text-slate-200 hover:text-slate-100 hover:bg-slate-700/50"
              >
                {option.icon}
                <span className="ml-2 text-xs">{option.label}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>切换到{option.label}</p>
            </TooltipContent>
          </Tooltip>
        ))}
      </TooltipProvider>
    </div>
  )
}

/**
 * 缩放级别配置
 */
export const ZOOM_CONFIGS: Record<ZoomLevel, { pixelsPerDay: number; taskBarHeight: number }> = {
  day: {
    pixelsPerDay: 40, // 每天40像素
    taskBarHeight: 20,
  },
  week: {
    pixelsPerDay: 10, // 每天10像素
    taskBarHeight: 16,
  },
  month: {
    pixelsPerDay: 3, // 每天3像素
    taskBarHeight: 12,
  },
}

/**
 * 获取缩放配置
 */
export function getZoomConfig(zoom: ZoomLevel) {
  return ZOOM_CONFIGS[zoom]
}

/**
 * 格式化缩放标签
 */
export function formatZoomLabel(zoom: ZoomLevel): string {
  switch (zoom) {
    case 'day':
      return '日'
    case 'week':
      return '周'
    case 'month':
      return '月'
    default:
      return '日'
  }
}
