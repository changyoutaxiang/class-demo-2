# 记事本 AI 增强功能实施计划

## 📋 项目概览

为项目管理系统的记事本功能添加四大 AI 增强特性：

1. **相关笔记推荐** - 基于向量语义相似度推荐相关笔记
2. **自动标签建议** - AI 自动生成标签建议
3. **知识图谱可视化** - 展示笔记之间的关联关系（当前项目范围）
4. **笔记间的关联分析** - 深度分析笔记之间的多维关联

---

## 🏗️ 技术架构

### 核心技术栈

```
┌─────────────────────────────────────────────────────────┐
│                      Vercel (部署)                       │
│  ┌───────────────────────────────────────────────────┐  │
│  │           Next.js 15 应用层                        │  │
│  │  • API Routes (接口层)                             │  │
│  │  • React 组件 (UI层)                              │  │
│  └───────────────────────────────────────────────────┘  │
└──────────────────┬──────────────────────────────────────┘
                   │
                   ├──────────────────┬──────────────────┐
                   │                  │                  │
          ┌────────▼────────┐ ┌──────▼─────┐  ┌────────▼───────┐
          │  Supabase       │ │ OpenRouter │  │  React Flow    │
          │  PostgreSQL +   │ │ (AI API)   │  │  (图谱可视化)   │
          │  pgvector       │ │            │  │                │
          │                 │ │ • 文本嵌入 │  │                │
          │ • 向量存储      │ │ • 关键词   │  │                │
          │ • 相似度检索    │ │   提取     │  │                │
          └─────────────────┘ └────────────┘  └────────────────┘
```

### 数据流转

```
用户保存/更新笔记
    ↓
触发嵌入生成 API
    ↓
OpenRouter 生成 embedding (1536维)
    ↓
写入 notebooks.content_embedding
    ↓
pgvector 索引 (HNSW/IVFFlat)
    ↓
相似度检索 (余弦距离)
    ↓
返回相关笔记列表
```

---

## 📊 数据库设计

### 1. pgvector 扩展启用

```sql
-- 启用 pgvector 扩展
CREATE EXTENSION IF NOT EXISTS vector;
```

### 2. notebooks 表字段扩展

```sql
-- 添加向量字段
ALTER TABLE notebooks 
ADD COLUMN IF NOT EXISTS content_embedding vector(1536);

-- 添加嵌入生成时间戳
ALTER TABLE notebooks 
ADD COLUMN IF NOT EXISTS embedding_generated_at TIMESTAMP WITH TIME ZONE;

-- 添加内容哈希用于幂等检查
ALTER TABLE notebooks 
ADD COLUMN IF NOT EXISTS content_hash TEXT;
```

### 3. 向量索引（二选一）

#### 方案 A: HNSW 索引（推荐 - 更快，需要 pgvector 0.5.0+）

```sql
CREATE INDEX IF NOT EXISTS idx_notebooks_embedding_hnsw 
ON notebooks 
USING hnsw (content_embedding vector_cosine_ops) 
WITH (m = 16, ef_construction = 64);
```

#### 方案 B: IVFFlat 索引（备选）

```sql
CREATE INDEX IF NOT EXISTS idx_notebooks_embedding_ivf 
ON notebooks 
USING ivfflat (content_embedding vector_cosine_ops) 
WITH (lists = 100);
```

### 4. 笔记关系表

```sql
CREATE TABLE IF NOT EXISTS notebook_relations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_notebook_id UUID NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  target_notebook_id UUID NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  relation_type VARCHAR(50) NOT NULL, -- 'semantic', 'keyword', 'temporal', 'reference'
  strength DECIMAL(3,2) NOT NULL CHECK (strength >= 0 AND strength <= 1),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- 防止重复关系
  UNIQUE(source_notebook_id, target_notebook_id, relation_type)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_notebook_relations_source 
ON notebook_relations(source_notebook_id);

CREATE INDEX IF NOT EXISTS idx_notebook_relations_target 
ON notebook_relations(target_notebook_id);

CREATE INDEX IF NOT EXISTS idx_notebook_relations_type 
ON notebook_relations(relation_type);

CREATE INDEX IF NOT EXISTS idx_notebook_relations_strength 
ON notebook_relations(strength DESC);
```

