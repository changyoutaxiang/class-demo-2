import { ReactNode } from 'react';
import { Card } from '@/components/ui/card';

/**
 * AI项目拆解助手 - 左右分栏布局组件
 *
 * 特点:
 * - 左侧40%用于输入和对话
 * - 右侧60%用于结果预览
 * - 响应式设计(小屏幕垂直堆叠)
 */

interface PlannerLayoutProps {
  leftPanel: ReactNode;
  rightPanel: ReactNode;
}

export function PlannerLayout({ leftPanel, rightPanel }: PlannerLayoutProps) {
  return (
    <div className="h-full flex flex-col lg:flex-row gap-4">
      {/* 左侧面板 - 输入区 */}
      <div className="flex-1 lg:w-[40%] min-h-0">
        <Card className="h-full bg-[#1e293b]/80 backdrop-blur border-gray-700 overflow-hidden flex flex-col">
          {leftPanel}
        </Card>
      </div>

      {/* 右侧面板 - 预览区 */}
      <div className="flex-1 lg:w-[60%] min-h-0">
        <Card className="h-full bg-[#1e293b]/80 backdrop-blur border-gray-700 overflow-hidden flex flex-col">
          {rightPanel}
        </Card>
      </div>
    </div>
  );
}
