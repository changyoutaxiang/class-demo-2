'use client';

import React, { useState, useEffect } from 'react';
import { ChevronRight, ChevronDown, Star, Folder, FileText, FolderOpen, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNotebookStore } from '@/store/notebookStore';

interface ProjectGroup {
  id: string;
  name: string;
  icon?: string;
}

interface Project {
  id: string;
  name: string;
  icon?: string;
  project_group_id?: string;
}

interface TreeNode {
  id: string;
  name: string;
  type: 'folder' | 'notebook' | 'favorites' | 'trash' | 'project';
  count?: number;
  children?: TreeNode[];
  isFavorite?: boolean;
  icon?: string;
}

interface ProjectTreeProps {
  selectedId: string | null;
  onSelect: (id: string, type: string) => void;
  /** 是否处于折叠状态 (仅显示图标) */
  isCollapsed?: boolean;
}


export function ProjectTree({ selectedId, onSelect, isCollapsed = false }: ProjectTreeProps) {
  const { notebooks } = useNotebookStore();
  // 默认展开“收藏”和“全部笔记”
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set(['favorites', 'all']));
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);

  // 加载项目和项目组
  useEffect(() => {
    async function loadData() {
      setIsLoadingProjects(true);
      try {
        // 加载项目组
        const groupsResponse = await fetch('/api/project-groups');
        if (groupsResponse.ok) {
          const groupsData = await groupsResponse.json();
          const groups = groupsData.data?.groups || groupsData.groups || [];
          console.log('📁 加载项目组:', groups);
          setProjectGroups(groups);
        } else {
          console.error('❌ 加载项目组失败:', groupsResponse.status);
        }

        // 加载项目
        const projectsResponse = await fetch('/api/projects');
        if (projectsResponse.ok) {
          const projectsData = await projectsResponse.json();
          const projects = projectsData.data?.projects || projectsData.projects || [];
          console.log('📂 加载项目:', projects);
          setProjects(projects);
        } else {
          console.error('❌ 加载项目失败:', projectsResponse.status);
        }
      } catch (error) {
        console.error('加载数据失败:', error);
      } finally {
        setIsLoadingProjects(false);
      }
    }
    loadData();
  }, []);

  // 计算各个分类的笔记数量（排除已归档的）
  const activeNotebooks = notebooks.filter(n => !n.is_archived);
  const favoriteCount = notebooks.filter(n => n.is_favorite && !n.is_archived).length;
  const archivedCount = notebooks.filter(n => n.is_archived).length;
  const independentCount = activeNotebooks.filter(n => !n.project_id).length;

  // 构建带有项目组的树形结构
  const buildProjectsTree = (): TreeNode[] => {
    // 按项目组分组项目
    const groupedProjects: { [key: string]: Project[] } = {};
    const ungroupedProjects: Project[] = [];

    projects.forEach(project => {
      if (project.project_group_id) {
        if (!groupedProjects[project.project_group_id]) {
          groupedProjects[project.project_group_id] = [];
        }
        groupedProjects[project.project_group_id].push(project);
      } else {
        ungroupedProjects.push(project);
      }
    });

    // 构建项目组节点（只统计活跃笔记）
    // 支持孤儿笔记：如果项目被删除，但笔记有 category（项目组ID），则归属到项目组
    const projectGroupNodes = projectGroups.map(group => ({
      id: `group-${group.id}`,
      name: group.name,
      type: 'folder' as const,
      icon: group.icon,
      count: activeNotebooks.filter(n => {
        // 情况 1：笔记属于该项目组下的项目
        const project = projects.find(p => p.id === n.project_id);
        if (project?.project_group_id === group.id) return true;
        
        // 情况 2：笔记的项目不存在，但 category 字段指向该项目组（孤儿笔记）
        if (!project && (n as any).category === group.id) return true;
        
        return false;
      }).length,
      children: (groupedProjects[group.id] || []).map(project => ({
        id: project.id,
        name: project.name,
        type: 'project' as const,
        icon: project.icon,
        count: activeNotebooks.filter(n => n.project_id === project.id).length,
      })),
    }));

    // 添加未分组的项目（不应该存在，但做容错处理）
    const ungroupedNodes = ungroupedProjects.map(project => ({
      id: project.id,
      name: project.name,
      type: 'project' as const,
      icon: project.icon,
      count: activeNotebooks.filter(n => n.project_id === project.id).length,
    }));

    // 调试：检查所有笔记的项目关联
    console.log('📊 笔记统计调试:', {
      总笔记数: activeNotebooks.length,
      有project_id的: activeNotebooks.filter(n => n.project_id).length,
      没有project_id的: activeNotebooks.filter(n => !n.project_id).length,
      笔记项目关联: activeNotebooks.map(n => ({
        title: n.title,
        project_id: n.project_id,
        project: projects.find(p => p.id === n.project_id)?.name || '项目不存在'
      }))
    });

    // 统计每个项目组的笔记数
    const groupStats = projectGroups.map(group => {
      const groupProjects = projects.filter(p => p.project_group_id === group.id);
      const notebookCount = activeNotebooks.filter(n => {
        const project = projects.find(p => p.id === n.project_id);
        return project?.project_group_id === group.id;
      }).length;
      return {
        项目组: group.name,
        项目数: groupProjects.length,
        笔记数: notebookCount,
        项目列表: groupProjects.map(p => p.name)
      };
    });

    console.log('📊 项目组统计:', groupStats);
    console.log('📦 总计验证:', {
      全部笔记: activeNotebooks.length,
      项目组笔记总和: groupStats.reduce((sum, g) => sum + g.笔记数, 0),
      独立记事: activeNotebooks.filter(n => !n.project_id).length,
      应该相等: '?'
    });

    console.log('🌳 构建项目树:', {
      projectGroups,
      projects,
      projectGroupNodes,
      ungroupedNodes
    });

    return [...projectGroupNodes, ...ungroupedNodes];
  };

  // 构建树形结构数据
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
    // 不再需要“项目笔记”节点，直接展示项目组
    ...buildProjectsTree(),
    {
      id: 'independent',
      name: '独立记事',
      type: 'folder',
      count: independentCount,
    },
    {
      id: 'trash',
      name: '最近删除',
      type: 'trash',
      count: archivedCount,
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
        return node.icon ? (
          <span className="text-sm">{node.icon}</span>
        ) : (
          <Folder className="h-4 w-4 text-blue-500" />
        );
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

    // 折叠模式下的渲染
    if (isCollapsed) {
      return (
        <div key={node.id}>
          <button
            onClick={() => onSelect(node.id, node.type)}
            className={cn(
              'w-full flex items-center justify-center p-2 rounded-lg transition-colors',
              'hover:bg-accent',
              isSelected && 'bg-accent text-accent-foreground',
              !isSelected && 'text-gray-300'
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
            {node.children!.map((child) => (
              <React.Fragment key={child.id}>
                {renderNode(child, level + 1)}
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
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
