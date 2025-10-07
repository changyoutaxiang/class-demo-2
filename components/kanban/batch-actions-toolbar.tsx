"use client";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CheckSquare,
  Square,
  Trash2,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Edit,
  Flag,
  Clock,
  CheckCircle2,
  XCircle,
  X,
} from "lucide-react";

interface BatchActionsToolbarProps {
  selectedCount: number;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onUpdateStatus: (status: string) => void;
  onUpdatePriority: (priority: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function BatchActionsToolbar({
  selectedCount,
  onSelectAll,
  onClearSelection,
  onUpdateStatus,
  onUpdatePriority,
  onDelete,
  onClose,
}: BatchActionsToolbarProps) {
  return (
    <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 z-50">
      <div className="bg-[#1e293b] border border-[#475569] rounded-lg shadow-xl p-4 flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onSelectAll}
            className="text-gray-300 hover:text-white"
          >
            <CheckSquare className="h-4 w-4 mr-2" />
            全选
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClearSelection}
            className="text-gray-300 hover:text-white"
          >
            <Square className="h-4 w-4 mr-2" />
            取消选择
          </Button>
        </div>

        <div className="h-6 w-px bg-[#475569]" />

        <div className="text-sm text-gray-300">
          已选择 <span className="text-white font-medium">{selectedCount}</span> 个任务
        </div>

        <div className="h-6 w-px bg-[#475569]" />

        <div className="flex items-center gap-2">
          {/* 批量更新状态 */}
          <Select onValueChange={onUpdateStatus}>
            <SelectTrigger className="w-[140px] bg-[#0f172a] border-[#475569] text-white">
              <SelectValue placeholder="更改状态" />
            </SelectTrigger>
            <SelectContent className="bg-[#1e293b] border-[#475569]">
              <SelectItem value="todo" className="text-white hover:bg-[#475569]">
                <div className="flex items-center gap-2">
                  <Clock className="h-3 w-3" />
                  待办
                </div>
              </SelectItem>
              <SelectItem value="in_progress" className="text-white hover:bg-[#475569]">
                <div className="flex items-center gap-2">
                  <Clock className="h-3 w-3 text-blue-500" />
                  进行中
                </div>
              </SelectItem>
              <SelectItem value="done" className="text-white hover:bg-[#475569]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-green-500" />
                  已完成
                </div>
              </SelectItem>
              <SelectItem value="blocked" className="text-white hover:bg-[#475569]">
                <div className="flex items-center gap-2">
                  <XCircle className="h-3 w-3 text-red-500" />
                  阻塞中
                </div>
              </SelectItem>
            </SelectContent>
          </Select>

          {/* 批量更新优先级 */}
          <Select onValueChange={onUpdatePriority}>
            <SelectTrigger className="w-[140px] bg-[#0f172a] border-[#475569] text-white">
              <SelectValue placeholder="更改优先级" />
            </SelectTrigger>
            <SelectContent className="bg-[#1e293b] border-[#475569]">
              <SelectItem value="urgent" className="text-white hover:bg-[#475569]">
                <div className="flex items-center gap-2">
                  <Flag className="h-3 w-3 text-red-500" />
                  紧急
                </div>
              </SelectItem>
              <SelectItem value="high" className="text-white hover:bg-[#475569]">
                <div className="flex items-center gap-2">
                  <Flag className="h-3 w-3 text-orange-500" />
                  高
                </div>
              </SelectItem>
              <SelectItem value="medium" className="text-white hover:bg-[#475569]">
                <div className="flex items-center gap-2">
                  <Flag className="h-3 w-3 text-yellow-500" />
                  中
                </div>
              </SelectItem>
              <SelectItem value="low" className="text-white hover:bg-[#475569]">
                <div className="flex items-center gap-2">
                  <Flag className="h-3 w-3 text-green-500" />
                  低
                </div>
              </SelectItem>
            </SelectContent>
          </Select>

          {/* 批量删除 */}
          <Button
            variant="destructive"
            size="sm"
            onClick={onDelete}
            className="bg-red-600 hover:bg-red-700"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            删除
          </Button>
        </div>

        <div className="h-6 w-px bg-[#475569]" />

        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          className="text-gray-400 hover:text-white"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}