### 5. 标签统计表

```sql
CREATE TABLE IF NOT EXISTS notebook_tag_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  usage_count INTEGER DEFAULT 1,
  last_used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(user_id, project_id, tag)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_tag_stats_user_project 
ON notebook_tag_stats(user_id, project_id);

CREATE INDEX IF NOT EXISTS idx_tag_stats_usage 
ON notebook_tag_stats(usage_count DESC);

CREATE INDEX IF NOT EXISTS idx_tag_stats_tag 
ON notebook_tag_stats USING gin(to_tsvector('simple', tag));
```

### 6. 相似度检索存储函数

```sql
CREATE OR REPLACE FUNCTION get_related_notebooks(
  notebook_id UUID,
  p_limit INTEGER DEFAULT 5,
  similarity_threshold DECIMAL DEFAULT 0.7
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  similarity_score DECIMAL,
  relation_type TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    n.id,
    n.title,
    ROUND(
      (1 - (nb.content_embedding <=> n.content_embedding))::DECIMAL, 
      3
    ) AS similarity_score,
    'semantic'::TEXT AS relation_type
  FROM notebooks nb
  CROSS JOIN notebooks n
  WHERE nb.id = notebook_id
    AND n.id != notebook_id
    AND nb.content_embedding IS NOT NULL
    AND n.content_embedding IS NOT NULL
    AND n.is_archived = FALSE
    -- 余弦相似度转换: 1 - cosine_distance
    AND (1 - (nb.content_embedding <=> n.content_embedding)) >= similarity_threshold
  ORDER BY nb.content_embedding <=> n.content_embedding ASC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE;
```

### 7. RLS 策略

```sql
-- notebooks 表已有 RLS，需要确保对新字段也有访问权限

-- notebook_relations 表 RLS
ALTER TABLE notebook_relations ENABLE ROW LEVEL SECURITY;

-- 用户可以查看自己项目内的关系
CREATE POLICY "Users can view relations in their projects"
ON notebook_relations FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM notebooks n
    WHERE n.id = source_notebook_id
    AND n.user_id = auth.uid()
  )
);

-- 服务角色可以写入关系（批量处理）
CREATE POLICY "Service role can manage relations"
ON notebook_relations FOR ALL
USING (auth.jwt() ->> 'role' = 'service_role')
WITH CHECK (auth.jwt() ->> 'role' = 'service_role');

-- notebook_tag_stats 表 RLS
ALTER TABLE notebook_tag_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own tag stats"
ON notebook_tag_stats FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Users can manage their own tag stats"
ON notebook_tag_stats FOR ALL
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());
```

---

## 🔌 API 端点设计

### 1. 生成嵌入 API

**路由**: `POST /api/notebooks/[id]/generate-embedding`

**请求体**:
```typescript
{
  force?: boolean;  // 是否强制重新生成（默认 false）
}
```

**响应**:
```typescript
{
  success: boolean;
  embedding_generated: boolean;
  skipped_reason?: string;  // 如果跳过，说明原因
  token_usage?: number;
  execution_time_ms?: number;
}
```

**逻辑**:
1. 验证用户对笔记的访问权限
2. 检查内容哈希，如果未变化且 force=false，则跳过
3. 调用 OpenRouter embeddings API
4. 写入 `content_embedding` 和 `embedding_generated_at`
5. 更新 `content_hash`

### 2. 相关笔记推荐 API

**路由**: `GET /api/notebooks/[id]/related`

**查询参数**:
```
?limit=5&threshold=0.7&include_archived=false
```

**响应**:
```typescript
{
  related_notebooks: [
    {
      id: string;
      title: string;
      similarity_score: number;
      relation_type: 'semantic' | 'keyword' | 'temporal' | 'reference';
      content_preview?: string;
      project?: { id: string; name: string; };
    }
  ];
  total: number;
  has_embedding: boolean;
}
```

**逻辑**:
1. 检查笔记是否有 embedding，如果没有则先生成
2. 调用 `get_related_notebooks` 函数
3. 增强返回数据（添加预览、项目信息等）
4. 缓存结果 5 分钟

### 3. 标签建议 API

**路由**: `POST /api/notebooks/[id]/suggest-tags`

