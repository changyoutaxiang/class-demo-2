'use client';

import { useState, useMemo, memo } from 'react';
import { NotebookWithRelations } from '@/types/notebook';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileText, MoreHorizontal, Heart, Trash2, Filter, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { useNotebookStore } from '@/store/notebookStore';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { NOTEBOOK_CATEGORIES } from '@/lib/constants/notebook-categories';

interface NotebookFavoriteViewProps {
  notebooks: NotebookWithRelations[];
}

// ✅ 使用React.memo优化收藏记事本卡片渲染性能
const FavoriteNotebookCard = memo(function FavoriteNotebookCard({
  notebook,
}: {
  notebook: NotebookWithRelations;
}) {
  const router = useRouter();
  const { deleteNotebook, toggleFavorite } = useNotebookStore();

  const handleClick = (e: React.MouseEvent) => {
    // 防止操作菜单和收藏按钮触发导航
    if ((e.target as HTMLElement).closest('.action-menu') ||
        (e.target as HTMLElement).closest('.favorite-button')) {
      e.preventDefault();
      return;
    }
    router.push(`/notebooks/${notebook.id}`);
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (confirm(`确定要删除记事本"${notebook.title}"吗？此操作不可撤销。`)) {
      try {
        await deleteNotebook(notebook.id);
        toast.success('记事本已删除');
      } catch (error) {
        console.error('删除记事本失败:', error);
        toast.error('删除记事本失败');
      }
    }
  };

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await toggleFavorite(notebook.id);
      toast.success('已取消收藏');
    } catch (error) {
      console.error('切换收藏状态失败:', error);
      toast.error('操作失败');
    }
  };

  return (
    <Card
      className="bg-[#0f172a] border-[#475569] hover:border-[#3b82f6] transition-colors cursor-pointer relative group"
      onClick={handleClick}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="space-y-1 flex-1">
            <CardTitle className="text-white hover:text-[#3b82f6] text-base">
              {notebook.title}
            </CardTitle>
            <div className="flex items-center gap-2 flex-wrap">
              {/* 显示分类标签 */}
              {notebook.category && (
                <Badge variant="secondary" className="text-[10px] bg-[#475569]/50 text-gray-300">
                  <span className="mr-1">
                    {NOTEBOOK_CATEGORIES.find(c => c.id === notebook.category)?.icon}
                  </span>
                  {NOTEBOOK_CATEGORIES.find(c => c.id === notebook.category)?.name}
                </Badge>
              )}
              {notebook.project && (
                <Badge variant="outline" className="text-xs">
                  {notebook.project.name}
                </Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="favorite-button h-6 w-6 p-0 hover:bg-gray-700"
              onClick={handleToggleFavorite}
            >
              <Heart
                className={cn(
                  "h-4 w-4 transition-colors",
                  "fill-red-500 text-red-500"
                )}
              />
            </Button>
            <FileText className="h-4 w-4 text-gray-400" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="action-menu h-6 w-6 p-0 hover:bg-gray-700 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontal className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(`/notebooks/${notebook.id}`);
                  }}
                  className="cursor-pointer"
                >
                  <FileText className="h-3 w-3 mr-2" />
                  打开记事本
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleDelete}
                  className="cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-950"
                >
                  <Trash2 className="h-3 w-3 mr-2" />
                  删除记事本
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex items-center gap-4 text-xs text-gray-400">
          <span>
            更新于 {formatDistanceToNow(new Date(notebook.updated_at), {
              addSuffix: true,
              locale: zhCN,
            })}
          </span>
          {notebook.tags && notebook.tags.length > 0 && (
            <div className="flex gap-1">
              {notebook.tags.slice(0, 2).map((tag, index) => (
                <Badge key={index} variant="secondary" className="text-xs">
                  {tag}
                </Badge>
              ))}
              {notebook.tags.length > 2 && (
                <Badge variant="secondary" className="text-xs">
                  +{notebook.tags.length - 2}
                </Badge>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}, (prev, next) => {
  // ✅ 自定义比较函数,只比较影响UI的关键字段
  return (
    prev.notebook.id === next.notebook.id &&
    prev.notebook.title === next.notebook.title &&
    prev.notebook.is_favorite === next.notebook.is_favorite &&
    prev.notebook.updated_at === next.notebook.updated_at &&
    prev.notebook.category === next.notebook.category &&
    prev.notebook.tags?.join(',') === next.notebook.tags?.join(',')
  );
});

// ✅ 使用React.memo优化NotebookFavoriteView渲染性能
export const NotebookFavoriteView = memo(function NotebookFavoriteView({ notebooks }: NotebookFavoriteViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // 筛选收藏的记事本
  const favoriteNotebooks = useMemo(() => {
    return notebooks.filter(n => n.is_favorite === true);
  }, [notebooks]);

  // 按分类筛选后的记事本
  const filteredNotebooks = useMemo(() => {
    if (!selectedCategory) {
      return favoriteNotebooks;
    }
    if (selectedCategory === 'uncategorized') {
      return favoriteNotebooks.filter(n => !n.category);
    }
    return favoriteNotebooks.filter(n => n.category === selectedCategory);
  }, [favoriteNotebooks, selectedCategory]);

  // 统计每个分类的收藏数量
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    NOTEBOOK_CATEGORIES.forEach(cat => {
      counts[cat.id] = favoriteNotebooks.filter(n => n.category === cat.id).length;
    });
    // 统计未分类的数量
    counts['uncategorized'] = favoriteNotebooks.filter(n => !n.category).length;
    return counts;
  }, [favoriteNotebooks]);

  // 处理分类选择
  const handleCategoryClick = (categoryId: string | null) => {
    setSelectedCategory(categoryId === selectedCategory ? null : categoryId);
  };

  if (favoriteNotebooks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Heart className="h-16 w-16 text-gray-400 mb-4" />
        <h3 className="text-lg font-medium text-gray-300 mb-2">暂无收藏的记事本</h3>
        <p className="text-sm text-gray-500">点击记事本卡片上的心形图标可以收藏记事本</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 分类筛选栏 */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 mr-4">
          <Filter className="h-4 w-4 text-gray-400" />
          <span className="text-sm text-gray-400">分类筛选:</span>
        </div>

        {/* 全部按钮 */}
        <Button
          variant={selectedCategory === null ? "default" : "outline"}
          size="sm"
          onClick={() => handleCategoryClick(null)}
          className={cn(
            "h-8 px-3 text-xs transition-all",
            selectedCategory === null
              ? "bg-[#3b82f6] hover:bg-[#2563eb] text-white"
              : "border-[#475569] hover:border-[#3b82f6] hover:text-[#3b82f6]"
          )}
        >
          全部收藏
          <Badge
            variant="secondary"
            className="ml-1.5 px-1 h-4 text-[10px] bg-opacity-30"
          >
            {favoriteNotebooks.length}
          </Badge>
        </Button>

        {/* 分类按钮 */}
        {NOTEBOOK_CATEGORIES.map(category => {
          const count = categoryCounts[category.id];
          if (count === 0) return null; // 不显示没有收藏的分类

          return (
            <Button
              key={category.id}
              variant={selectedCategory === category.id ? "default" : "outline"}
              size="sm"
              onClick={() => handleCategoryClick(category.id)}
              className={cn(
                "h-8 px-3 text-xs transition-all group",
                selectedCategory === category.id
                  ? "bg-[#3b82f6] hover:bg-[#2563eb] text-white"
                  : "border-[#475569] hover:border-[#3b82f6] hover:text-[#3b82f6]"
              )}
            >
              <span className={cn(
                "mr-1.5 transition-colors",
                selectedCategory === category.id ? "opacity-100" : "opacity-70 group-hover:opacity-100"
              )}>
                {category.icon}
              </span>
              {category.name}
              {count > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-1.5 px-1 h-4 text-[10px] bg-opacity-30"
                >
                  {count}
                </Badge>
              )}
            </Button>
          );
        })}

        {/* 未分类按钮 */}
        {categoryCounts['uncategorized'] > 0 && (
          <Button
            variant={selectedCategory === 'uncategorized' ? "default" : "outline"}
            size="sm"
            onClick={() => handleCategoryClick('uncategorized')}
            className={cn(
              "h-8 px-3 text-xs transition-all",
              selectedCategory === 'uncategorized'
                ? "bg-[#3b82f6] hover:bg-[#2563eb] text-white"
                : "border-[#475569] hover:border-[#3b82f6] hover:text-[#3b82f6]"
            )}
          >
            📂 未分类
            <Badge
              variant="secondary"
              className="ml-1.5 px-1 h-4 text-[10px] bg-opacity-30"
            >
              {categoryCounts['uncategorized']}
            </Badge>
          </Button>
        )}

        {/* 清除筛选按钮 */}
        {selectedCategory && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedCategory(null)}
            className="h-8 px-2 text-xs text-gray-400 hover:text-red-500"
          >
            <X className="h-3 w-3 mr-1" />
            清除筛选
          </Button>
        )}
      </div>

      {/* 当前筛选信息 */}
      {selectedCategory && (
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <span>当前筛选：</span>
          <Badge variant="secondary" className="bg-[#3b82f6]/20 text-[#3b82f6]">
            {selectedCategory === 'uncategorized'
              ? '未分类'
              : NOTEBOOK_CATEGORIES.find(c => c.id === selectedCategory)?.name}
          </Badge>
          <span className="text-gray-500">
            ({filteredNotebooks.length} 个记事本)
          </span>
        </div>
      )}

      {/* 记事本列表 */}
      {filteredNotebooks.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredNotebooks.map((notebook: any) => (
            <FavoriteNotebookCard key={notebook.id} notebook={notebook} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-12">
          <Filter className="h-12 w-12 text-gray-500 mb-3" />
          <p className="text-gray-400">
            该分类下暂无收藏的记事本
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedCategory(null)}
            className="mt-3 text-xs"
          >
            查看全部收藏
          </Button>
        </div>
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  // ✅ 自定义比较函数,避免notebooks数组变化时的无效渲染
  // zustand会在数据变化时提供新的数组引用,引用比较已经足够
  return prevProps.notebooks === nextProps.notebooks;
});