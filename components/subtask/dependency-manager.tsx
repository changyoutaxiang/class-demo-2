"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { subtaskService } from "@/lib/services/subtasks";
import { Subtask, SubtaskDependency } from "@/types";
import { ArrowRight, Link2, Trash2, AlertCircle } from "lucide-react";

interface DependencyManagerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subtask: Subtask;
  allSubtasks: Subtask[]; // 同任务下的所有子任务
}

// PRD 2.1.1定义的子任务依赖关系管理组件
export function DependencyManager({
  open,
  onOpenChange,
  subtask,
  allSubtasks,
}: DependencyManagerProps) {
  const [dependencies, setDependencies] = useState<SubtaskDependency[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [loading, setLoading] = useState(false);
  const [selectedSubtask, setSelectedSubtask] = useState<string>("");
  const [dependencyType, setDependencyType] = useState<string>("finish_to_start");

  // 加载依赖关系
  const loadDependencies = async () => {
    if (!subtask?.id) return;

    try {
      setLoading(true);
      const data = await subtaskService.getSubtaskDependencies(subtask.id);
      setDependencies(data as any);
    } catch (error) {
      console.error("加载依赖关系失败:", error);
      toast.error("加载依赖关系失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && subtask?.id) {
      loadDependencies();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, subtask?.id]);

  // 创建依赖
  const handleCreateDependency = async () => {
    if (!selectedSubtask) {
      toast.error("请选择依赖的子任务");
      return;
    }

    try {
      // 检查循环依赖
      const hasCircular = await subtaskService.checkCircularDependency(
        selectedSubtask,
        subtask.id
      );

      if (hasCircular) {
        toast.error("无法创建依赖：会产生循环依赖");
        return;
      }

      await subtaskService.createDependency(
        selectedSubtask,
        subtask.id,
        dependencyType
      );

      toast.success("依赖关系创建成功");
      setSelectedSubtask("");
      await loadDependencies();
    } catch (error) {
      console.error("创建依赖失败:", error);
      toast.error("创建依赖失败");
    }
  };

  // 删除依赖
  const handleDeleteDependency = async (dependencyId: string) => {
    try {
      await subtaskService.deleteDependency(dependencyId);
      toast.success("依赖关系删除成功");
      await loadDependencies();
    } catch (error) {
      console.error("删除依赖失败:", error);
      toast.error("删除依赖失败");
    }
  };

  // 获取依赖类型的显示名称
  const getDependencyTypeName = (type: string) => {
    const types: Record<string, string> = {
      finish_to_start: "完成后开始",
      start_to_start: "同时开始",
      finish_to_finish: "同时完成",
      start_to_finish: "开始后完成",
    };
    return types[type] || type;
  };

  // 过滤可选的子任务（排除自己和已存在依赖的）
  const availableSubtasks = allSubtasks.filter(st => {
    if (st.id === subtask.id) return false;

    // 检查是否已存在依赖关系
    const existingDep = dependencies.find(dep =>
      (dep.predecessor_id === st.id && dep.successor_id === subtask.id) ||
      (dep.successor_id === st.id && dep.predecessor_id === subtask.id)
    );

    return !existingDep;
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" />
            管理子任务依赖
          </DialogTitle>
          <DialogDescription className="text-gray-400">
            为「{subtask?.name}」设置依赖关系
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* 现有依赖列表 */}
          {dependencies.length > 0 && (
            <div className="space-y-2">
              <Label>现有依赖关系</Label>
              <div className="space-y-2 p-3 bg-[#0f172a] rounded-lg">
                {dependencies.map((dep: any) => {
                  const isPredecessor = dep.predecessor_id === subtask.id;
                  const otherSubtask = isPredecessor ? dep.successor : dep.predecessor;

                  return (
                    <div
                      key={dep.id}
                      className="flex items-center justify-between p-2 bg-[#1e293b] rounded"
                    >
                      <div className="flex items-center gap-2 flex-1">
                        {!isPredecessor && (
                          <>
                            <span className="text-white">
                              {otherSubtask?.name || "未知任务"}
                            </span>
                            <ArrowRight className="h-4 w-4 text-gray-400" />
                            <span className="text-gray-400">此任务</span>
                          </>
                        )}
                        {isPredecessor && (
                          <>
                            <span className="text-gray-400">此任务</span>
                            <ArrowRight className="h-4 w-4 text-gray-400" />
                            <span className="text-white">
                              {otherSubtask?.name || "未知任务"}
                            </span>
                          </>
                        )}
                        <Badge className="bg-[#475569] text-gray-300 text-xs">
                          {getDependencyTypeName(dep.dependency_type)}
                        </Badge>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteDependency(dep.id)}
                        className="h-8 w-8 text-red-400 hover:text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 添加新依赖 */}
          <div className="space-y-2">
            <Label>添加新依赖</Label>
            <div className="space-y-3 p-3 bg-[#0f172a] rounded-lg">
              {availableSubtasks.length > 0 ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-xs">前置子任务</Label>
                      <Select
                        value={selectedSubtask}
                        onValueChange={setSelectedSubtask}
                      >
                        <SelectTrigger className="bg-[#1e293b] border-[#475569]">
                          <SelectValue placeholder="选择前置任务" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1e293b] border-[#475569]">
                          {availableSubtasks.map(st => (
                            <SelectItem key={st.id} value={st.id} className="text-white">
                              {st.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs">依赖类型</Label>
                      <Select
                        value={dependencyType}
                        onValueChange={setDependencyType}
                      >
                        <SelectTrigger className="bg-[#1e293b] border-[#475569]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1e293b] border-[#475569]">
                          <SelectItem value="finish_to_start" className="text-white">
                            完成后开始 (FS)
                          </SelectItem>
                          <SelectItem value="start_to_start" className="text-white">
                            同时开始 (SS)
                          </SelectItem>
                          <SelectItem value="finish_to_finish" className="text-white">
                            同时完成 (FF)
                          </SelectItem>
                          <SelectItem value="start_to_finish" className="text-white">
                            开始后完成 (SF)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <Button
                    onClick={handleCreateDependency}
                    disabled={!selectedSubtask}
                    className="w-full bg-[#3b82f6] hover:bg-[#2563eb]"
                  >
                    添加依赖关系
                  </Button>
                </>
              ) : (
                <div className="flex items-center gap-2 text-gray-400 p-2">
                  <AlertCircle className="h-4 w-4" />
                  <span className="text-sm">没有可添加依赖的子任务</span>
                </div>
              )}
            </div>
          </div>

          {/* 依赖类型说明 */}
          <div className="text-xs text-gray-400 space-y-1 p-3 bg-[#0f172a] rounded">
            <p>• 完成后开始 (FS): 前置任务完成后，当前任务才能开始</p>
            <p>• 同时开始 (SS): 前置任务开始时，当前任务也要开始</p>
            <p>• 同时完成 (FF): 前置任务完成时，当前任务也要完成</p>
            <p>• 开始后完成 (SF): 前置任务开始后，当前任务才能完成</p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-[#475569] text-gray-300 hover:bg-[#475569]"
          >
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}