**请求体**:
```typescript
{
  regenerate_keywords?: boolean;  // 是否重新提取关键词
  max_suggestions?: number;       // 最多返回多少个建议（默认 10）
}
```

**响应**:
```typescript
{
  suggested_tags: string[];      // AI 建议的新标签
  popular_tags: string[];        // 用户常用标签
  current_tags: string[];        // 当前笔记的标签
  keywords: string[];            // AI 提取的关键词
}
```

**逻辑**:
1. 如果 `ai_keywords` 为空或 `regenerate_keywords=true`，调用 AI 提取关键词
2. 从 `notebook_tag_stats` 获取用户热门标签
3. 从同项目其他笔记获取高频标签
4. 合并去重，按相关度排序

### 4. 关联分析 API

**路由**: `GET /api/notebooks/[id]/relations`

**查询参数**:
```
?types=semantic,keyword,temporal,reference&limit=20
```

**响应**:
```typescript
{
  relations: [
    {
      related_notebook: {
        id: string;
        title: string;
        content_preview: string;
      };
      relation_type: 'semantic' | 'keyword' | 'temporal' | 'reference';
      strength: number;  // 0-1
      details: {
        // 根据类型不同，包含不同的详细信息
        shared_keywords?: string[];
        time_diff_days?: number;
        reference_context?: string;
      };
    }
  ];
  total: number;
  analysis_timestamp: string;
}
```

**逻辑**:
1. **语义相关**: 基于向量相似度
2. **关键词关联**: 计算 `ai_keywords` 的交集
3. **时间序列**: 计算创建时间接近度
4. **引用关系**: 解析内容中的笔记链接
5. 将结果写入 `notebook_relations` 表用于后续查询

### 5. 知识图谱数据 API

**路由**: `GET /api/notebooks/knowledge-graph`

**查询参数**:
```
?project_id=xxx&min_strength=0.5&max_nodes=50
```

**响应**:
```typescript
{
  nodes: [
    {
      id: string;
      label: string;
      type: string;  // 笔记类型
      size: number;  // 基于重要性
      color: string; // 基于类型
      metadata: {
        created_at: string;
        updated_at: string;
        ai_quality_score?: number;
      };
    }
  ];
  edges: [
    {
      id: string;
      source: string;
      target: string;
      type: 'semantic' | 'keyword' | 'temporal' | 'reference';
      weight: number;  // 0-1
      label?: string;
    }
  ];
  statistics: {
    total_nodes: number;
    total_edges: number;
    avg_connections: number;
  };
}
```

**逻辑**:
1. 获取项目内所有笔记作为节点
2. 从 `notebook_relations` 表读取关系作为边
3. 计算综合权重：`weight = 0.5 * semantic_sim + 0.3 * keyword_sim + 0.2 * time_proximity`
4. 限制每个节点最多 N 条出边（默认 5）以控制图的密度
5. 缓存结果 10 分钟

### 6. 批量生成嵌入 API

**路由**: `POST /api/notebooks/batch-generate-embeddings`

**请求体**:
```typescript
{
  project_id?: string;    // 可选：指定项目
  force?: boolean;        // 是否强制重新生成
  batch_size?: number;    // 批次大小（默认 10）
  cursor?: string;        // 分页游标
}
```

**响应**:
```typescript
{
  processed: number;
  skipped: number;
  failed: number;
  next_cursor?: string;
  errors?: Array<{ notebook_id: string; error: string; }>;
}
```

**逻辑**:
1. 查询需要生成嵌入的笔记（未生成或内容已变化）
2. 并发控制：每次最多 3 个并发请求到 OpenRouter
3. 错误重试：指数退避，最多 3 次
4. 进度追踪：返回游标支持断点续传

---

## 🎨 前端组件设计

### 1. 相关笔记组件

**文件**: `components/notebook/RelatedNotebooks.tsx`

**功能**:
- 显示相关笔记列表
- 显示相似度百分比
- 点击跳转到相关笔记
- 支持刷新

