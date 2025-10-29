'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useNotebookMutations, useNotebookTemplates } from '@/hooks/useNotebooks';
import { NotebookType } from '@/types/notebook';
import { getNotebookCategoriesWithCache, NotebookCategory } from '@/lib/services/notebook-categories';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface CreateNotebookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId?: string;
  taskId?: string;
  categoryId?: string;
  onSuccess?: (notebookId: string) => void;
}

const typeOptions: { value: NotebookType; label: string }[] = [
  { value: 'project_overview', label: '项目概览' },
  { value: 'meeting', label: '会议纪要' },
  { value: 'decision', label: '决策记录' },
  { value: 'risk', label: '风险记录' },
  { value: 'lesson', label: '经验教训' },
  { value: 'task_detail', label: '任务详情' },
  { value: 'problem_solving', label: '问题解决' },
  { value: 'technical_spec', label: '技术方案' },
  { value: 'progress_report', label: '进度报告' },
];

export function CreateNotebookDialog({
  open,
  onOpenChange,
  projectId,
  taskId,
  categoryId,
  onSuccess,
}: CreateNotebookDialogProps) {
  const router = useRouter();

  // 使用 TanStack Query hooks
  const { data: templates = [], isLoading: templatesLoading } = useNotebookTemplates();
  const { createMutation } = useNotebookMutations();

  const [title, setTitle] = useState('');
  const [type, setType] = useState<NotebookType>('project_overview');
  const [category, setCategory] = useState<string>(categoryId || '');
  const [templateId, setTemplateId] = useState<string>('');
  const [creating, setCreating] = useState(false);

  // 动态分类状态
  const [categories, setCategories] = useState<NotebookCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  // 加载动态分类
  useEffect(() => {
    async function loadCategories() {
      setCategoriesLoading(true);
      try {
        const categoriesData = await getNotebookCategoriesWithCache();
        setCategories(categoriesData);

        // 设置默认分类
        if (categoryId) {
          setCategory(categoryId);
        } else if (categoriesData.length > 0) {
          setCategory(categoriesData[0].id);
        }
      } catch (error) {
        console.error('加载记事本分类失败:', error);
        setCategories([]);
      } finally {
        setCategoriesLoading(false);
      }
    }

    if (open) {
      loadCategories();
    }
  }, [open, categoryId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setCreating(true);

    // 使用 TanStack Query mutation 创建笔记
    createMutation.mutate(
      {
        category: category,
        title: title.trim(),
        type,
        template_id: templateId && templateId !== 'none' ? templateId : undefined,
        project_id: projectId,
        task_id: taskId,
      },
      {
        onSuccess: (notebook) => {
          setCreating(false);
          toast.success('笔记创建成功');

          // 如果提供了成功回调，调用它；否则跳转到编辑页面
          if (onSuccess) {
            onSuccess(notebook.id);
            onOpenChange(false);
          } else {
            router.push(`/notebooks/${notebook.id}`);
            onOpenChange(false);
          }

          // 重置表单
          setTitle('');
          setType('project_overview');
          setTemplateId('');
        },
        onError: (error) => {
          setCreating(false);
          console.error('Failed to create notebook:', error);
          toast.error('创建笔记失败');
        }
      }
    );
  };

  // ✅ 修复无限循环: 创建稳定的事件处理器
  const handleTitleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(e.target.value);
  }, []);

  const handleTypeChange = useCallback((value: string) => {
    setType(value as NotebookType);
  }, []);

  const handleCancel = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle>新建记事本</DialogTitle>
          <DialogDescription>
            创建一个新的记事本来记录项目或任务相关的信息
            {projectId && taskId && ' (任务记事本)'}
            {projectId && !taskId && ' (项目记事本)'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="category">分类</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="category">
                <SelectValue placeholder="选择分类" />
              </SelectTrigger>
              <SelectContent>
                {categoriesLoading ? (
                  <div className="p-2 text-center text-gray-500">加载分类中...</div>
                ) : categories.length === 0 ? (
                  <div className="p-2 text-center text-gray-500">未找到项目组</div>
                ) : (
                  categories.map((cat: any) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      <div className="flex items-center gap-2">
                        <span>{cat.icon}</span>
                        <span>{cat.name}</span>
                      </div>
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="title">标题</Label>
            <Input
              id="title"
              value={title}
              onChange={handleTitleChange}
              placeholder="输入记事本标题"
              required
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">类型</Label>
            <Select value={type} onValueChange={handleTypeChange}>
              <SelectTrigger id="type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {typeOptions.map((option: any) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="template">模板（可选）</Label>
            <Select value={templateId} onValueChange={setTemplateId}>
              <SelectTrigger id="template">
                <SelectValue placeholder="选择一个模板" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">不使用模板</SelectItem>
                {templates
                  .filter((t: any) => !t.type || t.type === type)
                  .map((template: any) => (
                    <SelectItem key={template.id} value={template.id}>
                      {template.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={creating}
            >
              取消
            </Button>
            <Button type="submit" disabled={creating || !title.trim()}>
              {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              创建
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}