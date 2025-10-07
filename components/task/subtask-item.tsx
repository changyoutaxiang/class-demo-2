"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MoreVertical,
  User,
  Link2,
  Edit,
  Trash2,
  Target,
} from "lucide-react";
import { Subtask, TaskStatus, SubtaskDependency } from "@/types";

// 子任务类型（带映射字段） - 继承原始Subtask并扩展
interface SubtaskWithFields extends Omit<Subtask, 'name' | 'owner'> {
  title: string;      // 映射自 name
  assignee: string;   // 映射自 owner
  dependencies?: SubtaskDependency[];
}

interface SubtaskItemProps {
  subtask: SubtaskWithFields;
  // 将辅助函数合并为一个对象，避免每次渲染创建新引用
  // ✅ 修复：接受 string | null 以匹配数据库类型
  helpers: {
    getStatusColor: (status: string | null) => string;
    getStatusIcon: (status: string | null) => React.ReactNode;
    getStatusName: (status: string | null) => string;
  };
  onEdit: (subtask: SubtaskWithFields) => void;
  onDelete: (subtaskId: string) => void;
  onPromote: (subtaskId: string) => void;
  onManageDependencies: (subtask: SubtaskWithFields) => void;
}

const SubtaskItem = React.memo<SubtaskItemProps>(({
  subtask,
  helpers,
  onEdit,
  onDelete,
  onPromote,
  onManageDependencies,
}) => {
  return (
    <div className="pl-12 pr-4 py-3 border-b border-[#475569]/50 last:border-b-0 hover:bg-[#475569]/10 transition-colors">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Badge className={`${helpers.getStatusColor(subtask.status)} text-xs`}>
            {helpers.getStatusIcon(subtask.status)}
            <span className="ml-1">{helpers.getStatusName(subtask.status)}</span>
          </Badge>
          <span className="text-white text-sm">{subtask.title}</span>
          {subtask.dependencies && subtask.dependencies.length > 0 && (
            <span title="有依赖关系">
              <Link2 className="h-3 w-3 text-purple-400" />
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <User className="h-3 w-3" />
            <span>{subtask.assignee}</span>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-gray-400 hover:text-white">
                <MoreVertical className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="bg-[#1e293b] border-[#475569]">
              <DropdownMenuItem
                onClick={() => onEdit(subtask)}
                className="text-white hover:bg-[#475569]"
              >
                <Edit className="h-4 w-4 mr-2" />
                编辑
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onDelete(subtask.id)}
                className="text-red-400 hover:bg-[#475569]"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                删除
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onPromote(subtask.id)}
                className="text-blue-400 hover:bg-[#475569]"
              >
                <Target className="h-4 w-4 mr-2" />
                升级为任务
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onManageDependencies(subtask)}
                className="text-purple-400 hover:bg-[#475569]"
              >
                <Link2 className="h-4 w-4 mr-2" />
                管理依赖
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
});

SubtaskItem.displayName = "SubtaskItem";

export default SubtaskItem;