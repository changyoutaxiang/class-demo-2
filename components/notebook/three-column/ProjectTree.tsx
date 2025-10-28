'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { ChevronRight, ChevronDown, Star, Folder, FileText, FolderOpen, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
// import { useNotebooks } from '@/hooks/useNotebooks'; // 🚀 性能优化: 移除，改用 props
import { useProjectStore } from '@/lib/stores/projectStore';
import { useNotebookFilters } from '@/hooks/notebook/useNotebookFilters';
import { usePrefetchNotebooks } from '@/hooks/notebook/usePrefetchNotebooks';
import type { NotebookWithRelations } from '@/types/notebook';

export type NotebookDropTarget =
  | { kind: 'project'; projectId: string; projectGroupId?: string | null }
  | { kind: 'group'; groupId: string }
  | { kind: 'independent' }
  | { kind: 'trash' };

// 🚀 性能优化: 防抖工具函数（带清理机制，防止内存泄漏）
function debounce<T extends (...args: any[]) => void>(
  func: T,
  wait: number
): {
  debounced: (...args: Parameters<T>) => void;
  cancel: () => void;
} {
  let timeoutId: NodeJS.Timeout | null = null;

  const cancel = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  const debounced = (...args: Parameters<T>) => {
    cancel();
    timeoutId = setTimeout(() => {
      func(...args);
      timeoutId = null;
    }, wait);
  };

  return { debounced, cancel };
}

// 🔧 修复: 提取为独立组件以符合 React Hooks 规则
interface PrefetchOptions {
  priority?: 'low' | 'normal' | 'high';
  force?: boolean;
  staleTime?: number;
}

interface TreeNodeItemProps {
  node: TreeNode;
  level: number;
  isCollapsed: boolean;
  isSelected: boolean;
  hasChildren: boolean;
  isExpanded: boolean;
  onSelect: (id: string, type: string) => void;
  toggleNode: (id: string) => void;
  getIcon: (node: TreeNode) => React.ReactNode;
  prefetchByProject: (projectId: string, options?: PrefetchOptions) => void;
  prefetchList: (filters: any, options?: PrefetchOptions) => void;
  renderChildren?: () => React.ReactNode;
}

interface TreeNodeItemBaseProps extends TreeNodeItemProps {
  dropRef?: (element: HTMLButtonElement | null) => void;
  isOver?: boolean;
}

