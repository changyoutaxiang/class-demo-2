'use client';

import { usePlannerStore } from '@/lib/stores/ai-planner-store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Download,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { ProjectPreview } from './ProjectPreview';
import { TaskList } from './TaskList';
import { AssumptionsPanel } from './AssumptionsPanel';

/**
 * 预览面板 - 展示AI生成的项目计划
 *
 * 功能:
 * - 项目摘要展示(可编辑)
 * - 任务列表展示(可编辑/删除)
 * - 关键假设说明
 * - 操作按钮: 导出、重新生成、确认创建
 */
export function PreviewPanel() {
  const { result, error, isLoading, stage, reset } = usePlannerStore();

  // 错误状态
  if (error) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <Alert variant="destructive" className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  // 无结果状态
  if (!result) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <div className="text-center text-gray-500">
          <Sparkles className="h-16 w-16 mx-auto mb-4 text-gray-600" />
          <p className="text-lg">AI生成的项目计划将在这里展示</p>
          <p className="text-sm mt-2">完成输入后点击"生成项目计划"</p>
        </div>
      </div>
    );
  }

  // 导出Markdown
  const handleExport = () => {
    const markdown = generateMarkdown();
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${result.project.name || '项目计划'}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 生成Markdown内容
  const generateMarkdown = (): string => {
    const { project, tasks, assumptions } = result;

    let md = `# ${project.name}\n\n`;

    md += `## 项目概述\n\n`;
    md += `**项目目标**: ${project.goal}\n\n`;

    if (project.successCriteria.length > 0) {
      md += `**成功标准**:\n`;
      project.successCriteria.forEach((criteria) => {
        md += `- ${criteria}\n`;
      });
      md += `\n`;
    }

    if (project.stakeholders.length > 0) {
      md += `**关键利益相关方**:\n`;
      project.stakeholders.forEach((stakeholder) => {
        md += `- ${stakeholder}\n`;
      });
      md += `\n`;
    }

    if (project.timeline) {
      md += `**时间线**:\n`;
      if (project.timeline.start) md += `- 开始: ${project.timeline.start}\n`;
      if (project.timeline.end) md += `- 结束: ${project.timeline.end}\n`;
      md += `\n`;
    }

    if (project.risks && project.risks.length > 0) {
      md += `**风险与假设**:\n`;
      project.risks.forEach((risk) => {
        md += `- ${risk}\n`;
      });
      md += `\n`;
    }

    md += `## 任务列表\n\n`;
    tasks.forEach((task, index) => {
      md += `### ${index + 1}. ${task.title}\n\n`;
      md += `${task.description}\n\n`;
      if (task.assigned_to) md += `- **负责人**: ${task.assigned_to}\n`;
      if (task.estimate) md += `- **预估工期**: ${task.estimate}\n`;
      if (task.dependencies && task.dependencies.length > 0) {
        md += `- **依赖**: ${task.dependencies.join(', ')}\n`;
      }
      if (task.notes) md += `- **备注**: ${task.notes}\n`;
      md += `\n`;
    });

    if (assumptions.length > 0) {
      md += `## 关键假设\n\n`;
      assumptions.forEach((assumption) => {
        md += `- ${assumption}\n`;
      });
      md += `\n`;
    }

    return md;
  };

  // 重新生成
  const handleRegenerate = () => {
    if (confirm('确定要重新生成项目计划吗?当前的编辑内容将丢失。')) {
      reset();
    }
  };

  // 确认创建
  const handleConfirm = () => {
    // TODO: 调用API创建项目和任务
    console.log('[PreviewPanel] 确认创建项目', result);
    alert('项目创建功能将在Phase 3中实现');
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 头部操作栏 */}
      <div className="flex-shrink-0 p-4 border-b border-gray-700">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-500" />
            项目计划预览
          </h3>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              className="border-gray-600 hover:bg-gray-800"
            >
              <Download className="mr-2 h-4 w-4" />
              导出Markdown
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRegenerate}
              className="border-gray-600 hover:bg-gray-800"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              重新生成
            </Button>
            <Button
              onClick={handleConfirm}
              className="bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600"
              size="sm"
            >
              <CheckCircle2 className="mr-2 h-4 w-4" />
              确认创建
            </Button>
          </div>
        </div>
      </div>

      {/* 主内容区 - 可滚动 */}
      <div className="flex-1 overflow-auto p-6 space-y-6">
        {/* 项目摘要 */}
        <ProjectPreview />

        {/* 任务列表 */}
        <TaskList />

        {/* 关键假设 */}
        <AssumptionsPanel />

        {/* 建议的下一步操作 */}
        {result.suggestedNextSteps && result.suggestedNextSteps.length > 0 && (
          <Card className="bg-blue-950/20 border-blue-800">
            <CardHeader>
              <CardTitle className="text-white text-base flex items-center gap-2">
                💡 建议的下一步
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-gray-300 text-sm">
                {result.suggestedNextSteps.map((step, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="text-blue-400 mt-1">→</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
