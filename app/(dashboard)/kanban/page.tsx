"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { KanbanLoadingSkeleton } from "@/components/common/LoadingSkeletons";

// 动态导入看板组件，提升初始加载性能
const DynamicKanbanBoard = dynamic(
  () => import("@/components/kanban/KanbanBoard").then((mod) => mod.KanbanBoard),
  {
    loading: () => <KanbanLoadingSkeleton />,
    ssr: false // 看板组件不需要服务端渲染
  }
);

// 使用useSearchParams的包装组件
function KanbanPageWrapper() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('projectId');

  return <DynamicKanbanBoard projectId={projectId} searchParams={searchParams} />;
}


// 主页面组件
export default function KanbanPage() {
  return (
    <Suspense fallback={<KanbanLoadingSkeleton />}>
      <KanbanPageWrapper />
    </Suspense>
  );
}