const TreeNodeItemBase: React.FC<TreeNodeItemBaseProps> = ({
  node,
  level,
  isCollapsed,
  isSelected,
  hasChildren,
  isExpanded,
  onSelect,
  toggleNode,
  getIcon,
  prefetchByProject,
  prefetchList,
  renderChildren,
  dropRef,
  isOver = false,
}) => {
  // 🚀 性能优化: 延迟预热 + 防抖处理 + 清理机制
  // 注意：必须在所有条件返回之前调用 Hooks（React Hooks 规则）
  const debouncedPrefetch = useMemo(
    () => {
      const prefetch = () => {
        if (node.type === 'project') {
          prefetchByProject(node.id, { priority: 'low' });
        } else if (node.type === 'favorites') {
          prefetchList({ is_favorite: true }, { priority: 'low' });
        } else if (node.type === 'trash') {
          prefetchList({ is_archived: true }, { priority: 'low' });
        } else if (node.type === 'folder' && node.id === 'all') {
          prefetchList({}, { priority: 'low' });
        }
      };

      return debounce(prefetch, 500);
    },
    [node.id, node.type, prefetchByProject, prefetchList]
  );

  // 清理副作用：组件卸载时取消待执行的 prefetch
  useEffect(() => {
    return () => {
      debouncedPrefetch.cancel();
    };
  }, [debouncedPrefetch]);

  const handleMouseEnter = useCallback(() => {
    debouncedPrefetch.debounced();
  }, [debouncedPrefetch]);

  // ✅ 修复无限循环: 使用 useCallback 包装 onClick 处理器
  const handleClickCollapsed = useCallback(() => {
    onSelect(node.id, node.type);
  }, [onSelect, node.id, node.type]);

  const handleClickExpanded = useCallback(() => {
    if (hasChildren) {
      toggleNode(node.id);
    }
    onSelect(node.id, node.type);
  }, [hasChildren, toggleNode, onSelect, node.id, node.type]);

  // 折叠模式下的渲染
  if (isCollapsed) {
    return (
      <div key={node.id}>
        <button
          ref={dropRef}
          onClick={handleClickCollapsed}
          className={cn(
            'w-full flex items-center justify-center p-2 rounded-lg transition-colors',
            'hover:bg-accent',
            isSelected && 'bg-accent text-accent-foreground',
            !isSelected && 'text-gray-300',
            isOver && 'bg-primary/10 text-primary'
          )}
          title={node.name}
        >
          <span className="shrink-0">{getIcon(node)}</span>
        </button>
      </div>
    );
  }

  // 展开模式下的渲染
  return (
    <div key={node.id}>
      <button
        ref={dropRef}
        onClick={handleClickExpanded}
        onMouseEnter={handleMouseEnter}
        className={cn(
          'w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors',
          'hover:bg-accent',
          isSelected && 'bg-accent text-accent-foreground',
          !isSelected && 'text-gray-300',
          isOver && 'bg-primary/10 text-primary'
        )}
        style={{ paddingLeft: `${level * 12 + 12}px` }}
      >
        {hasChildren && (
          <span className="shrink-0">
            {isExpanded ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </span>
        )}
        <span className="shrink-0">{getIcon(node)}</span>
        <span className="flex-1 text-left truncate">{node.name}</span>
        {node.count !== undefined && node.count > 0 && (
          <span className="shrink-0 text-xs text-muted-foreground">
            {node.count}
          </span>
        )}
      </button>

      {renderChildren && renderChildren()}
    </div>
  );
};

const TreeNodeItemDroppable: React.FC<TreeNodeItemProps> = (props) => {
  const { node } = props;
  const { isOver, setNodeRef } = useDroppable({
    id: node.id,
    disabled: !node.dropTarget,
    data: node.dropTarget,
  });
  return <TreeNodeItemBase {...props} dropRef={setNodeRef} isOver={isOver} />;
};

const TreeNodeItemStatic: React.FC<TreeNodeItemProps> = (props) => (
  <TreeNodeItemBase {...props} dropRef={undefined} isOver={false} />
);

interface TreeNode {
  id: string;
  name: string;
  type: 'folder' | 'notebook' | 'favorites' | 'trash' | 'project';
  count?: number;
  children?: TreeNode[];
  isFavorite?: boolean;
  icon?: string;
  dropTarget?: NotebookDropTarget;
}

interface ProjectTreeProps {
  selectedId: string | null;
  onSelect: (id: string, type: string) => void;
  /** 是否处于折叠状态 (仅显示图标) */
  isCollapsed?: boolean;
  /** 🚀 性能优化: 从父组件传入，避免重复请求 */
  notebooks?: NotebookWithRelations[];
  enableDroppable?: boolean;
}

export function ProjectTree({ selectedId, onSelect, isCollapsed = false, notebooks = [], enableDroppable = true }: ProjectTreeProps) {
  // 🚀 性能优化: 移除重复的 useNotebooks 调用，使用传入的 notebooks
  // const { data: notebooks = [], isLoading: isLoadingNotebooks } = useNotebooks();
  const { projects, projectGroups, isLoading: isLoadingProjects, fetchAll } = useProjectStore();

  // Week 3 Day 5: 缓存预热 Hook
  const { prefetchByProject, prefetchList } = usePrefetchNotebooks();

  // 🔴 使用统一的筛选逻辑 Hook
  const {
    activeNotebooks,
    favoriteCount,
    archivedCount,
    independentCount,
    getProjectNotebookCount,
    getGroupNotebookCount,
  } = useNotebookFilters({
    notebooks,
    projects,
    projectGroups,
  });

  // 默认展开"收藏"和"全部笔记"
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set(['favorites', 'all']));

  // 加载项目和项目组（使用共享store）
  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // 🔴 构建带有项目组的树形结构（使用统一筛选逻辑）
  const buildProjectsTree = (): TreeNode[] => {
    // 按项目组分组项目
    const groupedProjects = new Map<string, typeof projects>();
    const ungroupedProjects: typeof projects = [];

    projects.forEach(project => {
      if (project.project_group_id) {
        if (!groupedProjects.has(project.project_group_id)) {
          groupedProjects.set(project.project_group_id, []);
        }
        groupedProjects.get(project.project_group_id)!.push(project);
      } else {
        ungroupedProjects.push(project);
      }
    });

    // 构建项目组节点
    const projectGroupNodes: TreeNode[] = projectGroups.map(group => ({
      id: `group-${group.id}`,
      name: group.name,
      type: 'folder' as const,
      icon: group.icon,
      // 🟡 使用统一的 getGroupNotebookCount（包含孤儿笔记）
      count: getGroupNotebookCount(group.id),
      dropTarget: { kind: 'group', groupId: group.id },
      children: (groupedProjects.get(group.id) || []).map(project => ({
        id: project.id,
        name: project.name,
        type: 'project' as const,
        icon: project.icon,
        // 🟡 使用统一的 getProjectNotebookCount
        count: getProjectNotebookCount(project.id),
        dropTarget: { kind: 'project', projectId: project.id, projectGroupId: project.project_group_id || null },
      })),
    }));

    // 添加未分组的项目（不应该存在，但做容错处理）
    const ungroupedNodes: TreeNode[] = ungroupedProjects.map(project => ({
      id: project.id,
      name: project.name,
      type: 'project' as const,
      icon: project.icon,
      count: getProjectNotebookCount(project.id),
      dropTarget: { kind: 'project', projectId: project.id, projectGroupId: project.project_group_id || null },
    }));

    return [...projectGroupNodes, ...ungroupedNodes];
  };

  // 🔴 构建树形结构数据（统一使用筛选结果）
  const treeData: TreeNode[] = [
    {
      id: 'favorites',
      name: '收藏',
      type: 'favorites',
      count: favoriteCount,
    },
    {
      id: 'all',
      name: '全部笔记',
      type: 'folder',
      count: activeNotebooks.length,
    },
    // 项目组和项目（使用统一筛选逻辑）
    ...buildProjectsTree(),
    {
      id: 'independent',
      name: '独立记事',
      type: 'folder',
      count: independentCount,
      dropTarget: { kind: 'independent' },
    },
    {
      id: 'trash',
      name: '最近删除',
      type: 'trash',
      count: archivedCount,
      dropTarget: { kind: 'trash' },
    },
  ];

  const toggleNode = (id: string) => {
    const newExpanded = new Set(expandedNodes);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedNodes(newExpanded);
  };

  const getIcon = (node: TreeNode) => {
    switch (node.type) {
      case 'favorites':
        return <Star className="h-4 w-4 text-yellow-500" />;
      case 'trash':
        return <Trash2 className="h-4 w-4 text-red-500" />;
      case 'project':
        // 🟢 安全渲染 icon：确保 icon 是字符串且不为空
        if (node.icon && typeof node.icon === 'string' && node.icon.trim()) {
          return <span className="text-sm">{node.icon}</span>;
        }
        return <Folder className="h-4 w-4 text-blue-500" />;
      case 'folder':
        // 🟢 安全渲染 icon：对于文件夹类型也检查 icon
        if (node.icon && typeof node.icon === 'string' && node.icon.trim()) {
          return <span className="text-sm">{node.icon}</span>;
        }
        return expandedNodes.has(node.id) ? (
          <FolderOpen className="h-4 w-4 text-blue-500" />
        ) : (
          <Folder className="h-4 w-4 text-blue-500" />
        );
      case 'notebook':
        return <FileText className="h-4 w-4 text-gray-400" />;
      default:
        return <Folder className="h-4 w-4 text-gray-400" />;
    }
  };

  const TreeNodeComponent = enableDroppable ? TreeNodeItemDroppable : TreeNodeItemStatic;

  const renderNode = (node: TreeNode, level: number = 0) => {
    const isExpanded = expandedNodes.has(node.id);
    const isSelected = selectedId === node.id;
    const hasChildren = !!(node.children && node.children.length > 0);

    return (
      <TreeNodeComponent
        key={node.id}
        node={node}
        level={level}
        isCollapsed={isCollapsed}
        isSelected={isSelected}
        hasChildren={hasChildren}
        isExpanded={isExpanded}
        onSelect={onSelect}
        toggleNode={toggleNode}
        getIcon={getIcon}
        prefetchByProject={prefetchByProject}
        prefetchList={prefetchList}
        renderChildren={
          hasChildren && isExpanded
            ? () => (
                <div className="ml-2">
                  {node.children!.map((child) => (
                    <React.Fragment key={child.id}>
                      {renderNode(child, level + 1)}
                    </React.Fragment>
                  ))}
                </div>
              )
            : undefined
        }
      />
    );
  };

  return (
    <div className="h-full flex flex-col bg-background">
      {/* 树形结构 */}
      <div className={cn(
        'flex-1 overflow-y-auto',
        isCollapsed ? 'p-1' : 'p-2 pt-3'
      )}>
        {isLoadingProjects ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground text-sm">
            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
            {!isCollapsed && '加载中...'}
          </div>
        ) : isCollapsed ? (
          // 折叠模式：只显示顶层节点的图标
          <div className="flex flex-col gap-1">
            {treeData.map((node) => (
              <React.Fragment key={node.id}>
                {renderNode(node)}
              </React.Fragment>
            ))}
          </div>
        ) : (
          // 展开模式：显示完整树形结构
          <>
            {treeData.map((node) => (
              <React.Fragment key={node.id}>
                {renderNode(node)}
              </React.Fragment>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
