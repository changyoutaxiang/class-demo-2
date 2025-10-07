'use client';

import dynamic from 'next/dynamic';

// ========== 通用加载组件 ==========
// ✅ 简化加载组件，移除不存在的 Skeleton 导入
const LoadingSkeleton = ({ height = 200 }: { height?: number }) => (
  <div className="w-full animate-pulse">
    <div className="w-full bg-gray-700 rounded" style={{ height }} />
  </div>
);

// ========== 重型编辑器组件 ==========
export const MonacoEditor = dynamic(
  () => import('@monaco-editor/react'),
  {
    loading: () => <LoadingSkeleton height={500} />,
    ssr: false
  }
);

// ========== 图表组件按需加载 ==========
export const GanttChart = dynamic(
  () => import('gantt-task-react').then(mod => mod.Gantt),
  {
    loading: () => <LoadingSkeleton height={400} />,
    ssr: false
  }
);

// Recharts组件集合
export const LineChart = dynamic(
  () => import('recharts').then(mod => mod.LineChart),
  { loading: () => <LoadingSkeleton height={300} /> }
);

export const BarChart = dynamic(
  () => import('recharts').then(mod => mod.BarChart),
  { loading: () => <LoadingSkeleton height={300} /> }
);

export const PieChart = dynamic(
  () => import('recharts').then(mod => mod.PieChart),
  { loading: () => <LoadingSkeleton height={300} /> }
);

// ========== AI组件懒加载 ==========
export const SmartProjectCreator = dynamic(
  () => import('@/components/ai/SmartProjectCreator').then(mod => ({ default: mod.SmartProjectCreator })),  // ✅ Named export 转 default
  { loading: () => <LoadingSkeleton height={400} /> }
);

// ========== 文件处理组件 ==========
export const FileManager = dynamic(
  () => import('@/components/files/file-manager').then(mod => ({ default: mod.FileManager })),  // ✅ Named export 转 default
  { loading: () => <LoadingSkeleton height={600} /> }
);

// ========== 笔记本组件 ==========
export const NotebookHierarchyView = dynamic(
  () => import('@/components/notebook/NotebookHierarchyView').then(mod => ({ default: mod.NotebookHierarchyView })),  // ✅ Named export 转 default
  { loading: () => <LoadingSkeleton height={500} /> }
);

export const TemplateSelector = dynamic(
  () => import('@/components/notebook/template-selector').then(mod => ({ default: mod.TemplateSelector })),  // ✅ Named export 转 default
  { loading: () => <LoadingSkeleton height={300} /> }
);
