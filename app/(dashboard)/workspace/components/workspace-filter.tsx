"use client";

/**
 * 工作台用户过滤组件
 *
 * 功能：
 * - 在工作台页面提供用户过滤按钮
 * - 通过 Zustand store 管理过滤状态
 * - 客户端过滤,无需服务器重新渲染,响应速度 <100ms
 * - 使用 useTransition 提供平滑的过渡动画
 */

import { Button } from "@/components/ui/button";
import { Users, User, Loader2 } from "lucide-react";
import { useFilterStore } from "@/lib/stores/filter-store";
import { useTransition } from "react";

export function WorkspaceFilter() {
  const { showOnlyMyProjects, setShowOnlyMyProjects } = useFilterStore();
  const [isPending, startTransition] = useTransition();

  const handleToggle = () => {
    // 性能监控(仅开发环境)
    const startTime = performance.now();

    startTransition(() => {
      // 直接更新 store,触发客户端过滤
      setShowOnlyMyProjects(!showOnlyMyProjects);

      if (process.env.NODE_ENV === 'development') {
        const endTime = performance.now();
        const duration = (endTime - startTime).toFixed(2);
        console.log(`[性能] 工作台过滤切换耗时: ${duration}ms`);

        // 如果超过目标时间,输出警告
        if (parseFloat(duration) > 100) {
          console.warn(`[性能警告] 过滤切换耗时 ${duration}ms 超过目标 100ms`);
        }
      }
    });
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleToggle}
      disabled={isPending}
      className={`border-[#475569] ${
        showOnlyMyProjects
          ? "text-blue-400 bg-blue-500/10 hover:bg-blue-500/20"
          : "text-gray-300 hover:bg-[#475569]"
      } ${isPending ? 'opacity-70 cursor-wait' : ''}`}
      title={showOnlyMyProjects ? "显示全部项目" : "只显示我创建的项目"}
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
      ) : showOnlyMyProjects ? (
        <User className="h-4 w-4 mr-2" />
      ) : (
        <Users className="h-4 w-4 mr-2" />
      )}
      <span className="hidden md:inline">
        {showOnlyMyProjects ? "我创建的" : "全部项目"}
      </span>
    </Button>
  );
}
