// ✅ 动态导入 - 按需加载重度库
import { loadPDFExport, loadExcelExport } from "@/lib/dynamic-imports";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import type ExcelJS from "exceljs"; // 🔧 添加类型导入以提高类型安全
import {
  Document,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  BorderStyle,
  Packer,
} from "docx";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";

interface ProjectData {
  id: string;
  name: string;
  description?: string;
  status: string;
  progress: number;
  start_date?: string;
  end_date?: string;
  tasks?: TaskData[];
  stats?: ProjectStats;
}

interface TaskData {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority: string;
  assigned_to?: string;
  start_date?: string;
  due_date?: string;
  progress: number;
  subtasks?: SubtaskData[];
  time_entries?: TimeEntry[];
}

interface SubtaskData {
  id: string;
  title: string;
  status: string;
  progress: number;
}

interface TimeEntry {
  id: string;
  duration_minutes: number;
  created_at: string;
  description?: string;
}

interface ProjectStats {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  blockedTasks: number;
  totalTimeHours: number;
  averageCompletionTime: number;
  overdueTasks: number;
}

interface ReportOptions {
  title: string;
  type: "weekly" | "monthly" | "project" | "custom";
  dateRange?: { start: Date; end: Date };
  includeCharts?: boolean;
  includeTimeTracking?: boolean;
  includeSubtasks?: boolean;
  author?: string;
  format?: "pdf" | "word" | "excel" | "markdown";
}

export class ReportGenerator {
  // 生成PDF报告
  static async generatePDF(
    projectData: ProjectData[],
    options: ReportOptions
  ): Promise<Blob> {
    // ✅ 动态加载 PDF 库
    const jsPDF = await loadPDFExport();
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    // 设置字体
    doc.setFont("helvetica");

    // 添加标题
    doc.setFontSize(24);
    doc.text(options.title, 105, 20, { align: "center" });

    // 添加日期范围
    if (options.dateRange) {
      doc.setFontSize(12);
      const dateText = `${format(options.dateRange.start, "yyyy-MM-dd", {
        locale: zhCN,
      })} - ${format(options.dateRange.end, "yyyy-MM-dd", { locale: zhCN })}`;
      doc.text(dateText, 105, 30, { align: "center" });
    }

    // 添加作者
    if (options.author) {
      doc.setFontSize(10);
      doc.text(`作者: ${options.author}`, 20, 40);
    }

    let yPosition = 50;

    // 遍历项目数据
    projectData.forEach((project, index) => {
      if (yPosition > 250) {
        doc.addPage();
        yPosition = 20;
      }

      // 项目标题
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.text(`${index + 1}. ${project.name}`, 20, yPosition);
      yPosition += 10;

      // 项目描述
      if (project.description) {
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(project.description, 170);
        lines.forEach((line: string) => {
          doc.text(line, 20, yPosition);
          yPosition += 5;
        });
        yPosition += 5;
      }

      // 项目统计
      doc.setFontSize(10);
      doc.text(`状态: ${project.status}`, 20, yPosition);
      yPosition += 5;
      doc.text(`进度: ${project.progress}%`, 20, yPosition);
      yPosition += 5;

      if (project.stats) {
        doc.text(`任务总数: ${project.stats.totalTasks}`, 20, yPosition);
        yPosition += 5;
        doc.text(
          `已完成: ${project.stats.completedTasks}`,
          20,
          yPosition
        );
        yPosition += 5;
        doc.text(
          `进行中: ${project.stats.inProgressTasks}`,
          20,
          yPosition
        );
        yPosition += 5;

        if (options.includeTimeTracking) {
          doc.text(
            `总工时: ${project.stats.totalTimeHours.toFixed(1)}小时`,
            20,
            yPosition
          );
          yPosition += 5;
        }
      }

      // 任务列表
      if (project.tasks && project.tasks.length > 0) {
        yPosition += 5;
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text("任务列表:", 20, yPosition);
        yPosition += 7;

        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");

        project.tasks.forEach((task, taskIndex) => {
          if (yPosition > 260) {
            doc.addPage();
            yPosition = 20;
          }

          const taskText = `${taskIndex + 1}. ${task.title} [${
            task.status
          }] (${task.priority})`;
          doc.text(taskText, 25, yPosition);
          yPosition += 5;

          if (options.includeSubtasks && task.subtasks) {
            task.subtasks.forEach((subtask: any) => {
              doc.text(
                `   - ${subtask.title} [${subtask.status}]`,
                30,
                yPosition
              );
              yPosition += 5;
            });
          }
        });
      }

      yPosition += 10;
    });

    // 添加页脚
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.text(
        `生成时间: ${format(new Date(), "yyyy-MM-dd HH:mm:ss", {
          locale: zhCN,
        })}`,
        20,
        285
      );
      doc.text(`页 ${i} / ${pageCount}`, 190, 285, { align: "right" });
    }

