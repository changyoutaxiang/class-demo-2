/**
 * 文档区卡片组件
 *
 * 显示四个文档类型的快捷入口
 * 位于看板页面右上角的第三列
 * 复用 DocumentsCard 的便签纸风格
 */

'use client';

import { memo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { FileText, TrendingUp, Target, Gem } from 'lucide-react';
import { cn } from '@/lib/utils';

interface KeyInfoCardProps {
  className?: string;
}

// 便签纸样式常量（统一管理，避免重复）
const STICKY_NOTE_STYLES = {
  // 便签纸样式：淡黄色
  base: 'bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200/40 border-dashed',
  // 文字颜色（深色主题下使用）
  textColor: 'text-slate-700',
} as const;

// 四个固定坑位配置 - 便签纸风格
const DOCUMENT_SLOTS = [
  {
    id: 'background' as const,
    label: '背景',
    icon: FileText,
  },
  {
    id: 'process' as const,
    label: '进程',
    icon: TrendingUp,
  },
  {
    id: 'decision' as const,
    label: '决策',
    icon: Target,
  },
  {
    id: 'value' as const,
    label: '价值',
    icon: Gem,
  },
] as const;

/**
 * 文档区卡片
 */
export const KeyInfoCard = memo(function KeyInfoCard({
  className,
}: KeyInfoCardProps) {
  return (
    <Card
      className={cn(
        'bg-gradient-to-br from-card to-secondary/20 border-white/10',
        className
      )}
    >
      <CardContent className="p-6">
        <div className="grid grid-cols-2 gap-3">
          {DOCUMENT_SLOTS.map((slot) => {
            const Icon = slot.icon;

            return (
              <div
                key={slot.id}
                className={cn(
                  'flex flex-col items-center justify-center gap-2 rounded-md border-2 px-3 py-4 text-xs transition-all duration-200',
                  STICKY_NOTE_STYLES.base
                )}
              >
                {/* 便签纸图标 */}
                <Icon className="h-6 w-6 text-slate-400" />

                {/* 便签纸标签 */}
                <div className="font-semibold text-sm text-slate-500">
                  {slot.label}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
});

KeyInfoCard.displayName = 'KeyInfoCard';

export default KeyInfoCard;
