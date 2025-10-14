'use client';

import { Button } from '@/components/ui/button';
import { FileText, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useTimezone } from '@/lib/hooks/useTimezone';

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
  const { formatters } = useTimezone();
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation(); // 防止触发父元素的点击事件
    e.preventDefault(); // 防止默认行为

    if (!projectId && !taskId) {
      toast.error('无法创建记事本：缺少项目或任务信息');
      return;
    }

    setIsLoading(true);

    // 立即显示正在加载的提示
    toast.loading('正在创建记事本...', { id: 'notebook-create' });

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
      const now = new Date();
      const currentDate = formatters.formatDate(now);
      const currentTime = formatters.formatTime(now);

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

      // 更新toast消息
      toast.success('记事本创建成功！', { id: 'notebook-create' });

      // 使用prefetch和平滑过渡
      router.prefetch(`/notebooks/${newNotebook.id}`);
      router.push(`/notebooks/${newNotebook.id}`);
    } catch (error) {
      console.error('Error handling notebook:', error);
      toast.error('操作失败，请重试', { id: 'notebook-create' });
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