    return doc.output("blob");
  }

  // 生成Word文档
  static async generateWord(
    projectData: ProjectData[],
    options: ReportOptions
  ): Promise<Blob> {
    const doc = new Document({
      sections: [
        {
          properties: {},
          children: [
            // 标题
            new Paragraph({
              text: options.title,
              heading: HeadingLevel.TITLE,
              alignment: AlignmentType.CENTER,
            }),

            // 日期范围
            ...(options.dateRange
              ? [
                  new Paragraph({
                    text: `${format(options.dateRange.start, "yyyy年MM月dd日", {
                      locale: zhCN,
                    })} - ${format(options.dateRange.end, "yyyy年MM月dd日", {
                      locale: zhCN,
                    })}`,
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 400 },
                  }),
                ]
              : []),

            // 作者信息
            ...(options.author
              ? [
                  new Paragraph({
                    text: `作者: ${options.author}`,
                    alignment: AlignmentType.RIGHT,
                    spacing: { after: 400 },
                  }),
                ]
              : []),

            // 项目内容
            ...projectData.flatMap((project, index) => [
              new Paragraph({
                text: `${index + 1}. ${project.name}`,
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 400, after: 200 },
              }),

              ...(project.description
                ? [
                    new Paragraph({
                      text: project.description,
                      spacing: { after: 200 },
                    }),
                  ]
                : []),

              // 项目信息表格
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                  new TableRow({
                    children: [
                      new TableCell({
                        children: [new Paragraph("状态")],
                        width: { size: 30, type: WidthType.PERCENTAGE },
                      }),
                      new TableCell({
                        children: [new Paragraph(project.status)],
                        width: { size: 70, type: WidthType.PERCENTAGE },
                      }),
                    ],
                  }),
                  new TableRow({
                    children: [
                      new TableCell({
                        children: [new Paragraph("进度")],
                      }),
                      new TableCell({
                        children: [new Paragraph(`${project.progress}%`)],
                      }),
                    ],
                  }),
                  ...(project.stats
                    ? [
                        new TableRow({
                          children: [
                            new TableCell({
                              children: [new Paragraph("任务总数")],
                            }),
                            new TableCell({
                              children: [
                                new Paragraph(
                                  project.stats.totalTasks.toString()
                                ),
                              ],
                            }),
                          ],
                        }),
                        new TableRow({
                          children: [
                            new TableCell({
                              children: [new Paragraph("已完成")],
                            }),
                            new TableCell({
                              children: [
                                new Paragraph(
                                  project.stats.completedTasks.toString()
                                ),
                              ],
                            }),
                          ],
                        }),
                      ]
                    : []),
                ],
              }),

              // 任务列表
              ...(project.tasks && project.tasks.length > 0
                ? [
                    new Paragraph({
                      text: "任务列表",
                      heading: HeadingLevel.HEADING_2,
                      spacing: { before: 400, after: 200 },
                    }),
                    ...project.tasks.map(
                      (task, taskIndex) =>
                        new Paragraph({
                          text: `${taskIndex + 1}. ${task.title}`,
                          bullet: { level: 0 },
                          children: [
                            new TextRun({
                              text: ` [${task.status}] (${task.priority})`,
                              color: "666666",
                            }),
                          ],
                        })
                    ),
                  ]
                : []),

              new Paragraph({ text: " ", spacing: { after: 400 } }),
            ]),

            // 页脚
            new Paragraph({
              text: `生成时间: ${format(new Date(), "yyyy年MM月dd日 HH:mm:ss", {
                locale: zhCN,
              })}`,
              alignment: AlignmentType.CENTER,
              spacing: { before: 800 },
            }),
          ],
        },
      ],
    });

    const buffer = await Packer.toBlob(doc);
    return buffer;
  }

  // 生成Excel文件
  static async generateExcel(
    projectData: ProjectData[],
    options: ReportOptions
  ): Promise<Blob> {
    // ✅ 动态加载 ExcelJS 库
    const ExcelJS = await loadExcelExport();
    const workbook = new ExcelJS.Workbook();

    // 设置工作簿元数据
    workbook.creator = options.author || "系统生成";
    workbook.created = new Date();
    workbook.modified = new Date();

    // ========== 概览表 ==========
    const overviewSheet = workbook.addWorksheet("概览");

    // 标题行
    overviewSheet.addRow([options.title]);
    overviewSheet.mergeCells("A1:G1");
    overviewSheet.getCell("A1").font = { size: 16, bold: true };
    overviewSheet.getCell("A1").alignment = { horizontal: "center" };

    // 元数据
    overviewSheet.addRow([]);
    overviewSheet.addRow(["生成时间", format(new Date(), "yyyy-MM-dd HH:mm:ss", { locale: zhCN })]);
    overviewSheet.addRow(["作者", options.author || "系统生成"]);
    overviewSheet.addRow([]);

    // 项目概览标题
    overviewSheet.addRow(["项目概览"]);
    const headerRow = overviewSheet.addRow([
      "项目名称",
      "状态",
      "进度",
      "任务数",
      "已完成",
      "进行中",
      "阻塞",
    ]);

    // 设置表头样式
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE0E0E0" },
    };

    // 添加项目数据
    projectData.forEach((project: any) => {
      overviewSheet.addRow([
        project.name,
        project.status,
        `${project.progress}%`,
        project.stats?.totalTasks || 0,
        project.stats?.completedTasks || 0,
        project.stats?.inProgressTasks || 0,
        project.stats?.blockedTasks || 0,
      ]);
    });

    // 设置列宽
    overviewSheet.columns = [
      { width: 30 }, // 项目名称
      { width: 12 }, // 状态
      { width: 10 }, // 进度
      { width: 10 }, // 任务数
      { width: 10 }, // 已完成
      { width: 10 }, // 进行中
      { width: 10 }, // 阻塞
    ];

    // ========== 任务详情表 ==========
    const tasksSheet = workbook.addWorksheet("任务");

    // 标题
    tasksSheet.addRow(["任务详情"]);
    tasksSheet.mergeCells("A1:H1");
    tasksSheet.getCell("A1").font = { size: 14, bold: true };
    tasksSheet.getCell("A1").alignment = { horizontal: "center" };

    tasksSheet.addRow([]);

    // 表头
    const tasksHeaderRow = tasksSheet.addRow([
      "项目",
      "任务标题",
      "状态",
      "优先级",
      "负责人",
      "开始日期",
      "完成日期",
      "进度",
    ]);
    tasksHeaderRow.font = { bold: true };
    tasksHeaderRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE0E0E0" },
    };

    // 添加任务数据
    projectData.forEach((project: any) => {
      if (project.tasks) {
        project.tasks.forEach((task: any) => {
          tasksSheet.addRow([
            project.name,
            task.title,
            task.status,
            task.priority,
            task.assigned_to || "",
            task.start_date || "",
            task.due_date || "",
            `${task.progress}%`,
          ]);
        });
      }
    });

    // 设置列宽
    tasksSheet.columns = [
      { width: 25 }, // 项目
      { width: 35 }, // 任务标题
      { width: 12 }, // 状态
      { width: 10 }, // 优先级
      { width: 15 }, // 负责人
      { width: 15 }, // 开始日期
      { width: 15 }, // 完成日期
      { width: 10 }, // 进度
    ];

    // ========== 时间跟踪表（如果包含）==========
    if (options.includeTimeTracking) {
      const timeSheet = workbook.addWorksheet("时间跟踪");

      // 标题
      timeSheet.addRow(["时间跟踪"]);
      timeSheet.mergeCells("A1:D1");
      timeSheet.getCell("A1").font = { size: 14, bold: true };
      timeSheet.getCell("A1").alignment = { horizontal: "center" };

      timeSheet.addRow([]);

      // 表头
      const timeHeaderRow = timeSheet.addRow([
        "项目",
        "任务",
        "总工时（小时）",
        "记录数",
      ]);
      timeHeaderRow.font = { bold: true };
      timeHeaderRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE0E0E0" },
      };

      // 添加时间数据
      projectData.forEach((project: any) => {
        if (project.tasks) {
          project.tasks.forEach((task: any) => {
            if (task.time_entries && task.time_entries.length > 0) {
              const totalMinutes = task.time_entries.reduce(
                (sum: number, entry: any) => sum + entry.duration_minutes,
                0
              );
              timeSheet.addRow([
                project.name,
                task.title,
                (totalMinutes / 60).toFixed(2),
                task.time_entries.length,
              ]);
            }
          });
        }
      });

      // 设置列宽
      timeSheet.columns = [
        { width: 25 }, // 项目
        { width: 35 }, // 任务
        { width: 18 }, // 总工时
        { width: 12 }, // 记录数
      ];
    }

    // 生成二进制数据
    const excelBuffer = await workbook.xlsx.writeBuffer();
    return new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }

  // 生成Markdown报告
  static generateMarkdown(
    projectData: ProjectData[],
    options: ReportOptions
  ): string {
    let markdown = `# ${options.title}\n\n`;

    if (options.dateRange) {
      markdown += `**报告周期**: ${format(
        options.dateRange.start,
        "yyyy-MM-dd",
        { locale: zhCN }
      )} - ${format(options.dateRange.end, "yyyy-MM-dd", { locale: zhCN })}\n\n`;
    }

    if (options.author) {
      markdown += `**作者**: ${options.author}\n\n`;
    }

    markdown += `**生成时间**: ${format(new Date(), "yyyy-MM-dd HH:mm:ss", {
      locale: zhCN,
    })}\n\n`;

    markdown += "---\n\n";

    // 项目概览
    markdown += "## 项目概览\n\n";
    markdown += "| 项目名称 | 状态 | 进度 | 任务数 | 已完成 | 进行中 | 阻塞 |\n";
    markdown += "|---------|------|------|--------|--------|--------|------|\n";

    projectData.forEach((project: any) => {
      markdown += `| ${project.name} | ${project.status} | ${
        project.progress
      }% | ${project.stats?.totalTasks || 0} | ${
        project.stats?.completedTasks || 0
      } | ${project.stats?.inProgressTasks || 0} | ${
        project.stats?.blockedTasks || 0
      } |\n`;
    });

    markdown += "\n---\n\n";

    // 项目详情
    projectData.forEach((project, index) => {
      markdown += `## ${index + 1}. ${project.name}\n\n`;

      if (project.description) {
        markdown += `${project.description}\n\n`;
      }

      markdown += `- **状态**: ${project.status}\n`;
      markdown += `- **进度**: ${project.progress}%\n`;

      if (project.start_date) {
        markdown += `- **开始日期**: ${format(
          parseISO(project.start_date),
          "yyyy-MM-dd",
          { locale: zhCN }
        )}\n`;
      }

      if (project.end_date) {
        markdown += `- **结束日期**: ${format(
          parseISO(project.end_date),
          "yyyy-MM-dd",
          { locale: zhCN }
        )}\n`;
      }

      if (project.stats && options.includeTimeTracking) {
        markdown += `- **总工时**: ${project.stats.totalTimeHours.toFixed(
          1
        )}小时\n`;
      }

      markdown += "\n";

      // 任务列表
      if (project.tasks && project.tasks.length > 0) {
        markdown += "### 任务列表\n\n";

        project.tasks.forEach((task, taskIndex) => {
          markdown += `${taskIndex + 1}. **${task.title}**\n`;
          markdown += `   - 状态: ${task.status}\n`;
          markdown += `   - 优先级: ${task.priority}\n`;

          if (task.assigned_to) {
            markdown += `   - 负责人: ${task.assigned_to}\n`;
          }

          if (task.due_date) {
            markdown += `   - 完成日期: ${format(
              parseISO(task.due_date),
              "yyyy-MM-dd",
              { locale: zhCN }
            )}\n`;
          }

          markdown += `   - 进度: ${task.progress}%\n`;

          // 子任务
          if (options.includeSubtasks && task.subtasks && task.subtasks.length > 0) {
            markdown += "   - 子任务:\n";
            task.subtasks.forEach((subtask: any) => {
              markdown += `     - ${subtask.title} [${subtask.status}]\n`;
            });
          }

          markdown += "\n";
        });
      }

      markdown += "---\n\n";
    });

    return markdown;
  }

  // 通用导出函数
  static async export(
    projectData: ProjectData[],
    options: ReportOptions
  ): Promise<Blob | string> {
    switch (options.format) {
      case "pdf":
        return await this.generatePDF(projectData, options);
      case "word":
        return await this.generateWord(projectData, options);
      case "excel":
        return this.generateExcel(projectData, options);
      case "markdown":
        return this.generateMarkdown(projectData, options);
      default:
        return await this.generatePDF(projectData, options);
    }
  }
}

function parseISO(dateString: string): Date {
  return new Date(dateString);
}