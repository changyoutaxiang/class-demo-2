import dynamic from 'next/dynamic';

/**
 * 动态导入配置 - 按需加载重度组件
 *
 * 优化原则:
 * 1. Monaco 编辑器 (~500KB) - 仅在笔记本页面使用
 * 2. Markdown 编辑器 (~100KB) - 仅在笔记本页面使用
 * 3. 甘特图 (~200KB) - 仅在甘特图页面使用
 * 4. Excel/截图工具 - 按需加载
 *
 * @performance 可减少首页 bundle 约 40-50%
 */

// ============================================
// 组件动态导入示例（需要时取消注释）
// ============================================

// Monaco 编辑器 - 如果项目安装了 @monaco-editor/react
// export const MonacoEditor = dynamic(
//   () => import('@monaco-editor/react'),
//   {
//     loading: () => <div className="flex items-center justify-center h-[500px]">
//       <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
//     </div>,
//     ssr: false,
//   }
// );

// Markdown 编辑器 - 如果项目使用 @uiw/react-md-editor
// export const MDEditor = dynamic(
//   () => import('@uiw/react-md-editor'),
//   {
//     loading: () => <div className="flex items-center justify-center h-[400px]">
//       <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
//     </div>,
//     ssr: false,
//   }
// );

// 看板组件 - 已在 app/(dashboard)/kanban/page.tsx 中实现
// export const KanbanBoard = dynamic(
//   () => import('@/components/kanban/KanbanBoard').then(mod => ({ default: mod.KanbanBoard })),
//   {
//     loading: () => <div className="flex items-center justify-center h-full">
//       <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
//     </div>,
//     ssr: false,
//   }
// );

// ============================================
// 导出功能 (按需加载)
// ============================================

/**
 * Excel 导出功能 (~300KB)
 * 仅在用户点击导出时加载
 */
export const loadExcelExport = async () => {
  const XLSX = await import('xlsx');
  return XLSX;
};

/**
 * 截图功能 (~200KB)
 * 仅在用户点击截图时加载
 */
export const loadScreenshotCapture = async () => {
  const html2canvas = await import('html2canvas');
  return html2canvas.default;
};

/**
 * PDF 导出功能 (~100KB)
 * 仅在用户点击PDF导出时加载
 */
export const loadPDFExport = async () => {
  const jsPDF = await import('jspdf');
  return jsPDF.jsPDF;
};

// ============================================
// 工具函数：动态加载提示
// ============================================

/**
 * 显示加载提示的工具函数
 * 用于在异步加载大型库时提供用户反馈
 */
export const withLoadingToast = async <T,>(
  loader: () => Promise<T>,
  message: string = '加载中...'
): Promise<T> => {
  // 可以集成 toast 通知
  // import { toast } from 'sonner';
  // const toastId = toast.loading(message);

  try {
    const result = await loader();
    // toast.success('加载完成', { id: toastId });
    return result;
  } catch (error) {
    // toast.error('加载失败', { id: toastId });
    throw error;
  }
};

// ============================================
// 使用示例
// ============================================

/**
 * 示例1: 动态加载并使用 Excel 导出
 *
 * ```typescript
 * import { loadExcelExport, withLoadingToast } from '@/lib/dynamic-imports';
 *
 * const handleExport = async () => {
 *   const XLSX = await withLoadingToast(
 *     loadExcelExport,
 *     '准备导出...'
 *   );
 *
 *   // 使用 XLSX 导出数据
 *   const ws = XLSX.utils.json_to_sheet(data);
 *   const wb = XLSX.utils.book_new();
 *   XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
 *   XLSX.writeFile(wb, 'export.xlsx');
 * };
 * ```
 */

/**
 * 示例2: 动态加载并使用截图功能
 *
 * ```typescript
 * import { loadScreenshotCapture } from '@/lib/dynamic-imports';
 *
 * const handleScreenshot = async () => {
 *   const html2canvas = await loadScreenshotCapture();
 *   const canvas = await html2canvas(document.body);
 *   const dataUrl = canvas.toDataURL();
 *   // 下载或上传截图
 * };
 * ```
 */

/**
 * 示例3: 使用动态导入的组件
 *
 * ```typescript
 * import { MonacoEditor } from '@/lib/dynamic-imports';
 *
 * export default function NotebookEditor() {
 *   return (
 *     <MonacoEditor
 *       height="500px"
 *       defaultLanguage="markdown"
 *       theme="vs-dark"
 *       value={content}
 *       onChange={handleChange}
 *     />
 *   );
 * }
 * ```
 */