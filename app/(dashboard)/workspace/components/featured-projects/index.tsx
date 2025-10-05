/**
 * 重点项目模块 (Server Component)
 *
 * 职责：
 * - 展示用户标记的重点项目（最多6个）
 * - 提供项目概览信息：进度、任务统计、状态
 * - 支持快速跳转到项目详情
 *
 * 选择 Server Component 的原因：
 * - 纯展示组件，无客户端交互
 * - 数据已在 page.tsx 中获取
 * - 减少客户端 JavaScript 包大小
 */

import Link from 'next/link';
import { ProjectCard } from './project-card';
import type { FeaturedProject } from '@/types/workspace';

interface FeaturedProjectsProps {
  initialData: FeaturedProject[];
}

export function FeaturedProjects({ initialData }: FeaturedProjectsProps) {
  // 空状态处理
  if (!initialData || initialData.length === 0) {
    return (
      <section
        className="bg-[#1e293b] border border-[#475569] rounded-lg p-8"
        aria-labelledby="featured-projects-title"
      >
        <h2
          id="featured-projects-title"
          className="text-xl font-semibold text-white mb-4 flex items-center gap-2"
        >
          ⚡ 重点项目
        </h2>

        <div className="text-center py-12">
          <div className="text-6xl mb-4">📌</div>
          <p className="text-gray-400 mb-2">还没有设置重点项目</p>
          <p className="text-sm text-gray-500 mb-6">
            在项目列表中标记重要项目，它们会出现在这里
          </p>
          <Link
            href="/projects"
            className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            前往项目列表
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section
      className="bg-[#1e293b] border border-[#475569] rounded-lg p-6"
      aria-labelledby="featured-projects-title"
    >
      {/* 模块标题 */}
      <div className="flex items-center justify-between mb-6">
        <h2
          id="featured-projects-title"
          className="text-xl font-semibold text-white flex items-center gap-2"
        >
          ⚡ 重点项目
          <span className="text-sm text-gray-400 font-normal">
            ({initialData.length} 个)
          </span>
        </h2>

        <Link
          href="/projects"
          className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
        >
          查看全部 →
        </Link>
      </div>

      {/* 项目网格 */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {initialData.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>

      {/* 提示：最多6个 */}
      {initialData.length === 6 && (
        <p className="text-xs text-gray-500 text-center mt-4">
          最多显示 6 个重点项目
        </p>
      )}
    </section>
  );
}
