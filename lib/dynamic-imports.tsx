'use client';

/**
 * 动态导入工具集中管理
 *
 * 📌 添加新组件/库的标准:
 * 1. 体积 > 50KB (压缩后)
 * 2. 非首屏必需功能
 * 3. 低频使用场景 (如导出、截图等)
 *
 * 📌 命名规范:
 * - 与原始库/组件名保持一致
 * - 导出时使用具名导出 (便于 tree-shaking)
 *
 * 📌 使用方法:
 * ```typescript
 * import { loadExcelExport } from '@/lib/dynamic-imports';
 *
 * // 在组件中使用
 * const ExcelJS = await loadExcelExport();
 * // 使用 ExcelJS 导出数据
 * ```
 *
 * 📊 当前工具列表:
 * - loadExcelExport: ~250KB (Excel 导出功能)
 * - loadScreenshotCapture: ~200KB (截图功能)
 * - loadPDFExport: ~100KB (PDF 导出功能)
 *
 * 📈 性能收益:
 * - 首屏 bundle 不包含导出相关库
 * - 按需加载,用户仅在使用时加载对应功能
 *
 * @performance 减少首页 bundle 约 550KB
 * @see {@link https://nextjs.org/docs/app/building-your-application/optimizing/lazy-loading}
 *
 * 最后更新: 2025-10-16
 */

import dynamic from 'next/dynamic';

// ============================================
// 导出功能 (按需加载)
// ============================================

/**
 * Excel 导出功能 - ExcelJS (~250KB)
 * 仅在用户点击导出时加载
 *
 * ExcelJS特性:
 * - 更好的TypeScript支持
 * - 丰富的Excel格式控制(样式、公式、图表)
 * - 更现代的API设计
 * - 支持流式写入大文件
 */
export const loadExcelExport = async () => {
  try {
    const ExcelJS = await import('exceljs');

    if (!ExcelJS.default) {
      throw new Error('ExcelJS模块加载成功但缺少默认导出');
    }

    return ExcelJS.default;
  } catch (error) {
    console.error('❌ 加载ExcelJS失败:', error);

    // 提供用户友好的错误信息
    const errorMessage = error instanceof Error
      ? `Excel导出功能加载失败: ${error.message}`
      : '无法加载Excel导出功能，请检查网络连接或刷新页面重试';

    throw new Error(errorMessage);
  }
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
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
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
 *   const ExcelJS = await withLoadingToast(
 *     loadExcelExport,
 *     '准备导出...'
 *   );
 *
 *   // 使用 ExcelJS 导出数据
 *   const workbook = new ExcelJS.Workbook();
 *   const worksheet = workbook.addWorksheet('Sheet1');
 *
 *   // 添加表头
 *   worksheet.columns = [
 *     { header: 'ID', key: 'id', width: 10 },
 *     { header: 'Name', key: 'name', width: 30 }
 *   ];
 *
 *   // 添加数据
 *   worksheet.addRows(data);
 *
 *   // 导出文件
 *   const buffer = await workbook.xlsx.writeBuffer();
 *   const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
 *   const url = URL.createObjectURL(blob);
 *   const a = document.createElement('a');
 *   a.href = url;
 *   a.download = 'export.xlsx';
 *   a.click();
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
 * 示例3: 结合 toast 通知使用
 *
 * ```typescript
 * import { loadPDFExport, withLoadingToast } from '@/lib/dynamic-imports';
 * import { toast } from 'sonner';
 *
 * const handlePDFExport = async () => {
 *   try {
 *     const jsPDF = await withLoadingToast(
 *       loadPDFExport,
 *       '准备导出 PDF...'
 *     );
 *
 *     const doc = new jsPDF();
 *     doc.text('Hello World', 10, 10);
 *     doc.save('document.pdf');
 *
 *     toast.success('PDF 导出成功');
 *   } catch (error) {
 *     toast.error('PDF 导出失败');
 *   }
 * };
 * ```
 */