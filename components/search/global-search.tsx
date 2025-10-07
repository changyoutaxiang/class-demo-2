'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { createBrowserClient } from '@supabase/ssr';
import { useRouter } from 'next/navigation';
import { useDebounce } from '@/hooks/use-debounce';
import {
  Search,
  FileText,
  FolderOpen,
  CheckSquare,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Calendar,
  Tag,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Clock,
  ArrowRight,
  Loader2,
  X
} from 'lucide-react';

interface SearchResult {
  id: string;
  type: 'project' | 'task' | 'subtask' | 'file';
  title: string;
  description?: string;
  path?: string;
  status?: string;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
  highlight?: {
    title?: string;
    description?: string;
  };
}

interface GlobalSearchProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GlobalSearch({ isOpen, onClose }: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeTab, setActiveTab] = useState('all');

  const debouncedQuery = useDebounce(query, 300);
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  // 搜索函数
  const performSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([]);
      return;
    }

    setLoading(true);
    try {
      const searchResults: SearchResult[] = [];

      // 并行搜索所有类型
      const [projects, tasks, subtasks] = await Promise.all([
        // 搜索项目
        supabase
          .from('projects')
          .select('*')
          .eq('is_archived', false)  // ✅ 搜索时排除归档项目
          .or(`name.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`)
          .limit(10),

        // 搜索任务
        supabase
          .from('tasks')
          .select(`
            *,
            project:projects (id, name)
          `)
          .or(`title.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`)
          .limit(10),

        // 搜索子任务
        supabase
          .from('subtasks')
          .select(`
            *,
            task:tasks (id, title, project_id)
          `)
          .or(`title.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`)
          .limit(10),
      ]);

      // 处理项目结果
      if (projects.data) {
        projects.data.forEach((project: any) => {
          searchResults.push({
            id: project.id,
            type: 'project',
            title: project.name,
            description: project.description,
            status: project.status,
            tags: project.tags,
            createdAt: project.created_at,
            updatedAt: project.updated_at,
            highlight: {
              title: highlightMatch(project.name, searchQuery),
              description: project.description ? highlightMatch(project.description, searchQuery) : undefined,
            },
          });
        });
      }

      // 处理任务结果
      if (tasks.data) {
        tasks.data.forEach((task: any) => {
          searchResults.push({
            id: task.id,
            type: 'task',
            title: task.title,
            description: task.description,
            path: task.project?.name,
            status: task.status,
            tags: task.tags,
            createdAt: task.created_at,
            updatedAt: task.updated_at,
            highlight: {
              title: highlightMatch(task.title, searchQuery),
              description: task.description ? highlightMatch(task.description, searchQuery) : undefined,
            },
          });
        });
      }

      // 处理子任务结果
      if (subtasks.data) {
        subtasks.data.forEach((subtask: any) => {
          searchResults.push({
            id: subtask.id,
            type: 'subtask',
            title: subtask.title,
            description: subtask.description,
            path: subtask.task?.title,
            status: subtask.completed ? 'completed' : 'pending',
            createdAt: subtask.created_at,
            updatedAt: subtask.updated_at,
            highlight: {
              title: highlightMatch(subtask.title, searchQuery),
              description: subtask.description ? highlightMatch(subtask.description, searchQuery) : undefined,
            },
          });
        });
      }

      // 按相关性和时间排序
      searchResults.sort((a, b) => {
        // 优先显示标题匹配的结果
        const aInTitle = a.title.toLowerCase().includes(searchQuery.toLowerCase());
        const bInTitle = b.title.toLowerCase().includes(searchQuery.toLowerCase());
        if (aInTitle && !bInTitle) return -1;
        if (!aInTitle && bInTitle) return 1;

        // 其次按更新时间排序
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });

      setResults(searchResults);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  // 高亮匹配文本
  const highlightMatch = (text: string, query: string): string => {
    if (!query) return text;

    const regex = new RegExp(`(${query})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
  };

  // 监听搜索查询变化
  useEffect(() => {
    if (debouncedQuery) {
      performSearch(debouncedQuery);
    } else {
      setResults([]);
    }
  }, [debouncedQuery, performSearch]);

  // 处理选择结果
  const handleSelectResult = (result: SearchResult) => {
    onClose();

    switch (result.type) {
      case 'project':
        router.push(`/projects?id=${result.id}`);
        break;
      case 'task':
        router.push(`/kanban?task=${result.id}`);
        break;
      case 'subtask':
        router.push(`/tasks?subtask=${result.id}`);
        break;
    }
  };

  // 键盘导航
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex((prev) => Math.min(prev + 1, results.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex((prev) => Math.max(prev - 1, 0));
          break;
        case 'Enter':
          e.preventDefault();
          if (results[selectedIndex]) {
            handleSelectResult(results[selectedIndex]);
          }
          break;
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, selectedIndex, results, onClose]);

  // 自动聚焦输入框
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // 过滤结果
  const filteredResults = activeTab === 'all'
    ? results
    : results.filter(r => r.type === activeTab);

  // 获取类型图标
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'project':
        return <FolderOpen className="w-4 h-4" />;
      case 'task':
        return <CheckSquare className="w-4 h-4" />;
      case 'subtask':
        return <FileText className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  // 获取状态颜色
  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'completed':
        return 'text-green-500';
      case 'in_progress':
        return 'text-blue-500';
      case 'blocked':
        return 'text-red-500';
      default:
        return 'text-gray-500';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[80vh] p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle className="sr-only">全局搜索</DialogTitle>
          <DialogDescription className="sr-only">
            搜索项目、任务、文件等内容
          </DialogDescription>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索项目、任务、文件..."
              className="pl-10 pr-10 h-12 text-lg"
              autoFocus
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          {query && (
            <>
              <Tabs value={activeTab} onValueChange={setActiveTab} className="px-6 pt-4">
                <TabsList className="grid grid-cols-4 w-[400px]">
                  <TabsTrigger value="all">
                    全部 ({results.length})
                  </TabsTrigger>
                  <TabsTrigger value="project">
                    项目 ({results.filter(r => r.type === 'project').length})
                  </TabsTrigger>
                  <TabsTrigger value="task">
                    任务 ({results.filter(r => r.type === 'task').length})
                  </TabsTrigger>
                  <TabsTrigger value="subtask">
                    子任务 ({results.filter(r => r.type === 'subtask').length})
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <ScrollArea className="h-[400px] px-6 pb-6">
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin" />
                  </div>
                ) : filteredResults.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    {query ? '没有找到相关结果' : '输入关键词开始搜索'}
                  </div>
                ) : (
                  <div className="space-y-2 mt-4">
                    {filteredResults.map((result, index) => (
                      <div
                        key={`${result.type}-${result.id}`}
                        className={`group flex items-start gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                          index === selectedIndex
                            ? 'bg-muted'
                            : 'hover:bg-muted/50'
                        }`}
                        onClick={() => handleSelectResult(result)}
                      >
                        <div className="mt-1">{getTypeIcon(result.type)}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="font-medium truncate"
                              dangerouslySetInnerHTML={{
                                __html: result.highlight?.title || result.title,
                              }}
                            />
                            {result.status && (
                              <Badge
                                variant="outline"
                                className={`text-xs ${getStatusColor(result.status)}`}
                              >
                                {result.status}
                              </Badge>
                            )}
                          </div>
                          {result.description && (
                            <p
                              className="text-sm text-muted-foreground truncate mt-1"
                              dangerouslySetInnerHTML={{
                                __html: result.highlight?.description || result.description,
                              }}
                            />
                          )}
                          {result.path && (
                            <p className="text-xs text-muted-foreground mt-1">
                              {result.path}
                            </p>
                          )}
                          {result.tags && result.tags.length > 0 && (
                            <div className="flex items-center gap-1 mt-2">
                              <Tag className="w-3 h-3 text-muted-foreground" />
                              {result.tags.map((tag: any) => (
                                <Badge key={tag} variant="secondary" className="text-xs">
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </>
          )}
        </div>

        <div className="px-6 py-3 border-t text-xs text-muted-foreground">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <span>
                <kbd className="px-1.5 py-0.5 text-xs font-medium bg-muted rounded">↑↓</kbd> 导航
              </span>
              <span>
                <kbd className="px-1.5 py-0.5 text-xs font-medium bg-muted rounded">↵</kbd> 选择
              </span>
              <span>
                <kbd className="px-1.5 py-0.5 text-xs font-medium bg-muted rounded">Esc</kbd> 关闭
              </span>
            </div>
            {results.length > 0 && (
              <span>{results.length} 个结果</span>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}