**UI 设计**:
```
┌─────────────────────────────────────┐
│ 🔗 相关笔记 (3)          [刷新]      │
├─────────────────────────────────────┤
│ ┌─────────────────────────────────┐ │
│ │ 📄 项目需求文档                  │ │
│ │ 相似度: ●●●●●○○○○○ 87%          │ │
│ │ 项目A · 2天前                    │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 📄 技术方案设计                  │ │
│ │ 相似度: ●●●●○○○○○○ 75%          │ │
│ │ 项目A · 5天前                    │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 📄 接口设计文档                  │ │
│ │ 相似度: ●●●○○○○○○○ 68%          │ │
│ │ 项目B · 1周前                    │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### 2. 标签建议组件

**文件**: `components/notebook/TagSuggestions.tsx`

**功能**:
- 展示 AI 建议的标签
- 一键添加标签
- 显示用户常用标签

**UI 设计**:
```
┌─────────────────────────────────────┐
│ 🏷️  标签建议           [✨ AI生成]  │
├─────────────────────────────────────┤
│ AI 建议:                             │
│ [需求分析 +] [技术方案 +] [API设计 +]│
│                                      │
│ 常用标签:                            │
│ [前端开发 +] [数据库 +] [测试 +]    │
│                                      │
│ 当前标签:                            │
│ [项目管理 ×] [会议纪要 ×]           │
└─────────────────────────────────────┘
```

### 3. 知识图谱组件

**文件**: `components/notebook/KnowledgeGraph.tsx`

**技术栈**: React Flow (推荐) 或 D3.js

**功能**:
- 展示项目内笔记的关联图谱
- 支持缩放、拖拽、平移
- 节点大小表示重要性
- 节点颜色表示类型
- 悬停显示摘要
- 点击跳转到笔记

**React Flow 优势**:
- ✅ React 原生集成
- ✅ 性能优秀（支持数千节点）
- ✅ 内置缩放、拖拽、选择
- ✅ 丰富的布局算法
- ✅ TypeScript 支持完善

**安装**:
```bash
npm install reactflow
```

**基础实现**:
```tsx
import ReactFlow, { 
  Node, 
  Edge, 
  Background,
  Controls,
  MiniMap,
} from 'reactflow';
import 'reactflow/dist/style.css';

