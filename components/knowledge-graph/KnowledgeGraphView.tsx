'use client';

import { useCallback, useEffect, useState } from 'react';
import ReactFlow, {
  Node,
  Edge,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

interface KnowledgeGraphViewProps {
  projectId?: string;
  minSimilarity?: number;
  maxNodes?: number;
}

const typeColors: Record<string, string> = {
  project_overview: '#3b82f6', // blue
  meeting: '#8b5cf6', // purple
  decision: '#10b981', // green
  risk: '#ef4444', // red
  lesson: '#f59e0b', // orange
  task_detail: '#06b6d4', // cyan
  problem_solving: '#ec4899', // pink
  technical_spec: '#6366f1', // indigo
  progress_report: '#14b8a6', // teal
};

export function KnowledgeGraphView({
  projectId,
  minSimilarity = 0.6,
  maxNodes = 50,
}: KnowledgeGraphViewProps) {
  const router = useRouter();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [metadata, setMetadata] = useState<any>(null);

  const loadGraphData = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        minSimilarity: minSimilarity.toString(),
        maxNodes: maxNodes.toString(),
      });
      if (projectId) {
        params.append('projectId', projectId);
      }

      const response = await fetch(`/api/knowledge-graph?${params}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '加载失败');
      }

      // 转换节点格式
      const graphNodes: Node[] = (data.nodes || []).map((node: any, index: number) => ({
        id: node.id,
        type: 'default',
        position: {
          x: Math.random() * 800,
          y: Math.random() * 600,
        },
        data: {
          label: node.label,
          ...node,
        },
        style: {
          background: typeColors[node.type] || '#94a3b8',
          color: 'white',
          border: '2px solid #fff',
          borderRadius: '8px',
          padding: '10px',
          fontSize: '12px',
          fontWeight: 500,
          width: 150,
        },
      }));

      // 转换边格式
      const graphEdges: Edge[] = (data.edges || []).map((edge: any) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: edge.label,
        markerEnd: {
          type: MarkerType.Arrow,
          width: 20,
          height: 20,
        },
        style: {
          strokeWidth: Math.max(1, edge.similarity * 3),
          stroke: `rgba(100, 116, 139, ${edge.similarity})`,
        },
        labelStyle: {
          fontSize: '10px',
          fill: '#64748b',
        },
      }));

      setNodes(graphNodes);
      setEdges(graphEdges);
      setMetadata(data.metadata);

      if (graphNodes.length === 0) {
        toast.info('暂无关联笔记数据');
      } else {
        toast.success(`加载了 ${graphNodes.length} 个节点`);
      }
    } catch (error) {
      console.error('Load graph error:', error);
      toast.error('加载知识图谱失败');
    } finally {
      setIsLoading(false);
    }
  }, [projectId, minSimilarity, maxNodes, setNodes, setEdges]);

  useEffect(() => {
    loadGraphData();
  }, [loadGraphData]);

  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      router.push(`/notebooks/${node.id}`);
    },
    [router]
  );

  if (isLoading) {
    return (
      <Card className="w-full h-[600px] flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2 text-primary" />
          <p className="text-sm text-muted-foreground">加载知识图谱中...</p>
        </div>
      </Card>
    );
  }

  return (
    <div className="w-full h-[600px] relative">
      <Card className="w-full h-full p-0 overflow-hidden">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={onNodeClick}
          fitView
          attributionPosition="bottom-left"
        >
          <Background />
          <Controls />
          <MiniMap
            nodeColor={(node) => {
              const type = (node.data as any).type || 'project_overview';
              return typeColors[type] || '#94a3b8';
            }}
            style={{
              backgroundColor: '#f8fafc',
            }}
          />
        </ReactFlow>
      </Card>

      {/* 工具栏 */}
      <div className="absolute top-4 right-4 z-10 flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={loadGraphData}
          className="bg-background/95 backdrop-blur"
        >
          <RefreshCw className="h-4 w-4 mr-1" />
          刷新
        </Button>
      </div>

      {/* 统计信息 */}
      {metadata && (
        <div className="absolute bottom-20 left-4 z-10 bg-background/95 backdrop-blur rounded-lg p-3 text-xs space-y-1 border">
          <div>节点数: {metadata.totalNodes}</div>
          <div>连接数: {metadata.totalEdges}</div>
          <div>相似度阈值: {(metadata.minSimilarity * 100).toFixed(0)}%</div>
        </div>
      )}
    </div>
  );
}
