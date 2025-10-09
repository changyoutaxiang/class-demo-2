"use client";

/**
 * 工作台用户过滤组件
 *
 * 功能：
 * - 在工作台页面提供用户过滤按钮
 * - 通过 URL 参数控制过滤状态（因为工作台是 Server Component）
 * - 同步 Zustand store 和 URL 参数
 */

import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Users, User } from "lucide-react";
import { useEffect } from "react";
import { useFilterStore } from "@/lib/stores/filter-store";

export function WorkspaceFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showOnlyMyProjects, setShowOnlyMyProjects } = useFilterStore();

  // 从 URL 读取过滤状态
  const filterFromUrl = searchParams.get("filterByCreator") === "true";

  // 同步 URL 状态到 store
  useEffect(() => {
    if (filterFromUrl !== showOnlyMyProjects) {
      setShowOnlyMyProjects(filterFromUrl);
    }
  }, [filterFromUrl, showOnlyMyProjects, setShowOnlyMyProjects]);

  const handleToggle = () => {
    const newValue = !showOnlyMyProjects;
    setShowOnlyMyProjects(newValue);

    // 更新 URL 参数
    const params = new URLSearchParams(searchParams.toString());
    if (newValue) {
      params.set("filterByCreator", "true");
    } else {
      params.delete("filterByCreator");
    }

    // 导航到新 URL（会触发服务器重新渲染）
    const queryString = params.toString();
    router.push(queryString ? `/workspace?${queryString}` : '/workspace');
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleToggle}
      className={`border-[#475569] ${
        showOnlyMyProjects
          ? "text-blue-400 bg-blue-500/10 hover:bg-blue-500/20"
          : "text-gray-300 hover:bg-[#475569]"
      }`}
      title={showOnlyMyProjects ? "显示全部项目" : "只显示我创建的项目"}
    >
      {showOnlyMyProjects ? (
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
