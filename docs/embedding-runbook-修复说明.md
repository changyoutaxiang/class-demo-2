# 向量数据库操作手册 - 修复说明

> **创建日期**: 2025-10-17
> **修复优先级**: P0 - 立即执行
> **影响范围**: docs/embedding-runbook.md

---

## ✅ 已完成的修复

### 1. 数据库字段名修正 ✅

**问题**: 文档使用简化字段名 `embedding`，实际字段名为 `content_embedding_v4`

**修复位置**:
- 第45-48行：架构概览 - 存储层字段说明 ✅
- 第94-117行：环境变量配置完整性 ✅

**修复内容**:
```sql
-- 修复前
projects.embedding (vector(1024))
tasks.embedding (vector(1024))
notebooks.embedding (vector(1024))

-- 修复后
projects.content_embedding_v4 (vector(1024))
tasks.content_embedding_v4 (vector(1024))
notebooks.content_embedding_v4 (vector(1024)) 主要字段
-- 兼容旧字段: content_embedding (1536D), v2 (3072D)
```

### 2. 环境变量配置补全 ✅

**问题**: 缺少必需的 Supabase 环境变量和安全提醒

**修复内容**:
```bash
# 新增必需的数据库配置
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbG...

# 新增可选配置
EMBEDDING_CACHE_ENABLED=true
EMBEDDING_DEFAULT_TIMEOUT=30000

# 新增安全提醒
⚠️ 禁止在客户端使用 SERVICE_ROLE_KEY
```

---

## ⏳ 待修复的SQL查询字段名

### 全局替换规则

**查找**: `embedding` (独立字段引用)
**替换**: `content_embedding_v4`

**影响的SQL查询位置**:

| 行号 | 查询类型 | 修复说明 |
|------|---------|---------|
| 149 | 查看最近生成的向量 | `embedding IS NOT NULL` → `content_embedding_v4 IS NOT NULL` |
| 214-236 | 覆盖率查询（3个UNION ALL） | 所有 `embedding` → `content_embedding_v4` |
| 247-251 | 覆盖率趋势查询 | `embedding IS NOT NULL` → `content_embedding_v4 IS NOT NULL` |
| 307-316 | 查找缺失向量的记录 | `embedding IS NULL` → `content_embedding_v4 IS NULL` |
| 430-438 | 检查向量维度 | 需要改为支持多版本字段的查询（见下方） |
| 549-551 | 幂等性检查代码示例 | `existing?.embedding` → `existing?.content_embedding_v4` |
| 1010-1032 | 附录SQL查询 | 所有 `embedding` → `content_embedding_v4` |

### 特殊修复：向量维度检查查询（行430）

**修复前**:
```sql
SELECT
  array_length(embedding, 1) AS dimension,
  COUNT(*) AS count
FROM notebooks
WHERE embedding IS NOT NULL
GROUP BY dimension;
```

**修复后**（支持多版本字段）:
```sql
-- 检查向量维度（支持多版本字段）
SELECT
  CASE
    WHEN content_embedding_v4 IS NOT NULL THEN 1024
    WHEN content_embedding_v2 IS NOT NULL THEN 3072
    WHEN content_embedding IS NOT NULL THEN 1536
    ELSE 0
  END AS dimension,
  COUNT(*) AS count
FROM notebooks
GROUP BY dimension
ORDER BY dimension DESC;

-- 或使用统计视图（推荐）
SELECT * FROM notebook_embedding_stats_v2;
```

---

## 📝 其他建议改进

### 3. RPC 函数名称补充

**位置**: 第76行 - 数据流图部分

**建议补充**:
```markdown
#### 推荐查询流程
D --> E[RPC函数调用]
E --> F{函数路由}
F -->|笔记| G[get_related_notebooks_v4]
F -->|任务| H[search_similar_tasks]
F -->|项目| I[search_similar_projects]
```

### 4. 成本估算公式对齐

**位置**: 第588-606行

**建议补充实际代码的精确公式**:
```typescript
import { estimateTokenCount, estimateEmbeddingCost } from '@/lib/ai/embeddings';

// 精确Token计算（中英文分段）
const tokens = estimateTokenCount('混合中文English文本');
// 中文: 每1.5字符 ≈ 1 token
// 英文: 每4字符 ≈ 1 token

// 成本计算
const cost = estimateEmbeddingCost(tokens, 'v4');
// v4:    ¥0.01 / million tokens
// small: ¥0.02 / million tokens
// large: ¥0.13 / million tokens
```

---

## 🚀 修复执行计划

### 第一阶段（P0 - 立即完成）✅
- [x] 架构概览字段名修正
- [x] 环境变量配置补全
- [ ] SQL查询字段名批量替换（使用编辑器全局查找替换）

### 第二阶段（P1 - 本周完成）
- [ ] 补充RPC函数说明
- [ ] 对齐成本估算公式
- [ ] 添加性能基准测试章节
- [ ] 添加安全最佳实践章节

### 第三阶段（P2 - 后续改进）
- [ ] 添加故障诊断流程图
- [ ] 补充API端点参数说明
- [ ] 创建自动化验证脚本

---

## 📋 快速修复命令

**使用 sed 批量替换**（Mac/Linux）:
```bash
cd docs/

# 备份原文件
cp embedding-runbook.md embedding-runbook.md.bak

# 批量替换字段名
sed -i '' 's/\.embedding IS NOT NULL/.content_embedding_v4 IS NOT NULL/g' embedding-runbook.md
sed -i '' 's/\.embedding IS NULL/.content_embedding_v4 IS NULL/g' embedding-runbook.md
sed -i '' 's/(embedding,/(content_embedding_v4,/g' embedding-runbook.md
sed -i '' 's/WHERE embedding/WHERE content_embedding_v4/g' embedding-runbook.md
sed -i '' 's/FILTER (WHERE embedding/FILTER (WHERE content_embedding_v4/g' embedding-runbook.md

# 验证修复
diff embedding-runbook.md.bak embedding-runbook.md
```

**手动修复清单**:
- [ ] 行149: 查看最近生成的向量
- [ ] 行214-236: 覆盖率查询（3处）
- [ ] 行247-251: 覆盖率趋势
- [ ] 行307-316: 查找缺失向量
- [ ] 行430-438: 检查向量维度（需要特殊处理）
- [ ] 行549-551: 幂等性检查代码
- [ ] 行1010-1032: 附录SQL查询（3处）

---

## ✅ 验证清单

修复完成后，执行以下验证：

- [ ] 所有SQL查询使用正确的字段名 `content_embedding_v4`
- [ ] 环境变量配置完整且包含安全提醒
- [ ] 架构图准确反映实际数据库结构
- [ ] 代码示例可直接运行（不会因字段名错误而失败）
- [ ] 与 `supabase/migrations/20251010_add_dashscope_embedding.sql` 一致

---

**负责人**: 向量智能小组
**预计完成时间**: 2025-10-17
**优先级**: P0（最高优先级）
