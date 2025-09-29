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
    e.preventDefault(); // 防止默认行为

    console.log('NotebookButton clicked with:', { projectId, taskId });

    if (!projectId && !taskId) {
      console.log('No projectId or taskId provided, returning');
      toast.error('无法创建记事本：缺少项目或任务信息');
      return;
    }

    setIsLoading(true);

    try {
      // 如果有projectId，先获取项目信息以确定category（直接使用project_group_id作为UUID）
      let category = undefined;
      if (projectId) {
        try {
          const projectResponse = await fetch(`/api/projects/${projectId}`);
          if (projectResponse.ok) {
            const projectData = await projectResponse.json();
            const project = projectData.data || projectData;

            // category字段现在是UUID类型，直接使用project_group_id
            category = project.project_group_id;
            console.log('Project project_group_id (category):', category);
          }
        } catch (err) {
          console.error('Failed to fetch project info:', err);
          // 继续创建，只是没有category
        }
      }

      // 直接创建新记事本，不再查询历史记录
      const currentDate = new Date().toLocaleDateString('zh-CN');
      const currentTime = new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit'
      });

      // 生成更具体的标题，包含日期和时间
      const defaultTitle = taskTitle
        ? `${taskTitle} - ${currentDate} ${currentTime}`
        : projectTitle
        ? `${projectTitle} - ${currentDate} ${currentTime}`
        : `记事本 - ${currentDate} ${currentTime}`;

      const defaultType = taskId ? 'task_detail' : 'project_overview';

      console.log('Creating new notebook with title:', defaultTitle, 'category (UUID):', category);

      const createResponse = await fetch('/api/notebooks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: defaultTitle,
          type: defaultType,
          category: category, // 添加category字段
          project_id: projectId,
          task_id: taskId,
          content: '', // 空内容，让用户直接开始编辑
        }),
      });

      if (!createResponse.ok) {
        throw new Error('创建记事本失败');
      }

      const responseData = await createResponse.json();

      // 处理包装的API响应格式
      const newNotebook = responseData.data || responseData;
      console.log('创建记事本响应:', responseData);
      console.log('提取的记事本:', newNotebook);

      if (!newNotebook.id) {
        console.error('创建的记事本没有ID:', newNotebook);
        throw new Error('创建的记事本缺少ID');
      }

      // 直接跳转到编辑页
      router.push(`/notebooks/${newNotebook.id}`);
      toast.success('正在打开记事本编辑器...');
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
      className={`relative z-10 ${className || ''}`}
      title="快速记事本"
      disabled={isLoading}
      type="button"
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <FileText className="h-4 w-4" />
      )}
    </Button>
  );
}