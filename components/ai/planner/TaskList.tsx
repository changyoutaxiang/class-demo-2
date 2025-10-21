'use client';

import { usePlannerStore } from '@/lib/stores/ai-planner-store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  CheckSquare,
  Edit2,
  Trash2,
  User,
  Clock,
  Link2,
  FileText,
} from 'lucide-react';
import { useState } from 'react';
import { TaskEditor } from './TaskEditor';

/**
 * 任务列表组件
 *
 * 功能:
 * - 展示所有任务
 * - 支持编辑单个任务
 * - 支持删除任务
 * - 显示任务详细信息(负责人、预估工期、依赖、备注)
 */
export function TaskList() {
  const { result, deleteTask } = usePlannerStore();
  const [editingTaskIndex, setEditingTaskIndex] = useState<number | null>(null);

  if (!result) return null;

  const handleDelete = (taskIndex: number) => {
    if (confirm('确定要删除这个任务吗?')) {
      deleteTask(taskIndex);
    }
  };

  const handleEdit = (taskIndex: number) => {
    setEditingTaskIndex(taskIndex);
  };

  const handleCloseEditor = () => {
    setEditingTaskIndex(null);
  };

  return (
    <>
      <Card className="bg-[#1e293b]/60 border-gray-700">
        <CardHeader>
          <CardTitle className="text-white text-xl flex items-center gap-2">
            <CheckSquare className="h-6 w-6 text-blue-400" />
            任务列表
            <Badge variant="outline" className="ml-2 text-gray-300">
              {result.tasks.length} 个任务
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {result.tasks.map((task, index) => (
              <div
                key={index}
                className="p-4 bg-[#0f172a] rounded-lg border border-gray-700 hover:border-gray-600 transition-colors"
              >
                {/* 任务头部 */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className="bg-blue-600 text-white">
                        任务 {index + 1}
                      </Badge>
                      <h4 className="text-white font-semibold">{task.title}</h4>
                    </div>
                    <p className="text-gray-300 text-sm">{task.description}</p>
                  </div>
                  <div className="flex items-center gap-1 ml-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEdit(index)}
                      className="text-blue-400 hover:text-blue-300 hover:bg-blue-950/20"
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(index)}
                      className="text-red-400 hover:text-red-300 hover:bg-red-950/20"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* 任务元数据 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3 text-sm">
                  {task.assigned_to && (
                    <div className="flex items-center gap-2 text-gray-400">
                      <User className="h-4 w-4 text-purple-400" />
                      <span className="text-gray-500">负责人:</span>
                      <span className="text-gray-300">{task.assigned_to}</span>
                    </div>
                  )}
                  {task.estimate && (
                    <div className="flex items-center gap-2 text-gray-400">
                      <Clock className="h-4 w-4 text-green-400" />
                      <span className="text-gray-500">预估工期:</span>
                      <span className="text-gray-300">{task.estimate}</span>
                    </div>
                  )}
                  {task.dependencies && task.dependencies.length > 0 && (
                    <div className="flex items-start gap-2 text-gray-400 col-span-full">
                      <Link2 className="h-4 w-4 text-yellow-400 mt-0.5" />
                      <span className="text-gray-500">依赖:</span>
                      <span className="text-gray-300">
                        {task.dependencies.join(', ')}
                      </span>
                    </div>
                  )}
                  {task.notes && (
                    <div className="flex items-start gap-2 text-gray-400 col-span-full">
                      <FileText className="h-4 w-4 text-blue-400 mt-0.5" />
                      <span className="text-gray-500">备注:</span>
                      <span className="text-gray-300">{task.notes}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {result.tasks.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <CheckSquare className="h-12 w-12 mx-auto mb-2 text-gray-600" />
                <p>暂无任务</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 任务编辑器弹窗 */}
      {editingTaskIndex !== null && (
        <TaskEditor
          taskIndex={editingTaskIndex}
          onClose={handleCloseEditor}
        />
      )}
    </>
  );
}
