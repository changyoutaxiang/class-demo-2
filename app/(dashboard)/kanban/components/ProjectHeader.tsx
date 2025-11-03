/**
 * 项目标题组件（母元素）
 *
 * 在看板页面顶部居中显示项目名称和渐变分割线
 * 独立于下方的三栏信息卡片
 * "无边泳池"设计 - 无边框，开放式布局
 */

'use client';

import { memo } from 'react';
import { cn } from '@/lib/utils';

interface ProjectHeaderProps {
  projectName: string;
  className?: string;
}

/**
 * 项目标题（无边框）
 *
 * 特点：
 * - 全宽居中显示
 * - 大标题 + 渐变分割线
 * - 无边框"无边泳池"效果
 * - 复用 project-card-neo 的设计语言
 */
export const ProjectHeader = memo(function ProjectHeader({
  projectName,
  className,
}: ProjectHeaderProps) {
  return (
    <div className={cn('py-3', className)}>
      {/* 项目名称居中 + 渐变分割线 */}
      <div className="space-y-3">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-white">
            {projectName}
          </h1>
        </div>

        {/* 渐变分割线 */}
        <div className="h-px bg-gradient-to-r from-transparent via-sky-400/30 to-transparent" />
      </div>
    </div>
  );
});
