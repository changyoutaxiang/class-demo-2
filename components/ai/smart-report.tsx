"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sparkles,
  FileText,
  Download,
  RefreshCw,
  Loader2,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  Target,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { supabase } from "@/lib/supabase/client";
import { SmartReport as SmartReportType } from "@/lib/openrouter/types";

export function SmartReport() {
  const [reportType, setReportType] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<SmartReportType | null>(null);
  const [projectData, setProjectData] = useState<any>(null);

  useEffect(() => {
    fetchProjectData();
  }, []);

  const fetchProjectData = async () => {
    try {
      // 获取项目和任务数据
      const { data: projects } = await supabase
        .from("projects")
        .select(`
          *,
          tasks(
            *,
            subtasks(*)
          )
        `);

      // 获取时间记录
      const { data: timeEntries } = await supabase
        .from("time_entries")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      setProjectData({
        projects,
        timeEntries,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error fetching project data:", error);
    }
  };

  const generateReport = async () => {
    if (!projectData) {
      toast.error("请先等待数据加载");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/ai/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: reportType,
          data: projectData,
        }),
      });

      if (!response.ok) {
        throw new Error("生成报告失败");
      }

      const reportData = await response.json();
      setReport(reportData);
      toast.success("AI报告生成成功");
    } catch (error) {
      console.error("Error generating report:", error);
      toast.error("生成报告失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  const exportReport = () => {
    if (!report) return;

    const content = `
# ${report.title}

**报告周期**: ${report.period}

## 摘要
${report.summary}

## 亮点
${report.highlights.map((h) => `- ${h}`).join("\n")}

## 已完成任务
${report.achievements
  .map((a) => `- **${a.task}**: ${a.impact} (完成于 ${a.completion_date})`)
  .join("\n")}

## 进行中任务
${report.in_progress
  .map((t) => `- **${t.task}**: ${t.progress}% (预计 ${t.expected_completion} 完成)`)
  .join("\n")}

## 阻塞问题
${report.blockers
  .map((b) => `- **问题**: ${b.issue}\n  - 影响: ${b.impact}\n  - 建议: ${b.proposed_solution}`)
  .join("\n")}

## 下一步计划
${report.next_steps.map((s) => `- ${s}`).join("\n")}

## 关键指标
- 完成任务数: ${report.metrics.tasks_completed}
- 进行中任务: ${report.metrics.tasks_in_progress}
- 整体进度: ${report.metrics.overall_progress}%
- 效率评分: ${report.metrics.efficiency_score}/100

---
*报告生成时间: ${format(new Date(), "yyyy-MM-dd HH:mm:ss", { locale: zhCN })}*
    `;

    // 创建Blob并下载
    const blob = new Blob([content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${reportType}_report_${format(new Date(), "yyyyMMdd")}.md`;
    link.click();
    URL.revokeObjectURL(url);

    toast.success("报告已导出");
  };

  return (
    <div className="space-y-4">
      {/* 控制栏 */}
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-white flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-yellow-500" />
              AI智能报告
            </CardTitle>
            <div className="flex items-center gap-2">
              <Select value={reportType} onValueChange={(v: any) => setReportType(v)}>
                <SelectTrigger className="w-[120px] bg-[#0f172a] border-[#475569]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1e293b] border-[#475569]">
                  <SelectItem value="daily">日报</SelectItem>
                  <SelectItem value="weekly">周报</SelectItem>
                  <SelectItem value="monthly">月报</SelectItem>
                </SelectContent>
              </Select>
              <Button
                onClick={generateReport}
                disabled={loading}
                className="bg-[#3b82f6] hover:bg-[#2563eb]"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    生成中...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    生成报告
                  </>
                )}
              </Button>
              {report && (
                <Button
                  onClick={exportReport}
                  variant="outline"
                  className="border-[#475569]"
                >
                  <Download className="mr-2 h-4 w-4" />
                  导出
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* 报告内容 */}
      {report && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* 左侧主要内容 */}
          <div className="lg:col-span-2 space-y-4">
            {/* 摘要 */}
            <Card className="bg-[#1e293b] border-[#475569]">
              <CardHeader>
                <CardTitle className="text-lg text-white">{report.title}</CardTitle>
                <p className="text-sm text-gray-400">{report.period}</p>
              </CardHeader>
              <CardContent>
                <p className="text-gray-300 leading-relaxed">{report.summary}</p>
              </CardContent>
            </Card>

            {/* 亮点 */}
            {report.highlights.length > 0 && (
              <Card className="bg-[#1e293b] border-[#475569]">
                <CardHeader>
                  <CardTitle className="text-base text-white flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-green-500" />
                    工作亮点
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {report.highlights.map((highlight, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                        <span className="text-gray-300 text-sm">{highlight}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {/* 已完成任务 */}
            {report.achievements.length > 0 && (
              <Card className="bg-[#1e293b] border-[#475569]">
                <CardHeader>
                  <CardTitle className="text-base text-white flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-blue-500" />
                    已完成任务
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {report.achievements.map((achievement, index) => (
                      <div key={index} className="bg-[#0f172a] rounded-lg p-3">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="text-white font-medium text-sm">{achievement.task}</p>
                            <p className="text-gray-400 text-xs mt-1">{achievement.impact}</p>
                          </div>
                          <Badge variant="secondary" className="text-xs">
                            {achievement.completion_date}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 阻塞问题 */}
            {report.blockers.length > 0 && (
              <Card className="bg-[#1e293b] border-[#475569]">
                <CardHeader>
                  <CardTitle className="text-base text-white flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-red-500" />
                    阻塞问题
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {report.blockers.map((blocker, index) => (
                      <div key={index} className="bg-[#0f172a] rounded-lg p-3 border border-red-900">
                        <p className="text-red-400 font-medium text-sm mb-2">{blocker.issue}</p>
                        <div className="space-y-1">
                          <p className="text-gray-400 text-xs">
                            <span className="text-gray-500">影响：</span> {blocker.impact}
                          </p>
                          <p className="text-green-400 text-xs">
                            <span className="text-gray-500">建议：</span> {blocker.proposed_solution}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* 右侧信息 */}
          <div className="space-y-4">
            {/* 关键指标 */}
            <Card className="bg-[#1e293b] border-[#475569]">
              <CardHeader>
                <CardTitle className="text-base text-white">关键指标</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-400">整体进度</span>
                      <span className="text-white font-medium">
                        {report.metrics.overall_progress}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-2">
                      <div
                        className="bg-blue-500 h-2 rounded-full"
                        style={{ width: `${report.metrics.overall_progress}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-400">效率评分</span>
                      <span className="text-white font-medium">
                        {report.metrics.efficiency_score}/100
                      </span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${
                          report.metrics.efficiency_score >= 80
                            ? "bg-green-500"
                            : report.metrics.efficiency_score >= 60
                            ? "bg-yellow-500"
                            : "bg-red-500"
                        }`}
                        style={{ width: `${report.metrics.efficiency_score}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-green-400">
                        {report.metrics.tasks_completed}
                      </p>
                      <p className="text-xs text-gray-400">已完成</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-blue-400">
                        {report.metrics.tasks_in_progress}
                      </p>
                      <p className="text-xs text-gray-400">进行中</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 进行中任务 */}
            {report.in_progress.length > 0 && (
              <Card className="bg-[#1e293b] border-[#475569]">
                <CardHeader>
                  <CardTitle className="text-base text-white flex items-center gap-2">
                    <Clock className="h-4 w-4 text-yellow-500" />
                    进行中任务
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {report.in_progress.map((task, index) => (
                      <div key={index} className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-300 flex-1 truncate">{task.task}</span>
                          <span className="text-gray-500 text-xs">{task.progress}%</span>
                        </div>
                        <div className="w-full bg-gray-700 rounded-full h-1.5">
                          <div
                            className="bg-yellow-500 h-1.5 rounded-full"
                            style={{ width: `${task.progress}%` }}
                          />
                        </div>
                        <p className="text-xs text-gray-500">
                          预计 {task.expected_completion} 完成
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 下一步计划 */}
            {report.next_steps.length > 0 && (
              <Card className="bg-[#1e293b] border-[#475569]">
                <CardHeader>
                  <CardTitle className="text-base text-white flex items-center gap-2">
                    <Target className="h-4 w-4 text-purple-500" />
                    下一步计划
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {report.next_steps.map((step, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <div className="w-1.5 h-1.5 bg-purple-500 rounded-full mt-1.5 flex-shrink-0" />
                        <span className="text-gray-300 text-sm">{step}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* 空状态 */}
      {!report && !loading && (
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-gray-500 mb-4" />
            <p className="text-gray-400 mb-4">选择报告类型并点击生成按钮</p>
            <p className="text-sm text-gray-500">AI将自动分析项目数据并生成智能报告</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}