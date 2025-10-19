# 向量数据库操作手册

> **版本**: v1.0
> **创建日期**: 2025-10-17
> **维护**: 向量智能小组
> **适用对象**: 开发人员、运维人员、技术负责人

---

## 📑 目录

1. [架构概览](#1-架构概览)
2. [日常运维](#2-日常运维)
3. [故障处理](#3-故障处理)
4. [成本模型](#4-成本模型)
5. [API 使用指南](#5-api-使用指南)
6. [最佳实践](#6-最佳实践)

---

## 1. 架构概览

### 1.1 系统组成

向量数据库系统由以下核心组件构成：

```
┌─────────────────────────────────────────────────────────────┐
│                      应用层 (Next.js)                        │
├─────────────────────────────────────────────────────────────┤
│  API Routes          │  向量客户端 SDK   │  推荐组件         │
│  - /api/notebooks    │  - vectorClient   │  - Notebook UI   │
│  - /api/tasks        │  - embeddings.ts  │  - Task UI       │
│  - /api/projects     │  - vector-client  │  - Project UI    │
├─────────────────────────────────────────────────────────────┤
│                      向量服务层                              │
├─────────────────────────────────────────────────────────────┤
│  DashScope API       │  OpenAI API       │  缓存层          │
│  - text-embedding-v4 │  - text-embedding │  - 内存缓存      │
│  - 1024维向量        │  - 3072维向量     │  - 5分钟TTL      │
├─────────────────────────────────────────────────────────────┤
│                      存储层 (Supabase)                       │
├─────────────────────────────────────────────────────────────┤
│  PostgreSQL + pgvector                                       │
│  - projects.content_embedding_v4 (vector(1024))             │
│  - tasks.content_embedding_v4 (vector(1024))                │
│  - notebooks.content_embedding_v4 (vector(1024)) 主要字段   │
│  - 兼容旧字段: content_embedding (1536D), v2 (3072D)        │
│  - ivfflat 索引 (lists=100)                                 │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 数据流图

#### 创建/更新流程

```mermaid
graph LR
    A[用户创建/更新] --> B[API Route]
    B --> C[保存到数据库]
    C --> D[异步生成向量]
    D --> E{缓存存在?}
    E -->|是| F[返回缓存]
    E -->|否| G[调用 DashScope]
    G --> H[存储向量]
    H --> I[更新数据库]
    F --> I
```

#### 推荐查询流程

```mermaid
graph LR
    A[用户查看详情] --> B[推荐 API]
    B --> C[生成查询向量]
    C --> D[向量相似度搜索]
    D --> E[RPC: search_similar_*]
    E --> F[返回推荐结果]
    F --> G[前端展示]
```

### 1.3 技术栈

| 组件 | 技术选型 | 版本 |
|------|---------|------|
| **向量生成** | DashScope (主) / OpenAI (备) | v4 / ada-002 |
| **向量存储** | PostgreSQL + pgvector | 14+ |
| **向量索引** | IVFFlat | lists=100 |
| **缓存** | Node.js Map (内存) | - |
| **API 框架** | Next.js App Router | 15.5.3 |

### 1.4 关键配置

**环境变量** (`.env.local`):

```bash
# ===== 向量生成 =====
# DashScope (高性能，推荐)
USE_HIGH_PERFORMANCE_EMBEDDINGS=true
DASHSCOPE_API_KEY=sk-xxx

# OpenAI (备用)
OPENROUTER_API_KEY=sk-or-v1-xxx

# ===== 数据库 (必需) =====
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbG...  # 服务端 API 用

# ===== 可选配置 =====
EMBEDDING_CACHE_ENABLED=true         # 启用缓存（默认true）
EMBEDDING_DEFAULT_TIMEOUT=30000      # API超时（毫秒，默认30s）
```

**安全提醒** ⚠️:
- `DASHSCOPE_API_KEY` 和 `SUPABASE_SERVICE_ROLE_KEY` **禁止**添加 `NEXT_PUBLIC_` 前缀
- 这些密钥只能在服务端使用（API Routes, Server Components）
- 客户端代码使用 Supabase Anon Key（权限受RLS限制）

**向量维度**:
- DashScope: 1024维
- OpenAI: 3072维

**数据库配置**:
- 索引类型: `ivfflat`
- Lists: 100
- 距离度量: 余弦相似度 (`<=>`)

---

## 2. 日常运维

### 2.1 生成 Embedding

#### 2.1.1 自动生成 (推荐)

在 CRUD API 中已集成自动触发，无需手动操作：

- **触发时机**: 创建或更新项目/任务/笔记时
- **处理方式**: 异步生成，不阻塞主流程
- **幂等性**: 内容哈希校验，相同内容不重复生成

**验证自动生成**:

```sql
-- 查看最近生成的向量
SELECT
  id,
  title,
  content_embedding_v4 IS NOT NULL AS has_embedding,
  created_at
FROM notebooks
ORDER BY created_at DESC
LIMIT 10;
```

#### 2.1.2 手动生成 (调试用)

使用 `vectorClient` SDK:

```typescript
import { vectorClient } from '@/lib/ai/vector-client';

// 单个生成
const embedding = await vectorClient.generate('项目描述文本');

// 批量生成
const result = await vectorClient.generateBatch([
  '项目1描述',
  '项目2描述',
  '项目3描述'
], undefined, 3); // 并发数3

console.log('成功:', result.results.filter(r => r.success).length);
console.log('失败:', result.results.filter(r => !r.success).length);
```

#### 2.1.3 批量回填 (历史数据)

使用脚本回填历史数据：

```bash
# Dry-run 模式 (查看将处理哪些数据)
npm run generate-embeddings -- --dry-run --table notebooks

# 限制处理数量 (测试用)
npm run generate-embeddings -- --table notebooks --limit 10

# 批量回填所有笔记
npm run generate-embeddings -- --table notebooks

# 处理所有表
npm run generate-embeddings -- --table all
```

**脚本参数**:

| 参数 | 说明 | 示例 |
|------|------|------|
| `--dry-run` | 模拟运行，不写入数据库 | `--dry-run` |
| `--table` | 指定表 (projects/tasks/notebooks/all) | `--table notebooks` |
| `--limit` | 限制处理数量 | `--limit 100` |
| `--only-missing` | 只处理缺失 embedding 的记录 | `--only-missing` |
| `--batch-size` | 批处理大小 | `--batch-size 50` |

### 2.2 监控检查

#### 2.2.1 覆盖率查询

**查询所有表的覆盖率**:

```sql
SELECT
  'projects' AS entity_type,
  COUNT(*) FILTER (WHERE content_embedding_v4 IS NOT NULL) AS has_embedding,
  COUNT(*) AS total,
  ROUND(100.0 * COUNT(*) FILTER (WHERE content_embedding_v4 IS NOT NULL) / NULLIF(COUNT(*), 0), 2) AS coverage_pct
FROM projects
WHERE status != 'archived'

UNION ALL

SELECT
  'tasks',
  COUNT(*) FILTER (WHERE content_embedding_v4 IS NOT NULL),
  COUNT(*),
  ROUND(100.0 * COUNT(*) FILTER (WHERE content_embedding_v4 IS NOT NULL) / NULLIF(COUNT(*), 0), 2)
FROM tasks
WHERE status NOT IN ('done', 'cancelled')

UNION ALL

SELECT
  'notebooks',
  COUNT(*) FILTER (WHERE content_embedding_v4 IS NOT NULL),
  COUNT(*),
  ROUND(100.0 * COUNT(*) FILTER (WHERE content_embedding_v4 IS NOT NULL) / NULLIF(COUNT(*), 0), 2)
FROM notebooks
WHERE is_archived = false;
```

**查看覆盖率趋势**:

```sql
SELECT
  DATE(created_at) AS date,
  COUNT(*) AS total_created,
  COUNT(*) FILTER (WHERE content_embedding_v4 IS NOT NULL) AS with_embedding,
  ROUND(100.0 * COUNT(*) FILTER (WHERE content_embedding_v4 IS NOT NULL) / COUNT(*), 2) AS coverage_pct
FROM notebooks
WHERE created_at >= NOW() - INTERVAL '30 days'
GROUP BY DATE(created_at)
ORDER BY date DESC;
```

#### 2.2.2 成本统计

**月度成本估算**:

```typescript
import { vectorClient } from '@/lib/ai/vector-client';

// 估算成本 (基于平均长度)
const avgTextLength = 500; // 字符
const monthlyCount = 1000; // 预计月度生成量

const estimatedCost = vectorClient.estimateCost(
  monthlyCount,
  avgTextLength,
  'v4'
);

console.log(`预计月度成本: ¥${estimatedCost.toFixed(2)}`);
```

**查询实际调用次数** (需要审计日志):

```sql
-- 查看本月生成次数 (通过 embedding_migration_log)
SELECT
  DATE(processed_at) AS date,
  COUNT(*) AS generations,
  SUM(processed_count) AS total_texts
FROM embedding_migration_log
WHERE processed_at >= DATE_TRUNC('month', NOW())
GROUP BY DATE(processed_at)
ORDER BY date DESC;
```

#### 2.2.3 失败日志查看

**查看生成失败的记录**:

```bash
# 查看应用日志中的错误
grep "Failed to generate embedding" logs/app.log | tail -20

# 查看 Next.js 开发服务器日志
npm run dev 2>&1 | grep "VectorClient"
```

**数据库层面检查**:

```sql
-- 查找缺失向量的记录
SELECT id, title, created_at, updated_at
FROM notebooks
WHERE content_embedding_v4 IS NULL
ORDER BY updated_at DESC
LIMIT 20;

-- 查找最近更新但没有向量的记录 (可能是生成失败)
SELECT id, title, updated_at
FROM notebooks
WHERE
  content_embedding_v4 IS NULL
  AND updated_at > NOW() - INTERVAL '1 day'
ORDER BY updated_at DESC;
```

### 2.3 缓存管理

#### 2.3.1 查看缓存统计

```typescript
import { vectorClient } from '@/lib/ai/vector-client';

const stats = vectorClient.getCacheStats();
console.log('缓存统计:', stats);
// 输出: { size: 150, maxSize: 1000, ttl: 300000 }
```

#### 2.3.2 清空缓存

```typescript
import { vectorClient } from '@/lib/ai/vector-client';

vectorClient.clearCache();
console.log('缓存已清空');
```

**何时需要清空缓存**:
- 切换向量模型 (v4 → large)
- 切换提供商 (DashScope → OpenAI)
- 发现缓存数据不一致

---

## 3. 故障处理

### 3.1 DashScope API 失败

#### 症状

- 错误日志: `Failed to generate embedding`
- 错误消息: `DASHSCOPE_API_KEY is not set` 或 `API request failed`

#### 原因分析

1. **环境变量未配置**
   ```bash
   # 检查环境变量
   echo $DASHSCOPE_API_KEY
   ```

2. **API Key 无效或过期**
   - 登录 [DashScope 控制台](https://dashscope.console.aliyun.com/) 检查

3. **API 配额耗尽**
   - 检查当月调用量是否超限

4. **网络问题**
   ```bash
   # 测试 API 连通性
   curl -X POST https://dashscope.aliyuncs.com/api/v1/services/embeddings/text-embedding/text-embedding \
     -H "Authorization: Bearer $DASHSCOPE_API_KEY" \
     -H "Content-Type: application/json" \
     -d '{"input": {"texts": ["test"]}, "parameters": {}}'
   ```

#### 解决方案

**方案1: 修复 DashScope 配置**

```bash
# 1. 在 .env.local 中添加正确的 API Key
echo "DASHSCOPE_API_KEY=sk-your-actual-key" >> .env.local

# 2. 重启开发服务器
npm run dev
```

**方案2: 切换到 OpenAI 备用**

```bash
# 在 .env.local 中禁用 DashScope
echo "USE_HIGH_PERFORMANCE_EMBEDDINGS=false" >> .env.local

# 确保 OpenAI Key 存在
echo "OPENROUTER_API_KEY=sk-or-v1-your-key" >> .env.local

# 重启服务
npm run dev
```

#### 预防措施

- 设置 API 用量告警 (在 DashScope 控制台)
- 定期检查 API Key 有效期
- 准备 OpenAI 作为备用方案

---

### 3.2 向量检索不准确

#### 症状

- 推荐结果与预期不符
- 相关项目没有被推荐
- 不相关项目被推荐

#### 原因分析

1. **向量维度不匹配**
   ```sql
   -- 检查向量维度
   SELECT
     array_length(content_embedding_v4, 1) AS dimension,
     COUNT(*) AS count
   FROM notebooks
   WHERE content_embedding_v4 IS NOT NULL
   GROUP BY dimension;
   ```

2. **索引失效或未创建**
   ```sql
   -- 检查索引状态
   SELECT
     indexname,
     indexdef
   FROM pg_indexes
   WHERE tablename = 'notebooks';
   ```

3. **相似度阈值过高/过低**
   - 当前阈值: 0.7 (70% 相似度)
   - 检查 RPC 函数参数

4. **内容质量问题**
   - 文本过短 (<10字符)
   - 文本过于通用 ("项目", "任务")

#### 解决方案

**方案1: 重建索引**

```sql
-- 删除旧索引
DROP INDEX IF EXISTS notebooks_content_embedding_v4_idx;

-- 重新创建索引
CREATE INDEX notebooks_content_embedding_v4_idx ON notebooks
USING ivfflat (content_embedding_v4 vector_cosine_ops)
WITH (lists = 100);

-- 分析表以优化查询计划
ANALYZE notebooks;
```

**方案2: 调整相似度阈值**

```sql
-- 修改 RPC 函数阈值 (从 0.7 改为 0.6)
CREATE OR REPLACE FUNCTION search_similar_notebooks(
  query_embedding vector(1024),
  match_threshold float DEFAULT 0.6,  -- 降低阈值
  match_count int DEFAULT 5
)
-- ... 其余函数定义
```

**方案3: 改进文本内容**

```typescript
// 构建更丰富的文本内容
const content = `
标题: ${notebook.title}
内容: ${notebook.content}
标签: ${notebook.tags?.join(', ')}
类别: ${notebook.category}
`.trim();

await vectorClient.generate(content);
```

#### 预防措施

- 定期运行离线评估脚本 (S3.1)
- 收集用户反馈数据
- 监控推荐采纳率

---

### 3.3 成本超标

#### 症状

- 月度费用超过预算
- API 调用量异常增加

#### 原因分析

1. **频繁重复生成**
   ```sql
   -- 查找重复生成的记录
   SELECT
     content_hash,
     COUNT(*) AS generation_count
   FROM embedding_migration_log
   WHERE processed_at >= NOW() - INTERVAL '7 days'
   GROUP BY content_hash
   HAVING COUNT(*) > 3
   ORDER BY generation_count DESC;
   ```

2. **缓存失效**
   - TTL 过短 (当前5分钟)
   - 缓存空间不足

3. **批量操作未优化**
   - 未使用批量 API
   - 并发数过高

#### 解决方案

**方案1: 启用内容哈希幂等**

```typescript
import { vectorClient } from '@/lib/ai/vector-client';

const contentHash = vectorClient.computeContentHash(text);

// 检查是否已生成
const existing = await supabase
  .from('notebooks')
  .select('embedding')
  .eq('content_hash', contentHash)
  .single();

if (existing?.embedding) {
  console.log('内容未变化，跳过生成');
  return existing.embedding;
}

// 生成新向量
const embedding = await vectorClient.generate(text);
```

**方案2: 延长缓存 TTL**

```typescript
// lib/ai/embeddings.ts
export const embeddingCache = new EmbeddingCache({
  maxSize: 1000,
  ttl: 15 * 60 * 1000, // 从5分钟改为15分钟
});
```

**方案3: 优化批量调用**

```typescript
// ❌ 错误: 逐个调用
for (const text of texts) {
  await vectorClient.generate(text);
}

// ✅ 正确: 批量调用
const result = await vectorClient.generateBatch(texts, undefined, 5);
```

#### 预防措施

- 设置月度预算告警 (见 4.4 节)
- 启用速率限制 (见 6.3 节)
- 定期审计调用日志

---

## 4. 成本模型

### 4.1 DashScope 定价

**官方定价** (2025年):

| 模型 | 价格 | 维度 |
|------|------|------|
| text-embedding-v4 | ¥0.0007 / 1K tokens | 1024 |
| text-embedding-v3 | ¥0.0005 / 1K tokens | 1536 |

**Token 计算规则**:
- 中文: ~1.5 字符/token
- 英文: ~0.75 单词/token
- 平均: 2 字符/token

### 4.2 成本估算公式

```typescript
/**
 * 成本估算公式
 *
 * 成本 = (文本数量 × 平均长度 / 2) × (¥0.0007 / 1000)
 *
 * 示例:
 * - 1000个笔记, 平均500字符
 * - Token数 = 1000 × 500 / 2 = 250,000
 * - 成本 = 250,000 × 0.0007 / 1000 = ¥0.175
 */
function estimateCost(textCount: number, avgLength: number): number {
  const avgTokens = avgLength / 2;
  const totalTokens = textCount * avgTokens;
  const costPerToken = 0.0007 / 1000;
  return totalTokens * costPerToken;
}
```

### 4.3 实际成本案例

**场景1: 个人用户**

```
假设:
- 笔记数: 100
- 平均长度: 300字符
- 月更新频率: 50%

计算:
- 月生成次数 = 100 × 50% = 50次
- 平均Token = 300 / 2 = 150 tokens
- 总Token = 50 × 150 = 7,500 tokens
- 月成本 = 7,500 × ¥0.0007 / 1000 = ¥0.00525

结论: 每月成本不到1分钱 ✅
```

**场景2: 团队用户**

```
假设:
- 项目数: 500
- 任务数: 2000
- 笔记数: 1000
- 平均长度: 500字符
- 月更新频率: 30%

计算:
- 月生成次数 = (500 + 2000 + 1000) × 30% = 1050次
- 平均Token = 500 / 2 = 250 tokens
- 总Token = 1050 × 250 = 262,500 tokens
- 月成本 = 262,500 × ¥0.0007 / 1000 = ¥0.184

结论: 每月成本不到2毛钱 ✅
```

**场景3: 批量回填**

```
假设:
- 历史笔记: 10,000
- 平均长度: 600字符
- 一次性回填

计算:
- Token数 = 10,000 × (600 / 2) = 3,000,000 tokens
- 成本 = 3,000,000 × ¥0.0007 / 1000 = ¥2.1

结论: 一次性成本约2元 ✅
```

### 4.4 预算控制策略

**月度预算建议**:

| 用户规模 | 月度预算 | 备注 |
|---------|---------|------|
| 个人 (1-10人) | ¥5 | 绝对够用 |
| 小团队 (10-50人) | ¥20 | 包含批量回填 |
| 中型团队 (50-200人) | ¥100 | 高频使用场景 |

**预算监控脚本**:

```typescript
// lib/monitoring/budget-tracker.ts
export async function checkMonthlyBudget() {
  const currentMonth = new Date().toISOString().slice(0, 7);

  // 查询本月调用次数
  const { count } = await supabase
    .from('embedding_migration_log')
    .select('*', { count: 'exact', head: true })
    .gte('processed_at', `${currentMonth}-01`);

  // 估算成本
  const avgTokensPerCall = 200;
  const estimatedCost = (count * avgTokensPerCall * 0.0007) / 1000;

  // 预算阈值
  const budgetLimit = 50; // ¥50
  const usage = (estimatedCost / budgetLimit) * 100;

  if (usage > 80) {
    console.warn(`⚠️ 预算使用率: ${usage.toFixed(1)}%`);
  }

  return { estimatedCost, usage, budgetLimit };
}
```

---

## 5. API 使用指南

### 5.1 VectorClient SDK

**核心 API**:

```typescript
import { vectorClient } from '@/lib/ai/vector-client';

// 1. 生成单个向量
const embedding = await vectorClient.generate('项目描述');

// 2. 生成查询向量 (针对搜索优化)
const queryEmbedding = await vectorClient.generateQuery('搜索关键词');

// 3. 批量生成
const result = await vectorClient.generateBatch(
  ['文本1', '文本2', '文本3'],
  undefined,  // options
  3           // 并发数
);

// 4. 带缓存生成
const cached = await vectorClient.generateCached(
  '相同内容',
  'my-cache-key'  // 可选
);

// 5. 计算相似度
const similarity = vectorClient.similarity(embedding1, embedding2);
console.log(`相似度: ${(similarity * 100).toFixed(1)}%`);

// 6. 估算成本
const cost = vectorClient.estimateCost(100, 500);
console.log(`预计成本: ¥${cost.toFixed(4)}`);

// 7. 计算内容哈希 (幂等性)
const hash = vectorClient.computeContentHash('文本内容');

// 8. 检查是否需要重新生成
const needsUpdate = vectorClient.shouldRegenerate(
  currentHash,
  storedHash,
  lastGeneratedDate,
  30  // 最大天数
);
```

**生成选项**:

```typescript
import { EmbeddingOptions } from '@/lib/ai/vector-client';

const options: EmbeddingOptions = {
  provider: 'dashscope',  // 或 'openai'
  model: 'v4',            // v4 / large / small
  timeout: 10000,         // 10秒超时
};

const embedding = await vectorClient.generate('文本', options);
```

### 5.2 推荐 API 端点

#### 5.2.1 笔记推荐

**端点**: `GET /api/recommendations/notebooks/[id]`

**请求**:
```typescript
const response = await fetch('/api/recommendations/notebooks/abc-123');
const data = await response.json();
```

**响应**:
```json
{
  "data": [
    {
      "id": "xyz-789",
      "title": "相关笔记标题",
      "content": "笔记内容摘要...",
      "similarity": 0.85,
      "tags": ["标签1", "标签2"]
    }
  ],
  "metadata": {
    "query_time_ms": 45,
    "total_candidates": 100
  }
}
```

#### 5.2.2 任务推荐

**端点**: `GET /api/recommendations/tasks/[id]`

**响应格式** (同上)

#### 5.2.3 项目推荐

**端点**: `GET /api/recommendations/projects/[id]`

**响应格式** (同上)

### 5.3 反馈 API 端点

**端点**: `POST /api/recommendations/feedback`

**请求**:
```typescript
await fetch('/api/recommendations/feedback', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    recommendationId: 'rec-123',
    feedbackType: 'adopted',  // adopted / referenced / irrelevant
    comment: '这个推荐很有帮助'  // 可选
  })
});
```

**响应**:
```json
{
  "success": true,
  "message": "反馈已记录"
}
```

---

## 6. 最佳实践

### 6.1 何时生成向量

#### ✅ 推荐生成场景

- **内容创建**: 新建项目/任务/笔记时
- **内容更新**: 修改标题、描述、内容时
- **批量导入**: 从其他系统迁移数据时

#### ❌ 不建议生成场景

- **频繁的小改动**: 修改标签、状态、优先级等元数据
- **临时草稿**: 未正式保存的内容
- **测试数据**: 开发/测试环境的临时数据

#### 实现建议

```typescript
// ✅ 正确: 只在内容变化时生成
const contentHash = vectorClient.computeContentHash(newContent);

if (contentHash !== notebook.content_hash) {
  // 内容变化了，重新生成
  const embedding = await vectorClient.generate(newContent);

  await supabase
    .from('notebooks')
    .update({
      embedding,
      content_hash: contentHash,
      embedding_updated_at: new Date()
    })
    .eq('id', notebookId);
}

// ❌ 错误: 每次更新都生成
await vectorClient.generate(newContent); // 浪费成本
```

### 6.2 如何优化性能

#### 1. 使用批量 API

```typescript
// ❌ 慢: 串行调用
for (const text of texts) {
  await vectorClient.generate(text);
}

// ✅ 快: 批量并发
await vectorClient.generateBatch(texts, undefined, 5);
```

#### 2. 合理设置并发数

```typescript
// ❌ 过高: 容易触发限流
await vectorClient.generateBatch(texts, undefined, 50);

// ✅ 适中: 平衡速度与稳定性
await vectorClient.generateBatch(texts, undefined, 5);
```

#### 3. 利用缓存

```typescript
// ✅ 使用 generateCached() 自动缓存
const embedding = await vectorClient.generateCached(text);
```

#### 4. 异步处理

```typescript
// ✅ 不阻塞用户操作
async function handleNotebookUpdate(id: string, content: string) {
  // 先保存内容
  await supabase
    .from('notebooks')
    .update({ content })
    .eq('id', id);

  // 异步生成向量 (不等待)
  generateEmbeddingAsync(id, content).catch(console.error);

  return { success: true };
}
```

### 6.3 如何编写测试

#### 单元测试示例

```typescript
// lib/ai/__tests__/vector-client.test.ts
import { describe, it, expect, vi } from 'vitest';
import { vectorClient } from '../vector-client';

describe('vectorClient', () => {
  it('should generate embedding for valid text', async () => {
    const embedding = await vectorClient.generate('测试文本');

    expect(embedding).toBeDefined();
    expect(Array.isArray(embedding)).toBe(true);
    expect(embedding.length).toBe(1024); // DashScope v4
  });

  it('should calculate similarity correctly', () => {
    const a = new Array(1024).fill(1);
    const b = new Array(1024).fill(1);

    const similarity = vectorClient.similarity(a, b);
    expect(similarity).toBeCloseTo(1.0, 2);
  });

  it('should estimate cost correctly', () => {
    const cost = vectorClient.estimateCost(100, 500);

    // 100 texts × 250 tokens × ¥0.0007 / 1000
    expect(cost).toBeCloseTo(0.0175, 4);
  });
});
```

#### 集成测试示例

```typescript
// app/api/recommendations/__tests__/notebooks.test.ts
import { describe, it, expect } from 'vitest';

describe('POST /api/recommendations/notebooks', () => {
  it('should return recommendations', async () => {
    const response = await fetch('/api/recommendations/notebooks/test-id');
    const data = await response.json();

    expect(data.data).toBeDefined();
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThan(0);
    expect(data.data[0]).toHaveProperty('similarity');
  });
});
```

---

## 📝 附录

### A. 常用 SQL 查询

```sql
-- 1. 查看索引状态
SELECT * FROM pg_indexes WHERE tablename IN ('projects', 'tasks', 'notebooks');

-- 2. 查看向量维度分布
SELECT
  'projects' AS table,
  array_length(content_embedding_v4, 1) AS dimension,
  COUNT(*)
FROM projects
WHERE content_embedding_v4 IS NOT NULL
GROUP BY array_length(content_embedding_v4, 1);

-- 3. 查找最相似的笔记 (手动查询)
SELECT
  id,
  title,
  1 - (content_embedding_v4 <=> '[0.1, 0.2, ...]'::vector) AS similarity
FROM notebooks
WHERE content_embedding_v4 IS NOT NULL
ORDER BY content_embedding_v4 <=> '[0.1, 0.2, ...]'::vector
LIMIT 5;

-- 4. 统计缺失向量的原因
SELECT
  CASE
    WHEN LENGTH(content) < 10 THEN '内容过短'
    WHEN content_embedding_v4 IS NULL AND updated_at < NOW() - INTERVAL '7 days' THEN '历史数据未回填'
    ELSE '生成失败'
  END AS reason,
  COUNT(*)
FROM notebooks
WHERE content_embedding_v4 IS NULL
GROUP BY reason;
```

### B. 环境变量清单

| 变量名 | 必需 | 说明 | 示例 |
|--------|------|------|------|
| `USE_HIGH_PERFORMANCE_EMBEDDINGS` | 否 | 启用 DashScope | `true` |
| `DASHSCOPE_API_KEY` | 条件 | DashScope API 密钥 | `sk-xxx` |
| `OPENROUTER_API_KEY` | 条件 | OpenAI API 密钥 | `sk-or-v1-xxx` |
| `NEXT_PUBLIC_SUPABASE_URL` | 是 | Supabase URL | `https://xxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | 是 | Supabase 服务角色密钥 | `eyJhbG...` |

### C. 故障排查检查清单

```markdown
向量生成失败排查:
- [ ] 检查环境变量是否配置
- [ ] 验证 API Key 有效性
- [ ] 检查网络连通性
- [ ] 查看应用日志
- [ ] 检查文本长度是否合理

推荐不准确排查:
- [ ] 验证向量维度一致性
- [ ] 检查索引是否存在
- [ ] 调整相似度阈值
- [ ] 检查文本内容质量
- [ ] 运行离线评估

成本异常排查:
- [ ] 检查是否频繁重复生成
- [ ] 验证缓存是否生效
- [ ] 检查批量调用是否优化
- [ ] 查看调用日志统计
```

---

## 📚 相关文档

- [向量数据库战略方案](./向量数据库战略方案-深思熟虑版.md)
- [向量数据库升级 TODO 清单](./向量数据库升级-TODO清单.md)
- [向量数据库审计报告](./向量数据库审计报告_20251017.md)
- [CLAUDE.md - 项目开发指南](../CLAUDE.md)

---

**文档维护**: 请在每次重大更新后修改本文档，保持内容与代码同步。

**反馈渠道**: 如有问题或改进建议，请联系向量智能小组。

**版本历史**:
- v1.0 (2025-10-17): 初版发布
