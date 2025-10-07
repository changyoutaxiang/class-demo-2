"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Brain,
  Loader2,
  Sparkles,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  AlertCircle,
  CheckCircle2,
  Clock,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ProjectDecomposition} from "@/lib/openrouter/types";

interface ProjectDecomposeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (decomposition: ProjectDecomposition) => void;
  projectName?: string;
  projectDescription?: string;
  projectGoals?: string;
}

export function ProjectDecomposeDialog({
  open,
  onOpenChange,
  onConfirm,
  projectName = "",
  projectDescription = "",
  projectGoals = "",
}: ProjectDecomposeDialogProps) {
  const [name, setName] = useState(projectName);
  const [description, setDescription] = useState(projectDescription);
  const [goals, setGoals] = useState(projectGoals);
  const [estimatedDuration, setEstimatedDuration] = useState("");
  const [loading, setLoading] = useState(false);
  const [decomposition, setDecomposition] = useState<ProjectDecomposition | null>(null);
  const [selectedTasks, setSelectedTasks] = useState<Set<number>>(new Set());

  const handleDecompose = async () => {
    if (!name || !description) {
      toast.error("请填写项目名称和描述");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/ai/decompose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: name,
          description,
          goals,
          estimatedDuration,
        }),
      });

      if (!response.ok) {
        throw new Error("分解失败");
      }

      const data = await response.json();
      setDecomposition(data);

      // 默认选中所有任务
      const allIndexes = new Set<number>(data.tasks.map((_: unknown, i: number) => i));
      setSelectedTasks(allIndexes);

      toast.success("AI分解成功！请查看并调整结果");
    } catch (error) {
      console.error("Decomposition error:", error);
      toast.error("项目分解失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  const handleTaskToggle = (index: number) => {
    const newSelected = new Set(selectedTasks);
    if (newSelected.has(index)) {
      newSelected.delete(index);
    } else {
      newSelected.add(index);
    }
    setSelectedTasks(newSelected);
  };

  const handleConfirm = () => {
    if (!decomposition) return;

    // 只传递选中的任务
    const selectedDecomposition = {
      ...decomposition,
      tasks: decomposition.tasks.filter((_, i) => selectedTasks.has(i)),
    };

    onConfirm(selectedDecomposition);
    onOpenChange(false);

    // 重置状态
    setDecomposition(null);
    setSelectedTasks(new Set());
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent":
        return "bg-red-500";
      case "high":
        return "bg-orange-500";
      case "medium":
        return "bg-blue-500";
      case "low":
        return "bg-gray-500";
      default:
        return "bg-gray-500";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] bg-[#1e293b] text-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Brain className="h-6 w-6 text-blue-500" />
            AI智能项目分解
          </DialogTitle>
          <DialogDescription className="text-gray-400">
            使用AI自动分解项目为可执行的任务结构
          </DialogDescription>
        </DialogHeader>

        {!decomposition ? (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="project-name">项目名称 *</Label>
              <Input
                id="project-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="输入项目名称"
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="project-description">项目描述 *</Label>
              <Textarea
                id="project-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="详细描述项目的背景、需求和范围..."
                rows={4}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="project-goals">项目目标</Label>
              <Textarea
                id="project-goals"
                value={goals}
                onChange={(e) => setGoals(e.target.value)}
                placeholder="列出项目的主要目标和期望成果..."
                rows={3}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="estimated-duration">预计工期</Label>
              <Input
                id="estimated-duration"
                value={estimatedDuration}
                onChange={(e) => setEstimatedDuration(e.target.value)}
                placeholder="例如：2周、1个月、3个季度"
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
          </div>
        ) : (
          <ScrollArea className="h-[500px] pr-4">
            <div className="space-y-4 py-4">
              {/* 分解摘要 */}
              <Card className="bg-[#0f172a] border-[#475569]">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-yellow-500" />
                    分解摘要
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p className="text-gray-300">{decomposition.summary}</p>
                  <div className="flex gap-4 text-gray-400">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      总工时: {decomposition.total_estimated_hours}小时
                    </span>
                    {decomposition.suggested_team_size && (
                      <span>建议团队: {decomposition.suggested_team_size}人</span>
                    )}
                  </div>
                  {decomposition.risk_factors && decomposition.risk_factors.length > 0 && (
                    <div className="pt-2">
                      <p className="text-xs text-gray-500 mb-1">潜在风险:</p>
                      <div className="flex flex-wrap gap-1">
                        {decomposition.risk_factors.map((risk, i) => (
                          <Badge key={i} variant="secondary" className="text-xs">
                            {risk}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* 任务列表 */}
              <div className="space-y-3">
                <h3 className="text-sm font-medium text-gray-400">
                  生成的任务 ({decomposition.tasks.length})
                </h3>
                {decomposition.tasks.map((task, index) => (
                  <Card
                    key={index}
                    className={`bg-[#0f172a] border-[#475569] cursor-pointer transition-all ${
                      selectedTasks.has(index)
                        ? "ring-2 ring-blue-500"
                        : "opacity-60"
                    }`}
                    onClick={() => handleTaskToggle(index)}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          {selectedTasks.has(index) ? (
                            <CheckCircle2 className="h-5 w-5 text-green-500" />
                          ) : (
                            <div className="h-5 w-5 border-2 border-gray-500 rounded-full" />
                          )}
                          <CardTitle className="text-sm">{task.name}</CardTitle>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            className={`${getPriorityColor(task.priority)} text-white`}
                          >
                            {task.priority}
                          </Badge>
                          <Badge variant="secondary">
                            {task.estimated_hours}h
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <p className="text-sm text-gray-400">{task.description}</p>
                      {task.subtasks && task.subtasks.length > 0 && (
                        <div className="pl-4 space-y-1">
                          <p className="text-xs text-gray-500">
                            子任务 ({task.subtasks.length})
                          </p>
                          {task.subtasks.map((subtask, subIndex) => (
                            <div
                              key={subIndex}
                              className="flex items-center gap-2 text-xs text-gray-400"
                            >
                              <ChevronRight className="h-3 w-3" />
                              <span>{subtask.name}</span>
                              <Badge variant="outline" className="text-xs px-1 py-0">
                                {subtask.estimated_hours}h
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </ScrollArea>
        )}

        <DialogFooter>
          {!decomposition ? (
            <>
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="bg-transparent border-[#475569]"
              >
                取消
              </Button>
              <Button
                onClick={handleDecompose}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    AI分解中...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    开始分解
                  </>
                )}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  setDecomposition(null);
                  setSelectedTasks(new Set());
                }}
                className="bg-transparent border-[#475569]"
              >
                重新分解
              </Button>
              <Button
                onClick={handleConfirm}
                disabled={selectedTasks.size === 0}
                className="bg-green-600 hover:bg-green-700"
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                确认创建 ({selectedTasks.size}个任务)
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}