'use client';

import { useState, useMemo } from 'react';
import { useNotebooks, useNotebookMutations } from '@/hooks/useNotebooks';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Search,
  Plus,
  Star,
  Tag,
  FileText,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface GalleryViewProps {
  selectedProjectOrGroupId: string | null;
  projects: any[];
  onSelectNotebook: (id: string) => void;
  onCreateNotebook: () => void;
}

export function GalleryView({
  selectedProjectOrGroupId,
  projects,
  onSelectNotebook,
  onCreateNotebook,
}: GalleryViewProps) {
  // 使用 TanStack Query hooks
  const { data: notebooks = [], isLoading } = useNotebooks();
  const { deleteMutation, updateMutation } = useNotebookMutations();

  const [searchQuery, setSearchQuery] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [notebookToDelete, setNotebookToDelete] = useState<string | null>(null);

  // 过滤和排序笔记
  const filteredNotebooks = useMemo(() => {
    let filtered = notebooks.filter((nb) => !nb.is_archived);

    // 根据项目/分组过滤
    if (selectedProjectOrGroupId) {
      if (selectedProjectOrGroupId === 'all') {
        // 显示所有笔记
      } else if (selectedProjectOrGroupId === 'favorites') {
        filtered = filtered.filter((nb) => nb.is_favorite);
      } else if (selectedProjectOrGroupId === 'independent') {
        filtered = filtered.filter((nb) => !nb.project_id);
      } else if (selectedProjectOrGroupId.startsWith('group-')) {
        const groupId = selectedProjectOrGroupId.replace('group-', '');
        filtered = filtered.filter((nb) => nb.category === groupId);
      } else {
        // 真实项目 ID
        filtered = filtered.filter((nb) => nb.project_id === selectedProjectOrGroupId);
      }
    }

    // 搜索过滤
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (nb) =>
          nb.title.toLowerCase().includes(query) ||
          nb.content?.toLowerCase().includes(query) ||
          nb.tags?.some((tag) => tag.toLowerCase().includes(query))
      );
    }

    // 默认按更新时间排序
    filtered.sort((a, b) => {
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });

    return filtered;
  }, [notebooks, selectedProjectOrGroupId, searchQuery]);

  // 截取内容预览
  const getPreview = (content: string, maxLength: number = 200) => {
    if (!content) return '暂无内容';
    // 移除 Markdown 标记
    const plain = content
      .replace(/#{1,6}\s/g, '')
      .replace(/\*\*/g, '')
      .replace(/\*/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/`/g, '');
    return plain.length > maxLength ? plain.slice(0, maxLength) + '...' : plain;
  };

  // 处理删除笔记
  const handleDeleteClick = (e: React.MouseEvent, notebookId: string) => {
    e.stopPropagation(); // 阻止事件冒泡，避免触发卡片点击
    setNotebookToDelete(notebookId);
    setDeleteDialogOpen(true);
  };

  // 确认删除笔记（使用 TanStack Query mutation）
  const handleConfirmDelete = async () => {
    if (!notebookToDelete) return;

    deleteMutation.mutate(notebookToDelete, {
      onSuccess: () => {
        toast.success('笔记删除成功');
        setDeleteDialogOpen(false);
        setNotebookToDelete(null);
      },
      onError: (error) => {
        console.error('删除失败:', error);
        toast.error('删除失败，请重试');
      }
    });
  };

  // 处理收藏切换（使用 TanStack Query mutation）
  const handleToggleFavorite = async (e: React.MouseEvent, notebookId: string) => {
    e.stopPropagation(); // 阻止事件冒泡，避免触发卡片点击

    const notebook = notebooks.find(n => n.id === notebookId);
    if (!notebook) return;

    const newStatus = !notebook.is_favorite;

    updateMutation.mutate(
      { id: notebookId, data: { is_favorite: newStatus } },
      {
        onSuccess: () => {
          toast.success(newStatus ? '已添加到收藏' : '已取消收藏');
        },
        onError: (error) => {
          console.error('操作失败:', error);
          toast.error('操作失败，请重试');
        }
      }
    );
  };

  return (
    <div className="h-full flex flex-col bg-background">
      {/* 顶部工具栏 */}
      <div className="flex-shrink-0 border-b border-border px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          {/* 左侧：新建按钮和搜索 */}
          <div className="flex items-center gap-4 flex-1">
            {/* 新建按钮 - 使用 outline variant 提升可见性 */}
            <Button onClick={onCreateNotebook} size="sm" variant="outline" className="h-9 border-primary/50 hover:border-primary text-primary hover:text-primary-foreground hover:bg-primary">
              <Plus className="h-4 w-4 mr-1" />
              新建
            </Button>

            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="搜索笔记..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
          </div>


        </div>
      </div>

      {/* 笔记卡片网格 */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6">
          {filteredNotebooks.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <FileText className="h-16 w-16 mb-4 opacity-20" />
              <p className="text-lg">暂无笔记</p>
              <p className="text-sm mt-2">点击"新建"按钮创建第一个笔记</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredNotebooks.map((notebook) => (
                <div
                  key={notebook.id}
                  onClick={() => {
                    onSelectNotebook(notebook.id);
                    // 点击卡片后会在父组件自动切换到专注视图
                  }}
                  className={cn(
                    'group relative bg-card border border-border rounded-lg p-5 cursor-pointer transition-all duration-200',
                    'hover:shadow-lg hover:border-primary/50 hover:-translate-y-1'
                  )}
                >
                  {/* 右上角操作按钮 */}
                  <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {/* 收藏按钮 */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 hover:bg-background/80"
                      onClick={(e) => handleToggleFavorite(e, notebook.id)}
                      title={notebook.is_favorite ? '取消收藏' : '添加收藏'}
                    >
                      <Star 
                        className={cn(
                          'h-4 w-4 transition-colors',
                          notebook.is_favorite 
                            ? 'text-yellow-500 fill-yellow-500' 
                            : 'text-muted-foreground hover:text-yellow-500'
                        )} 
                      />
                    </Button>
                    
                    {/* 删除按钮 */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 hover:bg-red-50 hover:text-red-600"
                      onClick={(e) => handleDeleteClick(e, notebook.id)}
                      title="删除笔记"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* 标题 */}
                  <h3 className="font-semibold text-lg mb-3 line-clamp-2 group-hover:text-primary transition-colors pr-20">
                    {notebook.title}
                  </h3>

                  {/* 标签 */}
                  {Array.isArray(notebook.tags) && notebook.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {notebook.tags.slice(0, 3).filter(tag => tag != null).map((tag, idx) => (
                        <span
                          key={`${notebook.id}-tag-${idx}-${tag}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary text-xs font-medium"
                        >
                          <Tag className="h-3 w-3" />
                          {tag}
                        </span>
                      ))}
                      {notebook.tags.length > 3 && (
                        <span className="text-xs text-muted-foreground px-2 py-0.5">
                          +{notebook.tags.length - 3}
                        </span>
                      )}
                    </div>
                  )}

                  {/* 内容预览 */}
                  <p className="text-sm text-muted-foreground line-clamp-4">
                    {getPreview(notebook.content || '')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 删除确认对话框 */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除笔记</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将永久删除该笔记，删除后无法恢复。确定要继续吗？
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setDeleteDialogOpen(false);
              setNotebookToDelete(null);
            }}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleConfirmDelete}
              className="bg-red-500 hover:bg-red-600"
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
