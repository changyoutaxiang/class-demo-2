'use client';

import { useEffect } from 'react';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * 项目模板页面重定向
 *
 * 此页面用于处理旧的 /templates 路径访问
 * 功能已整合到 /projects 页面的"从模板创建项目"功能中
 *
 * 行为:
 * 1. 显示友好的迁移提示信息
 * 2. 3秒后自动跳转到 /projects
 * 3. 提供手动跳转按钮
 * 4. 包含错误回退机制(Next.js路由 -> 原生导航)
 */
export default function TemplatesPage() {
  const router = useRouter();

  useEffect(() => {
    // 3秒后自动跳转
    const timer = setTimeout(() => {
      try {
        router.push('/projects');
      } catch (error) {
        // 如果 Next.js 路由失败,使用原生导航作为回退
        console.error('路由跳转失败,使用原生导航:', error);
        window.location.href = '/projects';
      }
    }, 3000);

    return () => clearTimeout(timer);
  }, [router]);

  // 手动跳转处理(带错误处理)
  const handleManualRedirect = () => {
    try {
      router.push('/projects');
    } catch (error) {
      console.error('路由跳转失败,使用原生导航:', error);
      window.location.href = '/projects';
    }
  };

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="max-w-md bg-[#1e293b] border-[#3b82f6]/20">
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <Info className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold mb-2 text-white">页面已迁移</h3>
              <p className="text-sm text-gray-400 mb-4">
                项目模板功能已整合到项目管理页面中,即将自动跳转...
              </p>
              <Button
                onClick={handleManualRedirect}
                variant="outline"
                size="sm"
                className="border-[#3b82f6]/30 text-blue-400 hover:bg-[#3b82f6]/10"
              >
                立即跳转 →
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
