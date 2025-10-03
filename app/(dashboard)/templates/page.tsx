'use client';

import { TemplateManager } from '@/components/template/template-manager';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function TemplatesPage() {
  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-white">项目模板</h2>
          <p className="text-gray-400 mt-1">
            使用预设模板快速创建项目，或创建自定义模板以供重复使用
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/projects" prefetch={false}>
            <Button variant="outline" className="border-[#475569] text-gray-300">
              <ArrowLeft className="h-4 w-4 mr-2" />
              返回项目列表
            </Button>
          </Link>
        </div>
      </div>

      {/* 模板管理器 */}
      <TemplateManager />
    </div>
  );
}