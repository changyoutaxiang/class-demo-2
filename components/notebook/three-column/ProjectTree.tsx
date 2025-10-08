'use client';

import { useState } from 'react';
import { ChevronRight, ChevronDown, Star, Folder, FileText, FolderOpen, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TreeNode {
  id: string;
  name: string;
  type: 'folder' | 'notebook' | 'favorites' | 'trash';
  count?: number;
  children?: TreeNode[];
  isFavorite?: boolean;
}

interface ProjectTreeProps {
  selectedId: string | null;
  onSelect: (id: string, type: string) => void;
}

// 模拟数据 - 后续会从 API 加载
const mockTreeData: TreeNode[] = [
  {
    id: 'favorites',
    name: '收藏',
    type: 'favorites',
    count: 3,
    children: [],
  },
  {
    id: 'all',
    name: '全部笔记',
    type: 'folder',
    count: 12,
  },
  {
    id: 'independent',
    name: '独立记事',
    type: 'folder',
    count: 5,
  },
  {
    id: 'trash',
    name: '最近删除',
    type: 'trash',
    count: 2,
  },
];

export function ProjectTree({ selectedId, onSelect }: ProjectTreeProps) {
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set(['favorites', 'all']));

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
      case 'folder':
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

  const renderNode = (node: TreeNode, level: number = 0) => {
    const isExpanded = expandedNodes.has(node.id);
    const isSelected = selectedId === node.id;
    const hasChildren = node.children && node.children.length > 0;

    return (
      <div key={node.id}>
        <button
          onClick={() => {
            if (hasChildren) {
              toggleNode(node.id);
            }
            onSelect(node.id, node.type);
          }}
          className={cn(
            'w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors',
            'hover:bg-accent',
            isSelected && 'bg-accent text-accent-foreground',
            !isSelected && 'text-gray-300'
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
        
        {hasChildren && isExpanded && (
          <div className="ml-2">
            {node.children!.map((child) => renderNode(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col bg-background border-r border-border">
      {/* 头部 */}
      <div className="px-4 py-3 border-b border-border">
        <h2 className="font-semibold text-sm text-gray-300">记事本</h2>
      </div>

      {/* 树形结构 */}
      <div className="flex-1 overflow-y-auto p-2">
        {mockTreeData.map((node) => renderNode(node))}
      </div>
    </div>
  );
}
