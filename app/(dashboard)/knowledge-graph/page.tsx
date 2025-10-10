'use client';

import { useState } from 'react';
import { KnowledgeGraphView } from '@/components/knowledge-graph/KnowledgeGraphView';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';

export default function KnowledgeGraphPage() {
  const [minSimilarity, setMinSimilarity] = useState(0.6);
  const [maxNodes, setMaxNodes] = useState(50);

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* 页面标题 */}
      <div>
        <h1 className="text-3xl font-bold mb-2">知识图谱</h1>
        <p className="text-muted-foreground">
          可视化笔记之间的关联关系，发现知识网络
        </p>
      </div>

      {/* 控制面板 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">显示设置</CardTitle>
          <CardDescription>调整图谱的显示参数</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>相似度阈值: {(minSimilarity * 100).toFixed(0)}%</Label>
              <span className="text-sm text-muted-foreground">
                越高越精确
              </span>
            </div>
            <Slider
              value={[minSimilarity]}
              onValueChange={(value) => setMinSimilarity(value[0])}
              min={0.5}
              max={0.9}
              step={0.05}
              className="w-full"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>最大节点数: {maxNodes}</Label>
              <span className="text-sm text-muted-foreground">
                建议不超过100
              </span>
            </div>
            <Slider
              value={[maxNodes]}
              onValueChange={(value) => setMaxNodes(value[0])}
              min={10}
              max={100}
              step={10}
              className="w-full"
            />
          </div>
        </CardContent>
      </Card>

      {/* 图谱视图 */}
      <KnowledgeGraphView
        minSimilarity={minSimilarity}
        maxNodes={maxNodes}
      />

      {/* 使用说明 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">使用说明</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>• <strong>拖拽节点</strong>：点击并拖动节点调整位置</p>
          <p>• <strong>点击节点</strong>：跳转到对应的笔记详情页</p>
          <p>• <strong>缩放</strong>：使用鼠标滚轮或右侧控制按钮缩放</p>
          <p>• <strong>平移</strong>：按住鼠标右键或空白区域拖动画布</p>
          <p>• <strong>节点颜色</strong>：不同颜色代表不同的笔记类型</p>
          <p>• <strong>连线粗细</strong>：表示笔记之间的相似度</p>
        </CardContent>
      </Card>
    </div>
  );
}
