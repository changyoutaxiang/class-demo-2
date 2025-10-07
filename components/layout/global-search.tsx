"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Search, X, FolderOpen, FileText, Hash, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

interface SearchResult {
  id: string;
  type: "project" | "task" | "subtask";
  name: string;
  description?: string;
  status?: string;
  priority?: string;
  projectName?: string;
  projectId?: string;
  taskName?: string;
  taskId?: string;
}

export function GlobalSearch() {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  // 键盘快捷键 Cmd+K 或 Ctrl+K 打开搜索
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsOpen(true);
      }

      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // 搜索功能
  const performSearch = useCallback(async (term: string) => {
    if (!term.trim()) {
      setResults([]);
      return;
    }

    setLoading(true);
    try {
      const searchResults: SearchResult[] = [];

      // 搜索项目
      const { data: projects } = await supabase
        .from("projects")
        .select("id, name, description, status, project_groups(name)")
        .or(`name.ilike.%${term}%,description.ilike.%${term}%`)
        .limit(5);

      if (projects) {
        projects.forEach((project) => {
          searchResults.push({
            id: project.id,
            type: "project",
            name: project.name,
            description: project.description ?? undefined,
            status: project.status ?? undefined,
          });
        });
      }

      // 搜索任务
      const { data: tasks } = await supabase
        .from("tasks")
        .select("id, name, description, status, priority, project:projects(id, name)")
        .or(`name.ilike.%${term}%,description.ilike.%${term}%`)
        .limit(5);

      if (tasks) {
        tasks.forEach((task) => {
          searchResults.push({
            id: task.id,
            type: "task",
            name: task.name,
            description: task.description ?? undefined,
            status: task.status ?? undefined,
            priority: task.priority ?? undefined,
            projectName: task.project?.name,
            projectId: task.project?.id,
          });
        });
      }

      // 搜索子任务
      const { data: subtasks } = await supabase
        .from("subtasks")
        .select("id, name, description, status, priority, task:tasks(id, name, project:projects(id, name))")
        .or(`name.ilike.%${term}%,description.ilike.%${term}%`)
        .limit(5);

      if (subtasks) {
        subtasks.forEach((subtask) => {
          searchResults.push({
            id: subtask.id,
            type: "subtask",
            name: subtask.name,
            description: subtask.description ?? undefined,
            status: subtask.status ?? undefined,
            priority: subtask.priority ?? undefined,
            taskName: subtask.task?.name,
            taskId: subtask.task?.id,
            projectName: subtask.task?.project?.name,
            projectId: subtask.task?.project?.id,
          });
        });
      }

      setResults(searchResults);
      setSelectedIndex(0);
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // 防抖搜索
  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      performSearch(searchTerm);
    }, 300);

    return () => clearTimeout(debounceTimer);
  }, [searchTerm, performSearch]);

  // 处理选择结果
  const handleSelectResult = (result: SearchResult) => {
    setIsOpen(false);
    setSearchTerm("");
    setResults([]);

    switch (result.type) {
      case "project":
        router.push(`/projects/${result.id}`);
        break;
      case "task":
        if (result.projectId) {
          router.push(`/kanban?projectId=${result.projectId}&taskId=${result.id}`);
        }
        break;
      case "subtask":
        if (result.projectId) {
          router.push(`/kanban?projectId=${result.projectId}&taskId=${result.taskId}`);
        }
        break;
    }
  };

  // 键盘导航
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && results[selectedIndex]) {
      e.preventDefault();
      handleSelectResult(results[selectedIndex]);
    }
  };

  const getIcon = (type: SearchResult["type"]) => {
    switch (type) {
      case "project":
        return <FolderOpen className="h-4 w-4" />;
      case "task":
        return <FileText className="h-4 w-4" />;
      case "subtask":
        return <Hash className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "done":
      case "completed":
        return "bg-green-500";
      case "in_progress":
        return "bg-blue-500";
      case "blocked":
        return "bg-red-500";
      default:
        return "bg-gray-500";
    }
  };

  return (
    <>
      {/* 搜索触发器 - 响应式优化 */}
      <div
        className="relative flex-1 max-w-xl cursor-pointer"
        onClick={() => setIsOpen(true)}
      >
        <Search className="absolute left-2.5 md:left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
        <div className="pl-9 md:pl-10 pr-3 md:pr-20 py-2 bg-[#0f172a] border border-[#475569] rounded-md text-gray-400 text-sm md:text-base truncate">
          <span className="hidden sm:inline">搜索项目、任务...</span>
          <span className="sm:hidden">搜索...</span>
        </div>
        {/* 键盘快捷键提示 - 仅桌面端显示 */}
        <div className="hidden md:block absolute right-3 top-1/2 transform -translate-y-1/2">
          <kbd className="px-2 py-1 text-xs font-semibold text-gray-400 bg-[#1e293b] border border-[#475569] rounded">
            ⌘K
          </kbd>
        </div>
      </div>

      {/* 搜索对话框 */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-2xl bg-[#1e293b] border-[#475569] p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>全局搜索</DialogTitle>
            <DialogDescription>
              搜索项目、任务或子任务
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center px-4 py-3 border-b border-[#475569]">
            <Search className="h-5 w-5 text-gray-400 mr-3" />
            <Input
              ref={inputRef}
              type="text"
              placeholder="搜索项目、任务或子任务..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 border-0 bg-transparent text-white placeholder-gray-400 focus:outline-none focus:ring-0"
              autoFocus
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="p-1 hover:bg-[#475569] rounded"
              >
                <X className="h-4 w-4 text-gray-400" />
              </button>
            )}
          </div>

          <div className="max-h-[400px] overflow-y-auto">
            {loading && (
              <div className="p-4 text-center text-gray-400">搜索中...</div>
            )}

            {!loading && searchTerm && results.length === 0 && (
              <div className="p-4 text-center text-gray-400">
                没有找到相关结果
              </div>
            )}

            {!loading && results.length > 0 && (
              <div className="py-2">
                {results.map((result, index) => (
                  <button
                    key={`${result.type}-${result.id}`}
                    onClick={() => handleSelectResult(result)}
                    className={cn(
                      "w-full px-4 py-3 flex items-center justify-between hover:bg-[#475569]/50 transition-colors",
                      selectedIndex === index && "bg-[#475569]/50"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="text-gray-400">{getIcon(result.type)}</div>
                      <div className="text-left">
                        <div className="text-white font-medium">{result.name}</div>
                        <div className="text-sm text-gray-400 flex items-center gap-2 mt-1">
                          <span className="capitalize">{result.type}</span>
                          {result.projectName && (
                            <>
                              <span>•</span>
                              <span>{result.projectName}</span>
                            </>
                          )}
                          {result.taskName && (
                            <>
                              <span>•</span>
                              <span>{result.taskName}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {result.status && (
                        <div className={cn("w-2 h-2 rounded-full", getStatusColor(result.status))} />
                      )}
                      <ArrowRight className="h-4 w-4 text-gray-400" />
                    </div>
                  </button>
                ))}
              </div>
            )}

            {!searchTerm && (
              <div className="p-4 text-center text-gray-400">
                输入关键词开始搜索
              </div>
            )}
          </div>

          <div className="px-4 py-2 border-t border-[#475569] text-xs text-gray-400 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <span>↑↓ 导航</span>
              <span>↵ 选择</span>
              <span>ESC 关闭</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}