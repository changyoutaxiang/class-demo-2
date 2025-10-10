'use client';

import { useState, useMemo } from 'react';
import { useNotebookStore } from '@/store/notebookStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  LayoutGrid,
  Search,
  SortAsc,
  Filter,
  Plus,
  Clock,
  Star,
  Tag,
  FileText,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';

interface GalleryViewProps {
  selectedProjectOrGroupId: string | null;
  projects: any[];
  onSelectNotebook: (id: string) => void;
  onCreateNotebook: () => void;
  onSwitchToDefault?: () => void;
}

export function GalleryView({
  selectedProjectOrGroupId,
  projects,
  onSelectNotebook,
  onCreateNotebook,
  onSwitchToDefault,
}: GalleryViewProps) {
  const { notebooks } = useNotebookStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'title'>('updated');
  const [filterBy, setFilterBy] = useState<'all' | 'favorites' | 'recent'>('all');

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

    // 额外过滤
    if (filterBy === 'favorites') {
      filtered = filtered.filter((nb) => nb.is_favorite);
    } else if (filterBy === 'recent') {
      const threeDaysAgo = new Date();
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
      filtered = filtered.filter((nb) => new Date(nb.updated_at) > threeDaysAgo);
    }

    // 排序
    filtered.sort((a, b) => {
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      } else if (sortBy === 'created') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      } else {
        // updated
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      }
    });

    return filtered;
  }, [notebooks, selectedProjectOrGroupId, searchQuery, sortBy, filterBy]);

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

  return (
    <div className="h-full flex flex-col bg-background">
      {/* 顶部工具栏 */}
      <div className="flex-shrink-0 border-b border-border px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          {/* 左侧：视图标识和搜索 */}
          <div className="flex items-center gap-4 flex-1">
            <div className="flex items-center gap-2 text-muted-foreground">
              <LayoutGrid className="h-5 w-5" />
              <span className="font-medium">画廊</span>
            </div>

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

          {/* 右侧：排序、筛选、新建 */}
          <div className="flex items-center gap-2">
            {/* 筛选 */}
            <Select value={filterBy} onValueChange={(v: any) => setFilterBy(v)}>
              <SelectTrigger className="w-28 h-9">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部</SelectItem>
                <SelectItem value="favorites">收藏</SelectItem>
                <SelectItem value="recent">最近</SelectItem>
              </SelectContent>
            </Select>

            {/* 排序 */}
            <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
              <SelectTrigger className="w-32 h-9">
                <SortAsc className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="updated">最近更新</SelectItem>
                <SelectItem value="created">创建时间</SelectItem>
                <SelectItem value="title">标题</SelectItem>
              </SelectContent>
            </Select>

            {/* 新建按钮 */}
            <Button onClick={onCreateNotebook} size="sm" className="h-9">
              <Plus className="h-4 w-4 mr-1" />
              新建
            </Button>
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
                    // 点击卡片后自动切换回默认视图以便编辑
                    onSwitchToDefault?.();
                  }}
                  className={cn(
                    'group relative bg-card border border-border rounded-lg p-5 cursor-pointer transition-all duration-200',
                    'hover:shadow-lg hover:border-primary/50 hover:-translate-y-1'
                  )}
                >
                  {/* 标题 */}
                  <h3 className="font-semibold text-lg mb-3 line-clamp-2 group-hover:text-primary transition-colors">
                    {notebook.title}
                  </h3>

                  {/* 标签 */}
                  {notebook.tags && notebook.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {notebook.tags.slice(0, 3).map((tag, idx) => (
                        <span
                          key={idx}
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
                  <p className="text-sm text-muted-foreground line-clamp-4 mb-4">
                    {getPreview(notebook.content || '')}
                  </p>

                  {/* 底部信息 */}
                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-3 border-t border-border">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDistanceToNow(new Date(notebook.updated_at), {
                          addSuffix: true,
                          locale: zhCN,
                        })}
                      </span>
                      {notebook.is_favorite && (
                        <Star className="h-3.5 w-3.5 text-yellow-500 fill-yellow-500" />
                      )}
                    </div>

                    {/* 类型标签 */}
                    {notebook.type && (
                      <span className="text-xs bg-muted px-2 py-0.5 rounded">
                        {getTypeLabel(notebook.type)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// 类型标签映射
function getTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    project_overview: '项目概览',
    meeting: '会议',
    decision: '决策',
    risk: '风险',
    lesson: '经验',
    task_detail: '任务',
    problem_solving: '问题',
    technical_spec: '技术',
    progress_report: '进度',
  };
  return labels[type] || type;
}