export function KnowledgeGraph({ projectId }: { projectId: string }) {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  
  // 加载图谱数据
  useEffect(() => {
    loadGraphData(projectId).then(data => {
      setNodes(data.nodes);
      setEdges(data.edges);
    });
  }, [projectId]);
  
  return (
    <div style={{ height: '600px' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
      >
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
}
```

### 4. 关联分析组件

**文件**: `components/notebook/RelationAnalysis.tsx`

**功能**:
- 分类显示四种关联类型
- 展示关联强度
- 显示关联详情
- 快速跳转

**UI 设计**:
```
┌─────────────────────────────────────┐
│ 🔍 关联分析                          │
├─────────────────────────────────────┤
│ 📊 语义相关 (3)                      │
│   • 项目需求文档     ●●●●● 87%      │
│   • 技术方案设计     ●●●● 75%       │
│                                      │
│ 🏷️  关键词关联 (2)                  │
│   • 接口文档 (共享: API, 数据库)    │
│   • 测试报告 (共享: 测试, 质量)     │
│                                      │
│ ⏰ 时间序列 (2)                      │
│   • 上周会议纪要 (3天前)            │
│   • 昨日进度报告 (1天前)            │
│                                      │
│ 🔗 引用关系 (1)                      │
│   • 被引用于: Sprint 规划文档       │
└─────────────────────────────────────┘
```

### 5. 集成到编辑器

在 `app/(dashboard)/notebooks/page.tsx` 的 AI 助手面板中集成：

```tsx
<div className="w-80 border-l border-border">
  {selectedNotebookId && notebook ? (
    <Tabs defaultValue="analysis">
      <TabsList>
        <TabsTrigger value="analysis">AI 分析</TabsTrigger>
        <TabsTrigger value="related">相关笔记</TabsTrigger>
        <TabsTrigger value="relations">关联分析</TabsTrigger>
      </TabsList>
      
      <TabsContent value="analysis">
        <AIAssistant {...aiProps} />
      </TabsContent>
      
      <TabsContent value="related">
        <RelatedNotebooks notebookId={selectedNotebookId} />
      </TabsContent>
      
      <TabsContent value="relations">
        <RelationAnalysis notebookId={selectedNotebookId} />
      </TabsContent>
    </Tabs>
  ) : (
    <EmptyState />
  )}
</div>
```

---

## ⚙️ OpenRouter 集成

### 1. 嵌入生成客户端

**文件**: `lib/ai/embeddings.ts`

```typescript
export interface EmbeddingResult {
  embedding: number[];
  model: string;
  token_usage: number;
}

export async function generateEmbedding(
  text: string
): Promise<EmbeddingResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY not configured');
  }
  
  // 文本预处理
  const normalizedText = text
    .trim()
    .replace(/\s+/g, ' ')
    .substring(0, 8000); // OpenAI 限制
  
  const response = await fetch('https://openrouter.ai/api/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || '',
      'X-Title': 'Project Manager',
    },
    body: JSON.stringify({
      model: 'openai/text-embedding-3-small',
      input: normalizedText,
    }),
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Embedding generation failed: ${error}`);
  }
  
  const data = await response.json();
  
  return {
    embedding: data.data[0].embedding,
    model: data.model,
    token_usage: data.usage.total_tokens,
  };
}

// 内容哈希计算（用于幂等检查）
export function computeContentHash(content: string): string {
  // 简单的哈希实现，生产环境建议使用 crypto
  return Buffer.from(content).toString('base64').substring(0, 32);
}
```

### 2. 关键词提取

**文件**: `lib/ai/keywords.ts`

```typescript
import { callOpenRouter } from '@/lib/openrouter/client';

export async function extractKeywords(
  title: string,
  content: string,
  maxKeywords: number = 10
): Promise<string[]> {
  const prompt = `请从以下文档中提取最重要的关键词（${maxKeywords}个以内）：

标题: ${title}
内容: ${content.substring(0, 2000)}

要求：
1. 提取最能代表文档主题的关键词
2. 优先提取专有名词、技术术语
3. 去除常见停用词
4. 返回 JSON 数组格式

只返回 JSON 数组，不要其他说明。
示例: ["关键词1", "关键词2", "关键词3"]`;

  try {
    const response = await callOpenRouter({
      messages: [
        { role: 'system', content: '你是一个专业的文本分析助手。' },
        { role: 'user', content: prompt },
      ],
      model: 'google/gemini-2.5-flash-preview-09-2025', // 使用快速模型
      max_tokens: 200,
      temperature: 0.3,
    });
    
    // 解析 JSON
    const keywords = JSON.parse(response);
    return Array.isArray(keywords) ? keywords.slice(0, maxKeywords) : [];
  } catch (error) {
    console.error('关键词提取失败:', error);
    return [];
  }
}
```

---

## 🔄 批量处理与定时任务

### 1. Vercel Cron 配置

**文件**: `vercel.json`

```json
{
  "crons": [
    {
      "path": "/api/cron/generate-embeddings",
      "schedule": "0 2 * * *"
    },
    {
      "path": "/api/cron/update-relations",
      "schedule": "0 3 * * *"
    }
  ]
}
```

### 2. 定时任务端点

**文件**: `app/api/cron/generate-embeddings/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { generateEmbedding } from '@/lib/ai/embeddings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  // 验证 Cron Secret
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  // 使用 service role 客户端
  const supabase = await createClient(true); // 传入 true 使用 service role
  
  try {
    // 查询需要生成嵌入的笔记
    const { data: notebooks, error } = await supabase
      .from('notebooks')
      .select('id, title, content, content_hash, updated_at')
      .or('content_embedding.is.null,content_hash.neq.content_hash') // 修正条件
      .is('is_archived', false)
      .limit(50);
    
    if (error) throw error;
    
    const results = {
      processed: 0,
      skipped: 0,
      failed: 0,
      errors: [] as Array<{ id: string; error: string }>,
    };
    
    // 批量处理（控制并发）
    const batchSize = 5;
    for (let i = 0; i < notebooks.length; i += batchSize) {
      const batch = notebooks.slice(i, i + batchSize);
      
      await Promise.allSettled(
        batch.map(async (notebook) => {
          try {
            const text = `${notebook.title}\n\n${notebook.content || ''}`;
            const { embedding } = await generateEmbedding(text);
            
            await supabase
              .from('notebooks')
              .update({
                content_embedding: embedding,
                embedding_generated_at: new Date().toISOString(),
              })
              .eq('id', notebook.id);
            
            results.processed++;
          } catch (error: any) {
            results.failed++;
            results.errors.push({
              id: notebook.id,
              error: error.message,
            });
          }
        })
      );
      
      // 延迟以避免速率限制
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    return NextResponse.json(results);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}
```

---

## 🚀 实施步骤

### 阶段 1: 数据库准备（1天）

- [ ] 创建迁移文件 `20251009_add_vector_support.sql`
- [ ] 启用 pgvector 扩展
- [ ] 添加 `content_embedding` 字段和索引
- [ ] 创建 `notebook_relations` 表
- [ ] 创建 `notebook_tag_stats` 表
- [ ] 创建 `get_related_notebooks` 函数
- [ ] 配置 RLS 策略
- [ ] 在 Supabase 控制台执行迁移

### 阶段 2: 嵌入生成（2天）

- [ ] 实现 `lib/ai/embeddings.ts`
- [ ] 实现 `POST /api/notebooks/[id]/generate-embedding`
- [ ] 实现批量生成 API
- [ ] 配置 Vercel Cron
- [ ] 测试嵌入生成和存储

### 阶段 3: 相关笔记推荐（1天）

- [ ] 实现 `GET /api/notebooks/[id]/related`
- [ ] 实现 `RelatedNotebooks.tsx` 组件
- [ ] 集成到编辑器右侧面板
- [ ] 添加缓存策略
- [ ] 性能测试（目标 <500ms）

### 阶段 4: 自动标签建议（2天）

- [ ] 实现 `lib/ai/keywords.ts`
- [ ] 实现 `POST /api/notebooks/[id]/suggest-tags`
- [ ] 实现标签统计逻辑
- [ ] 实现 `TagSuggestions.tsx` 组件
- [ ] 集成到编辑器工具栏
- [ ] 测试标签添加和统计更新

### 阶段 5: 知识图谱（3天）

- [ ] 安装 `reactflow` 依赖
- [ ] 实现 `GET /api/notebooks/knowledge-graph`
- [ ] 实现关系权重计算
- [ ] 实现 `KnowledgeGraph.tsx` 组件
- [ ] 自定义节点和边样式
- [ ] 添加交互功能（缩放、拖拽、跳转）
- [ ] 性能优化（大图渲染）

### 阶段 6: 关联分析（2天）

- [ ] 实现 `GET /api/notebooks/[id]/relations`
- [ ] 实现四类关联计算逻辑
- [ ] 实现 `RelationAnalysis.tsx` 组件
- [ ] 集成到编辑器右侧面板
- [ ] 测试各类关联的准确性

### 阶段 7: 性能优化与测试（2天）

- [ ] API 响应时间优化
- [ ] 缓存策略调优
- [ ] 向量索引性能测试
- [ ] 批量处理压力测试
- [ ] E2E 测试覆盖
- [ ] 错误处理完善

### 阶段 8: 上线准备（1天）

- [ ] 配置 Vercel 环境变量
- [ ] 推送数据库迁移到生产环境
- [ ] 验证 pgvector 扩展已启用
- [ ] 配置 Cron 定时任务
- [ ] 生成历史笔记的嵌入
- [ ] 监控和日志配置
- [ ] 用户文档编写

**总计**: 约 14 个工作日

---

## 📈 性能指标

### 响应时间目标

| API 端点 | 目标响应时间 | 备注 |
|---------|-------------|------|
| 生成嵌入 | < 2s | 依赖 OpenRouter |
| 相关笔记推荐 | < 500ms | pgvector 索引查询 |
| 标签建议 | < 1s | 包含 AI 调用 |
| 知识图谱 | < 1s | 包含关系计算 |
| 关联分析 | < 800ms | 多种关联计算 |

### 并发处理

- 嵌入生成: 最多 3 个并发请求
- 批量处理: 每批 5 个笔记
- OpenRouter 速率限制: 遵守 API 限制

### 缓存策略

| 数据类型 | 缓存时长 | 失效触发 |
|---------|---------|---------|
| 相关笔记 | 5 分钟 | 笔记更新 |
| 知识图谱 | 10 分钟 | 关系更新 |
| 标签建议 | 1 分钟 | 标签添加 |
| 向量嵌入 | 永久 | 内容变化 |

---

## 🔐 安全性考虑

### 1. API 访问控制

- 所有 API 需要用户认证
- 使用 Supabase RLS 确保数据隔离
- 批量处理使用 service role key，仅在服务端执行

### 2. 速率限制

```typescript
// lib/utils/rate-limit.ts
import { LRUCache } from 'lru-cache';

const cache = new LRUCache<string, number>({
  max: 500,
  ttl: 60000, // 1 分钟
});

export function rateLimit(identifier: string, limit: number = 10): boolean {
  const count = cache.get(identifier) || 0;
  if (count >= limit) {
    return false;
  }
  cache.set(identifier, count + 1);
  return true;
}
```

### 3. 敏感数据保护

- API Key 存储在环境变量中
- 日志中不记录用户内容
- 向量数据加密存储（Supabase 默认）

---

## 💰 成本估算

### OpenRouter 费用

| 操作 | 模型 | 价格 | 预估用量 | 月成本 |
|-----|------|------|---------|--------|
| 生成嵌入 | text-embedding-3-small | $0.02/1M tokens | 100万 tokens | $0.02 |
| 关键词提取 | gemini-2.5-flash | $0.075/1M tokens | 50万 tokens | $0.038 |

**预估月成本**: < $0.10 USD（基于 1000 篇笔记）

### Supabase 费用

- Pro 计划: $25/月（包含足够的数据库和存储）
- pgvector 无额外费用
- API 请求在配额内

---

## 📚 参考资料

### pgvector 文档
- [pgvector GitHub](https://github.com/pgvector/pgvector)
- [Supabase Vector Docs](https://supabase.com/docs/guides/ai/vector-columns)

### React Flow 文档
- [官方文档](https://reactflow.dev/)
- [示例](https://reactflow.dev/examples)

### OpenRouter API
- [API 文档](https://openrouter.ai/docs)
- [Embeddings API](https://openrouter.ai/docs#embeddings)

---

## ✅ 验收标准

### 功能验收

- [ ] 用户可以查看任意笔记的相关推荐（至少 3 条）
- [ ] 相似度得分准确反映内容相关性
- [ ] 标签建议符合笔记内容，包含用户常用标签
- [ ] 知识图谱正确展示项目内所有笔记及其关系
- [ ] 关联分析包含四种关联类型且准确
- [ ] 批量处理能够正确生成历史笔记的嵌入

### 性能验收

- [ ] 相关笔记 API 响应时间 < 500ms（P95）
- [ ] 知识图谱 API 响应时间 < 1s（P95）
- [ ] 标签建议 API 响应时间 < 1s（P95）
- [ ] 支持至少 100 个节点的图谱流畅渲染
- [ ] 批量处理 100 篇笔记 < 5 分钟

### 用户体验

- [ ] UI 响应流畅，无明显卡顿
- [ ] 加载状态清晰展示
- [ ] 错误提示友好明确
- [ ] 交互逻辑符合直觉
- [ ] 移动端适配良好

---

## 🐛 已知问题与解决方案

### 问题 1: pgvector HNSW 索引不可用

**原因**: Supabase 托管的 PostgreSQL 可能版本较低

**解决方案**: 降级使用 IVFFlat 索引，虽然查询稍慢但功能完整

### 问题 2: 嵌入生成速率限制

**原因**: OpenRouter 有请求频率限制

**解决方案**: 
- 实现请求队列和重试机制
- 批量处理时控制并发数
- 添加指数退避策略

### 问题 3: 大图渲染性能

**原因**: 笔记数量超过 100 时图谱渲染缓慢

**解决方案**:
- 限制最大节点数量（默认 50）
- 使用 React Flow 的虚拟化功能
- 提供筛选和搜索功能

---

## 📞 支持与联系

如有问题，请参考：
- 项目文档: `/docs`
- API 文档: 待补充
- 技术支持: 待补充

---

**最后更新**: 2025-10-08
**版本**: v1.0
**状态**: 待实施
