'use client';

import { Button } from '@/components/ui/button';
import { FileText, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

interface NotebookButtonProps {
  projectId?: string;
  taskId?: string;
  projectTitle?: string;
  taskTitle?: string;
  size?: 'sm' | 'default' | 'lg';
  className?: string;
}

export function NotebookButton({
  projectId,
  taskId,
  projectTitle,
  taskTitle,
  size = 'sm',
  className
}: NotebookButtonProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation(); // 防止触发父元素的点击事件

    if (!projectId && !taskId) {
      return;
    }

    setIsLoading(true);

    try {
      // 先检查是否已有记事本
      const params = new URLSearchParams();
      if (projectId) params.set('project_id', projectId);
      if (taskId) params.set('task_id', taskId);

      const response = await fetch(`/api/notebooks?${params}`);
      const data = await response.json();

      if (data.notebooks && data.notebooks.length > 0) {
        if (data.notebooks.length === 1) {
          // 只有一个记事本，直接打开编辑
          router.push(`/notebooks/${data.notebooks[0].id}`);
        } else {
          // 有多个记事本，跳转到列表页
          router.push(`/notebooks?${params}`);
        }
      } else {
        // 没有记事本，自动创建一个并跳转到编辑页
        const currentDate = new Date().toLocaleDateString('zh-CN');
        const defaultTitle = taskTitle
          ? `${taskTitle} - 记录`
          : projectTitle
          ? `${projectTitle} - 记录`
          : `记事本 - ${currentDate}`;

        const defaultType = taskId ? 'task_detail' : 'project_overview';

        const createResponse = await fetch('/api/notebooks', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: defaultTitle,
            type: defaultType,
            project_id: projectId,
            task_id: taskId,
            content: '', // 空内容，让用户直接开始编辑
          }),
        });

        if (!createResponse.ok) {
          throw new Error('创建记事本失败');
        }

        const newNotebook = await createResponse.json();

        // 直接跳转到编辑页
        router.push(`/notebooks/${newNotebook.id}`);
        toast.success('已创建新记事本，可以开始编辑了');
      }
    } catch (error) {
      console.error('Error handling notebook:', error);
      toast.error('操作失败，请重试');
      // 如果出错，降级到列表页
      const params = new URLSearchParams();
      if (projectId) params.set('project_id', projectId);
      if (taskId) params.set('task_id', taskId);
      router.push(`/notebooks?${params}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      variant="ghost"
      size={size}
      onClick={handleClick}
      className={className}
      title="快速记事本"
      disabled={isLoading}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <FileText className="h-4 w-4" />
      )}
    </Button>
  );
}