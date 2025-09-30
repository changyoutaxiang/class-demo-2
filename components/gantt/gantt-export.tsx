"use client";

import { Task as GanttTask } from "gantt-task-react";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
// ✅ 动态导入 - 按需加载重度库
import {
  loadExcelExport,
  loadPDFExport,
  loadScreenshotCapture,
} from "@/lib/dynamic-imports";

export interface ExportOptions {
  format: "excel" | "pdf" | "image";
  includeSubtasks: boolean;
  includeDependencies: boolean;
}

export class GanttExporter {
  static async exportToExcel(
    tasks: GanttTask[],
    options: ExportOptions
  ): Promise<void> {
    // ✅ 动态加载 Excel 库
    const XLSX = await loadExcelExport();
    const workbook = XLSX.utils.book_new();

    // 准备数据
    const data = tasks.map((task) => ({
      任务名称: task.name,
      开始时间: format(task.start, "yyyy-MM-dd", { locale: zhCN }),
      结束时间: format(task.end, "yyyy-MM-dd", { locale: zhCN }),
      进度: `${task.progress}%`,
      类型: this.getTaskTypeLabel(task.type),
      状态: task.isDisabled ? "已禁用" : "正常",
      依赖任务: options.includeDependencies
        ? task.dependencies?.join(", ") || ""
        : "",
    }));

    // 创建工作表
    const worksheet = XLSX.utils.json_to_sheet(data);

    // 设置列宽
    const columnWidths = [
      { wch: 30 }, // 任务名称
      { wch: 15 }, // 开始时间
      { wch: 15 }, // 结束时间
      { wch: 10 }, // 进度
      { wch: 10 }, // 类型
      { wch: 10 }, // 状态
      { wch: 20 }, // 依赖任务
    ];
    worksheet["!cols"] = columnWidths;

    // 添加到工作簿
    XLSX.utils.book_append_sheet(workbook, worksheet, "甘特图数据");

    // 下载文件
    const fileName = `gantt_export_${format(new Date(), "yyyyMMdd_HHmmss")}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  }

  static async exportToPDF(
    ganttElement: HTMLElement,
    tasks: GanttTask[]
  ): Promise<void> {
    try {
      // ✅ 动态加载截图和PDF库
      const html2canvas = await loadScreenshotCapture();
      const jsPDF = await loadPDFExport();

      // 捕获甘特图为画布
      const canvas = await html2canvas(ganttElement, {
        scale: 2,
        backgroundColor: "#0f172a",
        logging: false,
      });

      // 创建PDF
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a3",
      });

      // 添加标题
      pdf.setFontSize(16);
      pdf.text("项目甘特图", 20, 20);

      // 添加日期
      pdf.setFontSize(10);
      pdf.text(
        `导出日期: ${format(new Date(), "yyyy-MM-dd HH:mm:ss", {
          locale: zhCN,
        })}`,
        20,
        30
      );

      // 添加统计信息
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter((t) => t.progress === 100).length;
      const inProgressTasks = tasks.filter(
        (t) => t.progress > 0 && t.progress < 100
      ).length;

      pdf.text(`总任务数: ${totalTasks}`, 20, 40);
      pdf.text(`已完成: ${completedTasks}`, 70, 40);
      pdf.text(`进行中: ${inProgressTasks}`, 120, 40);

      // 添加甘特图图像
      const imgData = canvas.toDataURL("image/png");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pdfWidth - 40;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      pdf.addImage(imgData, "PNG", 20, 50, imgWidth, Math.min(imgHeight, pdfHeight - 70));

      // 如果图片太高，添加额外页面
      if (imgHeight > pdfHeight - 70) {
        let position = -(pdfHeight - 70);
        while (position < imgHeight) {
          pdf.addPage();
          pdf.addImage(imgData, "PNG", 20, position, imgWidth, imgHeight);
          position -= pdfHeight;
        }
      }

      // 保存PDF
      const fileName = `gantt_export_${format(new Date(), "yyyyMMdd_HHmmss")}.pdf`;
      pdf.save(fileName);
    } catch (error) {
      console.error("导出PDF失败:", error);
      throw new Error("导出PDF失败，请重试");
    }
  }

  static async exportToImage(ganttElement: HTMLElement): Promise<void> {
    try {
      // ✅ 动态加载 html2canvas
      const html2canvas = await loadScreenshotCapture();

      const canvas = await html2canvas(ganttElement, {
        scale: 2,
        backgroundColor: "#0f172a",
        logging: false,
      });

      // 转换为blob并下载
      canvas.toBlob((blob) => {
        if (!blob) {
          throw new Error("无法生成图片");
        }

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.download = `gantt_export_${format(
          new Date(),
          "yyyyMMdd_HHmmss"
        )}.png`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
      });
    } catch (error) {
      console.error("导出图片失败:", error);
      throw new Error("导出图片失败，请重试");
    }
  }

  private static getTaskTypeLabel(
    type?: "task" | "milestone" | "project"
  ): string {
    switch (type) {
      case "milestone":
        return "里程碑";
      case "project":
        return "项目";
      case "task":
      default:
        return "任务";
    }
  }

  static generateReport(tasks: GanttTask[]): string {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.progress === 100).length;
    const inProgressTasks = tasks.filter(
      (t) => t.progress > 0 && t.progress < 100
    ).length;
    const notStartedTasks = tasks.filter((t) => t.progress === 0).length;

    const avgProgress =
      tasks.reduce((sum, t) => sum + t.progress, 0) / totalTasks;

    const report = `
# 甘特图报告

## 概览
- 生成时间: ${format(new Date(), "yyyy-MM-dd HH:mm:ss", { locale: zhCN })}
- 总任务数: ${totalTasks}
- 平均进度: ${avgProgress.toFixed(1)}%

## 任务状态分布
- 已完成: ${completedTasks} (${((completedTasks / totalTasks) * 100).toFixed(1)}%)
- 进行中: ${inProgressTasks} (${((inProgressTasks / totalTasks) * 100).toFixed(1)}%)
- 未开始: ${notStartedTasks} (${((notStartedTasks / totalTasks) * 100).toFixed(1)}%)

## 关键里程碑
${tasks
  .filter((t) => t.type === "milestone")
  .map((t) => `- ${t.name}: ${format(t.start, "yyyy-MM-dd")}`)
  .join("\n")}

## 高优先级任务
${tasks
  .filter((t) => t.type === "project")
  .slice(0, 5)
  .map(
    (t) =>
      `- ${t.name}: ${t.progress}% (${format(t.start, "MM-dd")} - ${format(
        t.end,
        "MM-dd"
      )})`
  )
  .join("\n")}
    `;

    return report.trim();
  }
}