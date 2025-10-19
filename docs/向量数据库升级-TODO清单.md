# 向量数据库升级优化 - 详细 TODO 清单

> **创建日期**: 2025-10-17
> **版本**: v1.0
> **预计周期**: 6周
> **状态**: 🚀 准备启动
> **参考文档**:
> - [向量数据库战略方案-深思熟虑版.md](./向量数据库战略方案-深思熟虑版.md)
> - [向量数据库战略规划 2.0（更新版）.md](./向量数据库战略规划%202.0（更新版）.md)

---

## 📊 项目概览

### 🎯 核心目标

1. **覆盖率提升**: 将活跃项目/任务/笔记的 embedding 覆盖率从当前状态（项目35%、任务13%、笔记73%）提升至 **≥80%**
2. **体验优化**: 在关键触点（笔记、任务、项目、AI助手）提供可解释、可反馈的关联推荐，采纳率 **≥60%**
3. **智能增强**: 为 AI 场景提供统一的语义上下文检索接口，打通风险预警、预算监控等路径
4. **运营监控**: 建立可视化仪表盘、成本预算、报警链路，实现 embedding 成本月度可控（偏差 **≤15%**）
5. **质量保障**: 引入自动化测试与离线评估基线，离线 Top-K 命中率 **≥75%**

### 📈 关键指标

| 指标 | 当前状态 | 目标值 | 数据来源 |
|------|---------|-------|----------|
| **Embedding 覆盖率** | 项目35%、任务13%、笔记73% | ≥80% | `project_embedding_stats`、`task_embedding_stats`、`notebook_embedding_stats` |
| **推荐采纳率（👍）** | 待验证 | ≥60% | `recommendation_feedbacks` 表 |
| **推荐响应时间** | 符合预期 | <1s P95 | Next.js Route logs + Supabase 函数 |
| **DashScope 请求成功率** | - | ≥98% | 应用日志 + 错误监控 |
| **Embedding 月度成本偏差** | - | ≤15% | 调用日志 + 费用估算脚本 |
| **离线评估命中率** | - | ≥75% Top-5 | 评估脚本输出 |

### 🚨 当前痛点

1. **数据覆盖不足**: 缺少实时生成与回填流程，脚本运行无审计
2. **服务接口重复**: `lib/ai/embeddings.ts` 和旧版 `lib/ai/embedding-service.ts` 并存
3. **前端触点单一**: 只有笔记详情页使用推荐，项目/任务/AI助手未接入
4. **监控体系空白**: 无仪表盘、无成本监控、无质量评估
5. **测试覆盖为零**: 无单元测试、无集成测试、无 E2E 测试

---

## 🗓️ 阶段划分

### ✅ 阶段S0：基线核查与统一（Week 0-1）

**目标**: 清理历史债务，统一技术栈，建立运维规范

#### S0.1 梳理当前向量数据状态，输出审计报告

**优先级**: 🔴 最高
**预计工时**: 4小时
**负责人**: 待分配

**任务描述**:
- 检查所有表的向量字段（`projects.embedding`、`tasks.embedding`、`notebooks.embedding`）
- 统计当前覆盖率（已有向量的记录数 / 总记录数）
- 检查向量维度（1536D / 1024D / 3072D 混用情况）
- 验证索引状态（`ivfflat` 索引是否存在且有效）
- 检查 RLS 策略是否正确配置
- 检查 `embedding_migration_log` 表的数据完整性

**交付物**:
- 📄 审计报告：`docs/向量数据库审计报告_YYYYMMDD.md`
- 📊 数据表格：覆盖率、维度分布、索引状态
- ⚠️ 问题清单：需要修复的数据不一致问题

**验收标准**:
- [ ] 审计报告包含所有关键数据
- [ ] 覆盖率数据准确（可通过 SQL 验证）
- [ ] 识别出所有数据质量问题
- [ ] 提出明确的修复建议

**SQL 查询参考**:
```sql
-- 检查项目覆盖率
SELECT
  COUNT(*) FILTER (WHERE embedding IS NOT NULL) AS has_embedding,
  COUNT(*) AS total,
  ROUND(100.0 * COUNT(*) FILTER (WHERE embedding IS NOT NULL) / COUNT(*), 2) AS coverage_pct
FROM projects;

-- 检查向量维度
SELECT
  array_length(embedding, 1) AS dimension,
  COUNT(*) AS count
FROM projects
WHERE embedding IS NOT NULL
GROUP BY dimension;

-- 检查索引
SELECT
  indexname,
  indexdef
FROM pg_indexes
WHERE tablename IN ('projects', 'tasks', 'notebooks');
```

---

#### S0.2 统一 embedding 服务，移除旧版 embedding-service.ts

**优先级**: 🔴 最高
**预计工时**: 6小时
**负责人**: 待分配
**依赖**: S0.1

**任务描述**:
- 审查所有调用 `lib/ai/embedding-service.ts` 的代码（使用 Grep 工具）
- 迁移所有调用到 `lib/ai/embeddings.ts`
- 创建统一的向量客户端 SDK：`lib/ai/vector-client.ts`
- 封装常用操作（生成、缓存、批量处理、成本估算）
- 删除旧版 `embedding-service.ts`
- 更新所有导入语句

**交付物**:
- 🗂️ 新文件：`lib/ai/vector-client.ts`
- 🔧 迁移脚本：记录所有迁移的文件和代码行
- 🧪 单元测试：`vector-client.test.ts`
- 📝 API 文档：在 `docs/embedding-runbook.md` 中添加使用示例

**验收标准**:
- [ ] 所有旧版调用已迁移（通过 Grep 验证无残留）
- [ ] `embedding-service.ts` 已删除
- [ ] 新 SDK 包含缓存、批量、成本估算功能
- [ ] 单元测试覆盖率 ≥80%
- [ ] 所有 API 路由正常工作（手动测试）

**迁移清单**:
```typescript
// 需要迁移的文件（通过 Grep 查找）
grep -r "embedding-service" --include="*.ts" --include="*.tsx" app/ lib/ components/

// 统一 SDK 接口设计
export const vectorClient = {
  // 单个生成
  generate: (text: string, options?: EmbeddingOptions) => Promise<number[]>,

  // 批量生成（自动分块）
  generateBatch: (texts: string[], options?: EmbeddingOptions) => Promise<number[][]>,

  // 带缓存的生成
  generateCached: (text: string, cacheKey: string) => Promise<number[]>,

  // 成本估算
  estimateCost: (textCount: number, avgLength: number) => number,

  // 内容哈希（幂等性）
  computeContentHash: (text: string) => string,
}
```

---

#### S0.3 优化 generate-embeddings-direct.ts 脚本，添加 Dry-run 模式

**优先级**: 🟡 高
**预计工时**: 4小时
**负责人**: 待分配
**依赖**: S0.2

**任务描述**:
- 添加 `--dry-run` 参数，模拟运行不实际写入数据库
- 添加 `--table` 参数，支持指定表（projects / tasks / notebooks / all）
- 添加 `--limit` 参数，限制处理数量（用于测试）
- 添加详细日志（处理进度、成功/失败数、成本估算）
- 添加错误处理和重试机制
- 添加审计日志写入 `embedding_migration_log` 表

**交付物**:
- 🔧 优化后的脚本：`scripts/generate-embeddings-direct.ts`
- 📝 使用文档：在 `docs/embedding-runbook.md` 中添加使用示例
- 🧪 测试报告：dry-run 模式验证结果

**验收标准**:
- [ ] Dry-run 模式不写入数据库（验证数据库记录数无变化）
- [ ] 支持按表、按数量执行
- [ ] 日志清晰易读，包含进度条
- [ ] 错误自动重试（最多3次）
- [ ] 审计日志完整记录

**脚本使用示例**:
```bash
# Dry-run 模式，查看将处理哪些数据
npm run generate-embeddings -- --dry-run --table projects

# 限制处理数量（测试用）
npm run generate-embeddings -- --table notebooks --limit 10

# 处理所有表
npm run generate-embeddings -- --table all

# 只处理缺失 embedding 的记录
npm run generate-embeddings -- --table tasks --only-missing
```

---

#### S0.4 编写向量数据库操作手册（embedding-runbook.md）

**优先级**: 🟡 高
**预计工时**: 3小时
**负责人**: 待分配
**依赖**: S0.1, S0.2, S0.3

**任务描述**:
- 编写完整的操作手册，包含以下章节：
  1. 架构概览（向量系统组成、数据流）
  2. 日常运维（如何生成、如何回填、如何监控）
  3. 故障处理（常见问题、排查步骤、解决方案）
  4. 成本模型（DashScope 定价、成本估算公式）
  5. API 使用指南（vector-client SDK、推荐 API）
  6. 最佳实践（何时生成、如何优化、如何测试）

**交付物**:
- 📄 操作手册：`docs/embedding-runbook.md`

**验收标准**:
- [ ] 包含所有必需章节
- [ ] 代码示例可直接运行
- [ ] SQL 查询可直接执行
- [ ] 故障处理有明确步骤
- [ ] 团队成员评审通过

**文档结构**:
```markdown
# 向量数据库操作手册

## 1. 架构概览
- 系统组成（DashScope、pgvector、缓存层）
- 数据流图（创建 → 生成 → 存储 → 检索）

## 2. 日常运维
### 2.1 生成 Embedding
- 自动生成（CRUD API 触发）
- 手动生成（脚本执行）
- 批量回填（历史数据）

### 2.2 监控检查
- 覆盖率查询 SQL
- 成本统计脚本
- 失败日志查看

## 3. 故障处理
### 3.1 DashScope API 失败
- 症状、原因、解决方案
### 3.2 向量检索不准确
- 症状、原因、解决方案
### 3.3 成本超标
- 症状、原因、解决方案

## 4. 成本模型
- DashScope 定价：¥0.0007/1K tokens
- 成本估算公式
- 预算控制策略

## 5. API 使用指南
- vector-client SDK
- 推荐 API 端点
- 反馈 API 端点

## 6. 最佳实践
- 何时生成向量
- 如何优化性能
- 如何编写测试
```

---

### ✅ 阶段S1：自动生成与覆盖闭环（Week 1-3）

**目标**: 从手动到自动，提升覆盖率至≥80%

#### S1.1 创建 embedding_jobs 表和队列系统

**优先级**: 🔴 最高
**预计工时**: 6小时
**负责人**: 待分配
**依赖**: S0 全部完成

**任务描述**:
- 创建 `embedding_jobs` 表（存储待处理的 embedding 任务）
- 设计表结构：任务ID、实体类型、实体ID、状态、重试次数、错误信息
- 添加索引：按状态、创建时间查询
- 配置 RLS 策略（允许服务角色读写）
- 编写队列管理函数（入队、出队、更新状态）

**交付物**:
- 📄 迁移文件：`supabase/migrations/YYYYMMDD_create_embedding_jobs.sql`
- 🔧 SQL 函数：`enqueue_embedding_job`、`dequeue_embedding_job`、`update_job_status`
- 🧪 测试脚本：验证队列操作

**验收标准**:
- [ ] 表创建成功（通过 Supabase Dashboard 验证）
- [ ] 索引正确配置（查询性能符合预期）
- [ ] RLS 策略生效（服务角色可读写，用户角色只读）
- [ ] 队列函数正常工作（手动测试入队/出队）

**表结构设计**:
```sql
CREATE TABLE embedding_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('project', 'task', 'notebook')),
  entity_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  retry_count INTEGER DEFAULT 0,
  max_retries INTEGER DEFAULT 3,
  error_message TEXT,
  content_hash TEXT, -- 用于幂等性检查
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ
);

-- 索引
CREATE INDEX idx_embedding_jobs_status ON embedding_jobs(status);
CREATE INDEX idx_embedding_jobs_created_at ON embedding_jobs(created_at);
CREATE INDEX idx_embedding_jobs_entity ON embedding_jobs(entity_type, entity_id);

-- RLS 策略
ALTER TABLE embedding_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role can manage all jobs"
ON embedding_jobs FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "Users can view jobs"
ON embedding_jobs FOR SELECT
TO authenticated
USING (true);
```

---

#### S1.2 在项目/任务/笔记 CRUD API 中集成自动触发

**优先级**: 🔴 最高
**预计工时**: 8小时
**负责人**: 待分配
**依赖**: S1.1

**任务描述**:
- 在以下 API 路由中添加 embedding 任务入队逻辑：
  - `app/api/projects/[id]/route.ts` (PUT - 更新项目)
  - `app/api/projects/route.ts` (POST - 创建项目)
  - `app/api/tasks/[id]/route.ts` (PUT - 更新任务)
  - `app/api/tasks/route.ts` (POST - 创建任务)
  - `app/api/notebooks/[id]/route.ts` (PUT - 更新笔记)
  - `app/api/notebooks/route.ts` (POST - 创建笔记)
- 计算内容哈希，避免重复生成
- 异步入队，不阻塞主流程
- 添加错误处理和日志

**交付物**:
- 🔧 更新后的 API 路由文件
- 🗂️ 工具函数：`lib/ai/embedding-queue.ts`（封装入队逻辑）
- 🧪 集成测试：验证创建/更新操作触发入队

**验收标准**:
- [ ] 创建/更新操作自动入队（查询 `embedding_jobs` 表验证）
- [ ] 内容哈希幂等（相同内容不重复入队）
- [ ] 主流程不阻塞（响应时间无明显增加）
- [ ] 错误不影响主业务（入队失败只记录日志）

**代码示例**:
```typescript
// lib/ai/embedding-queue.ts
export async function enqueueEmbeddingJob(
  entityType: 'project' | 'task' | 'notebook',
  entityId: string,
  content: string
) {
  try {
    const contentHash = computeContentHash(content);

    // 检查是否已存在相同哈希的任务
    const { data: existing } = await supabase
      .from('embedding_jobs')
      .select('id')
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .eq('content_hash', contentHash)
      .eq('status', 'completed')
      .single();

    if (existing) {
      console.log('Embedding already exists for this content, skipping');
      return;
    }

    // 入队
    await supabase.from('embedding_jobs').insert({
      entity_type: entityType,
      entity_id: entityId,
      content_hash: contentHash,
      status: 'pending'
    });

    console.log(`Enqueued embedding job: ${entityType}/${entityId}`);
  } catch (error) {
    console.error('Failed to enqueue embedding job:', error);
    // 不抛出错误，避免影响主流程
  }
}

// app/api/projects/[id]/route.ts
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  // ... 现有的更新逻辑 ...

  // 异步入队 embedding 任务
  const content = `${project.name}\n${project.description}\n${project.goals || ''}`;
  enqueueEmbeddingJob('project', params.id, content);

  return NextResponse.json({ data: project });
}
```

---

#### S1.3 开发 process-embedding-jobs 脚本（批处理/重试/回滚）

**优先级**: 🔴 最高
**预计工时**: 10小时
**负责人**: 待分配
**依赖**: S1.2

**任务描述**:
- 创建队列处理脚本：`scripts/process-embedding-jobs.ts`
- 支持批量处理（一次处理N个任务，默认10个）
- 支持失败重试（指数退避策略）
- 支持手动回滚（标记任务为失败并记录原因）
- 添加详细日志（处理进度、成功率、失败原因）
- 写入审计日志到 `embedding_migration_log`

**交付物**:
- 🔧 脚本文件：`scripts/process-embedding-jobs.ts`
- 📝 使用文档：在 `docs/embedding-runbook.md` 中添加章节
- 🧪 测试报告：验证批处理、重试、回滚功能

**验收标准**:
- [ ] 批量处理成功（一次处理10个任务）
- [ ] 失败自动重试（最多3次，指数退避）
- [ ] 回滚功能正常（可手动标记任务失败）
- [ ] 日志详细清晰（包含进度、成功率、错误信息）
- [ ] 审计日志完整（每次运行记录到数据库）

**脚本逻辑**:
```typescript
// scripts/process-embedding-jobs.ts
async function processEmbeddingJobs(batchSize = 10) {
  // 1. 获取待处理任务
  const { data: jobs } = await supabase
    .from('embedding_jobs')
    .select('*')
    .eq('status', 'pending')
    .lt('retry_count', 3)
    .order('created_at', { ascending: true })
    .limit(batchSize);

  if (!jobs || jobs.length === 0) {
    console.log('No pending jobs');
    return;
  }

  console.log(`Processing ${jobs.length} jobs...`);

  // 2. 逐个处理
  for (const job of jobs) {
    try {
      // 标记为处理中
      await updateJobStatus(job.id, 'processing');

      // 获取实体内容
      const content = await getEntityContent(job.entity_type, job.entity_id);

      // 生成向量
      const embedding = await vectorClient.generate(content);

      // 更新实体表
      await updateEntityEmbedding(job.entity_type, job.entity_id, embedding);

      // 标记为完成
      await updateJobStatus(job.id, 'completed');

      console.log(`✅ Completed: ${job.entity_type}/${job.entity_id}`);
    } catch (error) {
      // 重试逻辑
      const retryCount = job.retry_count + 1;

      if (retryCount < job.max_retries) {
        // 标记为待处理，增加重试次数
        await supabase
          .from('embedding_jobs')
          .update({
            status: 'pending',
            retry_count: retryCount,
            error_message: error.message,
            updated_at: new Date()
          })
          .eq('id', job.id);

        console.log(`⚠️ Retry ${retryCount}/${job.max_retries}: ${job.entity_type}/${job.entity_id}`);
      } else {
        // 标记为失败
        await updateJobStatus(job.id, 'failed', error.message);
        console.error(`❌ Failed: ${job.entity_type}/${job.entity_id}`, error);
      }
    }
  }
}

// 定时运行（每5分钟）
setInterval(() => {
  processEmbeddingJobs(10);
}, 5 * 60 * 1000);
```

---

#### S1.4 构建覆盖率仪表盘（embedding_migration_log 数据面板）

**优先级**: 🟡 高
**预计工时**: 8小时
**负责人**: 待分配
**依赖**: S1.3

**任务描述**:
- 在 `app/(dashboard)/settings/ai-config` 页面添加向量覆盖率模块
- 显示实时覆盖率（项目、任务、笔记本）
- 显示处理队列状态（待处理、处理中、已完成、失败）
- 显示成本统计（累计调用次数、预估费用）
- 显示最近处理日志（最新10条）
- 添加手动触发按钮（触发批量处理）

**交付物**:
- 🎨 UI 组件：`components/ai/EmbeddingCoverageDashboard.tsx`
- 🔧 API 端点：`app/api/admin/embedding-stats/route.ts`
- 🧪 UI 测试：验证数据显示和交互

**验收标准**:
- [ ] 覆盖率数据实时显示（刷新页面更新）
- [ ] 队列状态准确（与数据库一致）
- [ ] 成本统计正确（与实际调用匹配）
- [ ] 手动触发功能正常（点击按钮触发处理）
- [ ] UI 响应式设计（移动端适配）

**UI 设计参考**:
```tsx
// components/ai/EmbeddingCoverageDashboard.tsx
export function EmbeddingCoverageDashboard() {
  const { data: stats } = useQuery(['embedding-stats'], fetchEmbeddingStats);

  return (
    <Card>
      <CardHeader>
        <CardTitle>向量数据库覆盖率</CardTitle>
      </CardHeader>
      <CardContent>
        {/* 覆盖率进度条 */}
        <div className="space-y-4">
          <div>
            <div className="flex justify-between mb-2">
              <span>项目</span>
              <span>{stats?.projects.coverage}%</span>
            </div>
            <Progress value={stats?.projects.coverage} />
            <p className="text-sm text-muted-foreground mt-1">
              {stats?.projects.has_embedding} / {stats?.projects.total} 已覆盖
            </p>
          </div>

          {/* 任务、笔记本类似 */}
        </div>

        {/* 队列状态 */}
        <div className="grid grid-cols-4 gap-4 mt-6">
          <StatCard label="待处理" value={stats?.queue.pending} />
          <StatCard label="处理中" value={stats?.queue.processing} />
          <StatCard label="已完成" value={stats?.queue.completed} />
          <StatCard label="失败" value={stats?.queue.failed} />
        </div>

        {/* 成本统计 */}
        <div className="mt-6">
          <h4 className="font-semibold mb-2">成本统计</h4>
          <p>累计调用: {stats?.cost.total_calls} 次</p>
          <p>预估费用: ¥{stats?.cost.estimated_cost}</p>
        </div>

        {/* 手动触发按钮 */}
        <Button onClick={handleTriggerProcessing} className="mt-4">
          手动触发批量处理
        </Button>
      </CardContent>
    </Card>
  );
}
```

---

#### S1.5 将覆盖率提升至 ≥80%（项目/任务/笔记）

**优先级**: 🔴 最高
**预计工时**: 4小时（执行） + 监控时间
**负责人**: 待分配
**依赖**: S1.4

**任务描述**:
- 执行批量回填脚本，处理所有历史数据
- 监控处理进度和成功率
- 处理失败任务（手动排查和重试）
- 验证覆盖率达到目标（≥80%）
- 生成覆盖率报告

**交付物**:
- 📊 覆盖率报告：`docs/覆盖率达标报告_YYYYMMDD.md`
- 🔧 失败任务分析：失败原因、解决方案
- ✅ 达标证明：SQL 查询结果截图

**验收标准**:
- [ ] 项目覆盖率 ≥80%
- [ ] 任务覆盖率 ≥80%
- [ ] 笔记本覆盖率 ≥80%
- [ ] 失败率 <5%
- [ ] 覆盖率报告完整

**执行步骤**:
```bash
# 1. 先 dry-run 查看需要处理的数量
npm run generate-embeddings -- --dry-run --table all

# 2. 分批处理（避免一次性压垮 API）
npm run generate-embeddings -- --table projects --batch-size 50
npm run generate-embeddings -- --table tasks --batch-size 50
npm run generate-embeddings -- --table notebooks --batch-size 50

# 3. 检查失败任务
npm run check-failed-jobs

# 4. 重试失败任务
npm run retry-failed-jobs

# 5. 验证覆盖率
npm run check-coverage
```

**验证 SQL**:
```sql
-- 验证覆盖率达标
SELECT
  'projects' AS entity_type,
  COUNT(*) FILTER (WHERE embedding IS NOT NULL) AS has_embedding,
  COUNT(*) AS total,
  ROUND(100.0 * COUNT(*) FILTER (WHERE embedding IS NOT NULL) / COUNT(*), 2) AS coverage_pct
FROM projects
UNION ALL
SELECT
  'tasks',
  COUNT(*) FILTER (WHERE embedding IS NOT NULL),
  COUNT(*),
  ROUND(100.0 * COUNT(*) FILTER (WHERE embedding IS NOT NULL) / COUNT(*), 2)
FROM tasks
UNION ALL
SELECT
  'notebooks',
  COUNT(*) FILTER (WHERE embedding IS NOT NULL),
  COUNT(*),
  ROUND(100.0 * COUNT(*) FILTER (WHERE embedding IS NOT NULL) / COUNT(*), 2)
FROM notebooks;
```

---

### ✅ 阶段S2：产品体验扩展（Week 3-5）

**目标**: 从单点到多点，覆盖关键用户触点

#### S2.1 开发统一推荐 UI 组件库（列表/解释/反馈/加载）

**优先级**: 🔴 最高
**预计工时**: 12小时
**负责人**: 待分配
**依赖**: S1 全部完成

**任务描述**:
- 创建可复用的推荐组件库：
  - `RecommendationList`: 推荐列表容器
  - `RecommendationCard`: 单个推荐卡片
  - `RecommendationExplanation`: 推荐理由说明
  - `RecommendationFeedback`: 反馈按钮（👍采纳、📖参考、❌无关）
  - `RecommendationSkeleton`: 加载骨架屏
- 统一样式和交互（符合 shadcn/ui New York 风格）
- 支持自定义配置（颜色、布局、显示字段）
- 添加无障碍支持（ARIA 标签、键盘导航）

**交付物**:
- 🎨 组件库：`components/recommendations/` 目录
- 📝 组件文档：Storybook 或 README
- 🧪 组件测试：Vitest + React Testing Library
- 🎨 样式规范：统一的设计 tokens

**验收标准**:
- [ ] 所有组件可独立使用
- [ ] 样式符合项目设计系统
- [ ] 支持 TypeScript 类型提示
- [ ] 测试覆盖率 ≥80%
- [ ] 无障碍评分 ≥90（Lighthouse）

**组件接口设计**:
```tsx
// components/recommendations/RecommendationList.tsx
interface RecommendationListProps {
  items: Recommendation[];
  entityType: 'project' | 'task' | 'notebook';
  onFeedback?: (recommendationId: string, type: FeedbackType) => void;
  loading?: boolean;
  emptyMessage?: string;
  maxItems?: number;
}

export function RecommendationList({ items, entityType, onFeedback, ... }: RecommendationListProps) {
  if (loading) return <RecommendationSkeleton count={3} />;
  if (items.length === 0) return <EmptyState message={emptyMessage} />;

  return (
    <div className="space-y-4">
      {items.map(item => (
        <RecommendationCard
          key={item.id}
          recommendation={item}
          entityType={entityType}
          onFeedback={onFeedback}
        />
      ))}
    </div>
  );
}

// components/recommendations/RecommendationCard.tsx
interface RecommendationCardProps {
  recommendation: Recommendation;
  entityType: 'project' | 'task' | 'notebook';
  onFeedback?: (recommendationId: string, type: FeedbackType) => void;
  showExplanation?: boolean;
}

export function RecommendationCard({ recommendation, entityType, onFeedback, ... }: RecommendationCardProps) {
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{recommendation.title}</CardTitle>
          <Badge variant="outline">相似度: {recommendation.similarity}%</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4">
          {recommendation.description}
        </p>

        {showExplanation && (
          <RecommendationExplanation reason={recommendation.reason} />
        )}

        <RecommendationFeedback
          recommendationId={recommendation.id}
          onFeedback={onFeedback}
        />
      </CardContent>
    </Card>
  );
}

// components/recommendations/RecommendationFeedback.tsx
interface RecommendationFeedbackProps {
  recommendationId: string;
  onFeedback?: (recommendationId: string, type: FeedbackType) => void;
  compact?: boolean;
}

export function RecommendationFeedback({ recommendationId, onFeedback, compact }: RecommendationFeedbackProps) {
  const [selected, setSelected] = useState<FeedbackType | null>(null);

  const handleFeedback = (type: FeedbackType) => {
    setSelected(type);
    onFeedback?.(recommendationId, type);

    // 调用 API
    submitFeedback({ recommendationId, type });
  };

  return (
    <div className="flex gap-2">
      <Button
        size={compact ? 'sm' : 'default'}
        variant={selected === 'adopted' ? 'default' : 'outline'}
        onClick={() => handleFeedback('adopted')}
      >
        👍 采纳
      </Button>
      <Button
        size={compact ? 'sm' : 'default'}
        variant={selected === 'referenced' ? 'default' : 'outline'}
        onClick={() => handleFeedback('referenced')}
      >
        📖 参考
      </Button>
      <Button
        size={compact ? 'sm' : 'default'}
        variant={selected === 'irrelevant' ? 'destructive' : 'outline'}
        onClick={() => handleFeedback('irrelevant')}
      >
        ❌ 无关
      </Button>
    </div>
  );
}
```

---

#### S2.2 在任务详情页集成推荐组件

**优先级**: 🔴 最高
**预计工时**: 6小时
**负责人**: 待分配
**依赖**: S2.1

**任务描述**:
- 在任务详情页（`components/task/task-detail-dialog.tsx`）添加推荐区域
- 调用任务推荐 API（`/api/recommendations/tasks/[id]`）
- 使用统一推荐组件库展示结果
- 添加加载状态和错误处理
- 优化布局（侧边栏或底部区域）

**交付物**:
- 🔧 更新后的任务详情组件
- 🧪 E2E 测试：验证推荐功能
- 📸 UI 截图：展示最终效果

**验收标准**:
- [ ] 推荐区域正确显示（有推荐时）
- [ ] 无推荐时显示友好提示
- [ ] 加载状态流畅（骨架屏）
- [ ] 反馈功能正常（点击后立即响应）
- [ ] 布局美观且不影响主内容

**代码示例**:
```tsx
// components/task/task-detail-dialog.tsx (新增部分)
import { RecommendationList } from '@/components/recommendations/RecommendationList';
import { useQuery } from '@tanstack/react-query';

export function TaskDetailDialog({ taskId, open, onOpenChange }: TaskDetailDialogProps) {
  // 现有代码...

  // 获取推荐
  const { data: recommendations, isLoading } = useQuery(
    ['task-recommendations', taskId],
    () => fetch(`/api/recommendations/tasks/${taskId}`).then(r => r.json()),
    {
      enabled: open && !!taskId,
      staleTime: 5 * 60 * 1000, // 5分钟缓存
    }
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>任务详情</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-6">
          {/* 左侧：任务主内容（现有代码） */}
          <div className="col-span-2">
            {/* ... 现有的任务详情 UI ... */}
          </div>

          {/* 右侧：推荐区域（新增） */}
          <div className="col-span-1">
            <h3 className="text-lg font-semibold mb-4">相关历史经验</h3>
            <RecommendationList
              items={recommendations?.data || []}
              entityType="task"
              loading={isLoading}
              emptyMessage="暂无相关任务推荐"
              maxItems={5}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

---

#### S2.3 在项目详情页集成推荐组件

**优先级**: 🟡 高
**预计工时**: 6小时
**负责人**: 待分配
**依赖**: S2.1

**任务描述**:
- 在项目详情页（`app/(dashboard)/projects/[id]/page.tsx`）添加推荐区域
- 调用项目推荐 API（`/api/recommendations/projects/[id]`）
- 使用统一推荐组件库展示结果
- 添加加载状态和错误处理
- 优化布局（Tab 或侧边栏）

**交付物**:
- 🔧 更新后的项目详情页面
- 🧪 E2E 测试：验证推荐功能
- 📸 UI 截图：展示最终效果

**验收标准**:
- [ ] 推荐区域正确显示
- [ ] 与现有 Tab 布局协调
- [ ] 反馈功能正常
- [ ] 响应式设计良好

---

#### S2.4 在 Workspace 侧边栏集成推荐组件

**优先级**: 🟡 高
**预计工时**: 8小时
**负责人**: 待分配
**依赖**: S2.1

**任务描述**:
- 在 Workspace 页面（`app/(dashboard)/workspace/page.tsx`）添加智能推荐侧边栏
- 根据当前操作上下文提供推荐（最近查看的项目/任务）
- 支持收起/展开
- 添加快速访问入口
- 优化移动端体验

**交付物**:
- 🔧 更新后的 Workspace 页面
- 🎨 侧边栏组件：`components/workspace/RecommendationSidebar.tsx`
- 🧪 测试：验证上下文感知推荐

**验收标准**:
- [ ] 侧边栏可收起/展开
- [ ] 推荐基于当前上下文
- [ ] 移动端适配良好
- [ ] 不影响主工作区性能

---

#### S2.5 为 AI 助手增加语义上下文检索入口

**优先级**: 🔴 最高
**预计工时**: 10小时
**负责人**: 待分配
**依赖**: S2.1

**任务描述**:
- 在 AI 助手对话时，自动检索相关项目/任务/笔记作为上下文
- 创建上下文构建器：`lib/ai/context-builder.ts`
- 在 AI 对话 API（`app/api/ai/conversations/route.ts`）中集成
- 显示使用的上下文（可折叠区域）
- 优化 Token 使用（智能截断长文本）

**交付物**:
- 🗂️ 上下文构建器：`lib/ai/context-builder.ts`
- 🔧 更新后的 AI 对话 API
- 🎨 UI 组件：显示上下文来源
- 🧪 测试：验证上下文准确性

**验收标准**:
- [ ] AI 对话自动包含相关上下文
- [ ] 上下文来源清晰标注
- [ ] Token 使用优化（<2K tokens）
- [ ] 推荐准确率提升（用户反馈）

**代码示例**:
```typescript
// lib/ai/context-builder.ts
export async function buildSemanticContext(
  query: string,
  options: {
    maxTokens?: number;
    includeProjects?: boolean;
    includeTasks?: boolean;
    includeNotebooks?: boolean;
  } = {}
) {
  const {
    maxTokens = 2000,
    includeProjects = true,
    includeTasks = true,
    includeNotebooks = true,
  } = options;

  // 1. 生成查询向量
  const queryEmbedding = await vectorClient.generate(query);

  // 2. 并行检索相关内容
  const [projects, tasks, notebooks] = await Promise.all([
    includeProjects ? searchProjects(queryEmbedding, 3) : [],
    includeTasks ? searchTasks(queryEmbedding, 5) : [],
    includeNotebooks ? searchNotebooks(queryEmbedding, 3) : [],
  ]);

  // 3. 构建上下文文本
  let context = '';
  const sources = [];

  if (projects.length > 0) {
    context += '## 相关项目\n\n';
    projects.forEach(p => {
      context += `- **${p.name}**: ${p.description}\n`;
      sources.push({ type: 'project', id: p.id, title: p.name });
    });
    context += '\n';
  }

  if (tasks.length > 0) {
    context += '## 相关任务\n\n';
    tasks.forEach(t => {
      context += `- **${t.title}**: ${t.description}\n`;
      sources.push({ type: 'task', id: t.id, title: t.title });
    });
    context += '\n';
  }

  if (notebooks.length > 0) {
    context += '## 相关笔记\n\n';
    notebooks.forEach(n => {
      context += `- **${n.title}**: ${truncate(n.content, 200)}\n`;
      sources.push({ type: 'notebook', id: n.id, title: n.title });
    });
  }

  // 4. Token 限制
  const truncatedContext = truncateByTokens(context, maxTokens);

  return {
    context: truncatedContext,
    sources,
    tokenCount: estimateTokens(truncatedContext),
  };
}

// app/api/ai/conversations/route.ts
export async function POST(req: NextRequest) {
  const { message, conversationId } = await req.json();

  // 构建语义上下文
  const { context, sources } = await buildSemanticContext(message, {
    maxTokens: 2000,
  });

  // 调用 AI（包含上下文）
  const response = await ai.chat({
    messages: [
      {
        role: 'system',
        content: `你是一个项目管理助手。以下是相关的历史信息作为参考：\n\n${context}`,
      },
      {
        role: 'user',
        content: message,
      },
    ],
  });

  return NextResponse.json({
    data: {
      message: response.content,
      sources, // 返回上下文来源，前端可显示
    },
  });
}
```

---

#### S2.6 开发推荐解释与反馈面板UI

**优先级**: 🟡 高
**预计工时**: 6小时
**负责人**: 待分配
**依赖**: S2.1

**任务描述**:
- 创建推荐解释弹窗组件（详细说明推荐理由）
- 创建反馈历史面板（查看用户的反馈记录）
- 添加推荐质量评分（用户可打分）
- 优化反馈流程（一键反馈 → 可选详细评论）

**交付物**:
- 🎨 组件：`components/recommendations/RecommendationExplanationDialog.tsx`
- 🎨 组件：`components/recommendations/FeedbackHistoryPanel.tsx`
- 🔧 API：`app/api/recommendations/feedback-history/route.ts`
- 🧪 测试：验证交互流程

**验收标准**:
- [ ] 解释弹窗清晰易懂
- [ ] 反馈历史完整展示
- [ ] 打分功能正常
- [ ] 反馈流程流畅（<3秒完成）

---

### ✅ 阶段S3：智能增强与评估体系（Week 5-6）

**目标**: 主动智能 + 质量保障

#### S3.1 构建离线评估脚本（Top-K 复盘）

**优先级**: 🔴 最高
**预计工时**: 8小时
**负责人**: 待分配
**依赖**: S2 全部完成

**任务描述**:
- 创建评估脚本：`scripts/evaluate-recommendations.ts`
- 基于历史反馈数据计算 Top-K 准确率
- 计算评估指标：Precision@K、Recall@K、MRR、NDCG
- 生成评估报告（可视化图表）
- 建立质量基线（定期运行对比）

**交付物**:
- 🔧 脚本：`scripts/evaluate-recommendations.ts`
- 📊 报告模板：`docs/推荐质量评估报告_YYYYMMDD.md`
- 📈 可视化：评估指标趋势图
- 🧪 测试：验证评估逻辑正确性

**验收标准**:
- [ ] 评估脚本可独立运行
- [ ] 指标计算准确（手动验证）
- [ ] 报告包含所有关键指标
- [ ] 可视化清晰易读
- [ ] 基线建立（首次运行结果）

**评估指标说明**:
```typescript
// Precision@K: 推荐结果中相关的比例
// 示例：推荐5个，用户采纳2个 → P@5 = 2/5 = 40%
function precisionAtK(recommendations: Recommendation[], feedbacks: Feedback[], k: number): number {
  const topK = recommendations.slice(0, k);
  const relevant = topK.filter(r =>
    feedbacks.find(f => f.recommendation_id === r.id && f.feedback_type === 'adopted')
  );
  return relevant.length / k;
}

// Recall@K: 所有相关结果中被推荐的比例
// 示例：实际有3个相关项，推荐了5个其中包含2个相关 → R@5 = 2/3 = 67%
function recallAtK(recommendations: Recommendation[], feedbacks: Feedback[], allRelevant: number, k: number): number {
  const topK = recommendations.slice(0, k);
  const relevant = topK.filter(r =>
    feedbacks.find(f => f.recommendation_id === r.id && f.feedback_type === 'adopted')
  );
  return relevant.length / allRelevant;
}

// MRR (Mean Reciprocal Rank): 第一个相关结果的排名倒数平均值
// 示例：第一个采纳的推荐在第2位 → MRR = 1/2 = 0.5
function meanReciprocalRank(recommendations: Recommendation[], feedbacks: Feedback[]): number {
  const firstRelevantIndex = recommendations.findIndex(r =>
    feedbacks.find(f => f.recommendation_id === r.id && f.feedback_type === 'adopted')
  );
  return firstRelevantIndex === -1 ? 0 : 1 / (firstRelevantIndex + 1);
}

// NDCG (Normalized Discounted Cumulative Gain): 考虑排序的推荐质量
// 优先考虑排在前面的相关结果
```

**脚本执行示例**:
```bash
# 评估最近一周的推荐质量
npm run evaluate-recommendations -- --period 7d

# 评估特定类型的推荐
npm run evaluate-recommendations -- --entity-type projects

# 生成完整报告
npm run evaluate-recommendations -- --full-report --output docs/
```

---

#### S3.2 为风险预警模块接入相似案例推荐

**优先级**: 🟡 高
**预计工时**: 6小时
**负责人**: 待分配
**依赖**: S3.1

**任务描述**:
- 在风险预警 API（`app/api/ai/risk-alert/route.ts`）中集成向量检索
- 检索历史失败案例（status='failed' 的项目/任务）
- 提取失败原因和预防措施
- 在风险预警结果中显示相似案例
- 添加"我也遇到过"反馈按钮

**交付物**:
- 🔧 更新后的风险预警 API
- 🎨 UI 组件：显示相似失败案例
- 🧪 测试：验证案例推荐准确性

**验收标准**:
- [ ] 风险预警包含相似案例
- [ ] 失败原因清晰展示
- [ ] 预防措施可执行
- [ ] 用户反馈功能正常

**代码示例**:
```typescript
// app/api/ai/risk-alert/route.ts (增强部分)
export async function POST(req: NextRequest) {
  const { projectId } = await req.json();
  const project = await getProject(projectId);

  // 现有的风险分析逻辑...
  const risks = await analyzeRisks(project);

  // 新增：检索相似失败案例
  const similarFailures = await searchSimilarFailures(project.description);

  // 提取失败模式
  const failurePatterns = similarFailures.map(f => ({
    project: f.name,
    reason: f.failure_reason,
    earlySignals: f.early_warning_signs,
    prevention: f.how_to_avoid,
    similarity: f.similarity,
  }));

  return NextResponse.json({
    data: {
      risks,
      similarFailures: failurePatterns,
      recommendations: generatePreventionRecommendations(failurePatterns),
    },
  });
}

async function searchSimilarFailures(description: string) {
  const embedding = await vectorClient.generate(description);

  const { data } = await supabase.rpc('search_similar_projects', {
    query_embedding: embedding,
    match_threshold: 0.7,
    match_count: 5,
  }).eq('status', 'failed');

  return data;
}
```

---

#### S3.3 为预算超支模块接入相似案例推荐

**优先级**: 🟡 高
**预计工时**: 6小时
**负责人**: 待分配
**依赖**: S3.1

**任务描述**:
- 在预算监控 API 中集成向量检索
- 检索历史预算超支案例
- 提取超支原因和控制措施
- 在预算预警中显示相似案例
- 添加预算控制建议

**交付物**:
- 🔧 更新后的预算监控 API
- 🎨 UI 组件：显示预算超支案例
- 🧪 测试：验证案例推荐

**验收标准**:
- [ ] 预算预警包含相似案例
- [ ] 超支原因清晰
- [ ] 控制建议可执行
- [ ] 用户反馈功能正常

---

#### S3.4 建立成本与延迟监控系统（仪表盘/报警）

**优先级**: 🔴 最高
**预计工时**: 10小时
**负责人**: 待分配
**依赖**: S3.1

**任务描述**:
- 创建监控仪表盘：`app/(dashboard)/settings/ai-monitoring/page.tsx`
- 显示实时指标：
  - DashScope API 调用次数、成功率、平均延迟
  - Embedding 生成成本（按天/周/月）
  - 缓存命中率
  - 推荐 API 响应时间
- 设置报警规则：
  - 成本超过预算阈值
  - API 成功率 <95%
  - 响应时间 P95 >2s
- 发送报警通知（邮件/Webhook）

**交付物**:
- 🎨 监控仪表盘页面
- 🔧 监控数据 API：`app/api/admin/monitoring/route.ts`
- 🔔 报警服务：`lib/monitoring/alerts.ts`
- 📊 可视化图表：成本趋势、延迟分布

**验收标准**:
- [ ] 仪表盘实时更新（30秒刷新）
- [ ] 图表清晰易读（Recharts）
- [ ] 报警规则生效（手动触发测试）
- [ ] 通知及时送达（<1分钟）

**UI 设计参考**:
```tsx
// app/(dashboard)/settings/ai-monitoring/page.tsx
export default function AIMonitoringPage() {
  const { data: metrics } = useQuery(['ai-metrics'], fetchAIMetrics, {
    refetchInterval: 30000, // 30秒刷新
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">AI 系统监控</h1>

      {/* 关键指标卡片 */}
      <div className="grid grid-cols-4 gap-4">
        <MetricCard
          title="今日调用"
          value={metrics?.calls.today}
          change={metrics?.calls.change}
          icon={<Activity />}
        />
        <MetricCard
          title="成功率"
          value={`${metrics?.successRate}%`}
          status={metrics?.successRate >= 98 ? 'good' : 'warning'}
          icon={<CheckCircle />}
        />
        <MetricCard
          title="平均延迟"
          value={`${metrics?.avgLatency}ms`}
          status={metrics?.avgLatency < 1000 ? 'good' : 'warning'}
          icon={<Clock />}
        />
        <MetricCard
          title="今日成本"
          value={`¥${metrics?.cost.today}`}
          change={metrics?.cost.change}
          icon={<DollarSign />}
        />
      </div>

      {/* 成本趋势图 */}
      <Card>
        <CardHeader>
          <CardTitle>成本趋势（最近30天）</CardTitle>
        </CardHeader>
        <CardContent>
          <LineChart data={metrics?.costHistory} />
        </CardContent>
      </Card>

      {/* 延迟分布图 */}
      <Card>
        <CardHeader>
          <CardTitle>响应时间分布（P50/P90/P95/P99）</CardTitle>
        </CardHeader>
        <CardContent>
          <BarChart data={metrics?.latencyPercentiles} />
        </CardContent>
      </Card>

      {/* 报警规则设置 */}
      <Card>
        <CardHeader>
          <CardTitle>报警规则</CardTitle>
        </CardHeader>
        <CardContent>
          <AlertRulesEditor rules={metrics?.alertRules} />
        </CardContent>
      </Card>
    </div>
  );
}
```

---

#### S3.5 实现速率限制和熔断策略

**优先级**: 🔴 最高
**预计工时**: 8小时
**负责人**: 待分配
**依赖**: S3.4

**任务描述**:
- 实现 DashScope API 速率限制器（令牌桶算法）
- 实现熔断器（连续失败N次后自动降级）
- 实现降级策略（使用缓存结果或返回空推荐）
- 添加请求队列（避免瞬时流量压垮 API）
- 记录熔断事件到监控系统

**交付物**:
- 🔧 速率限制器：`lib/ai/rate-limiter.ts`
- 🔧 熔断器：`lib/ai/circuit-breaker.ts`
- 🔧 请求队列：`lib/ai/request-queue.ts`
- 🧪 测试：验证限流和熔断逻辑
- 📝 文档：在运维手册中添加章节

**验收标准**:
- [ ] 速率限制生效（超过限制返回429）
- [ ] 熔断器正常工作（手动触发测试）
- [ ] 降级策略正确执行（返回缓存或空结果）
- [ ] 请求队列削峰填谷（负载测试验证）
- [ ] 熔断事件正确记录（查询监控日志）

**实现示例**:
```typescript
// lib/ai/rate-limiter.ts
export class RateLimiter {
  private tokens: number;
  private maxTokens: number;
  private refillRate: number; // tokens per second
  private lastRefill: number;

  constructor(maxTokens: number, refillRate: number) {
    this.tokens = maxTokens;
    this.maxTokens = maxTokens;
    this.refillRate = refillRate;
    this.lastRefill = Date.now();
  }

  async acquire(): Promise<boolean> {
    this.refill();

    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }

    return false;
  }

  private refill() {
    const now = Date.now();
    const timePassed = (now - this.lastRefill) / 1000;
    const tokensToAdd = timePassed * this.refillRate;

    this.tokens = Math.min(this.maxTokens, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }
}

// lib/ai/circuit-breaker.ts
export class CircuitBreaker {
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  private failureCount = 0;
  private lastFailureTime = 0;
  private threshold = 5; // 连续失败5次触发熔断
  private timeout = 60000; // 60秒后尝试恢复

  async execute<T>(fn: () => Promise<T>, fallback?: () => T): Promise<T> {
    if (this.state === 'OPEN') {
      // 检查是否可以尝试恢复
      if (Date.now() - this.lastFailureTime > this.timeout) {
        this.state = 'HALF_OPEN';
      } else {
        console.warn('Circuit breaker is OPEN, using fallback');
        if (fallback) return fallback();
        throw new Error('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await fn();

      // 成功，重置状态
      if (this.state === 'HALF_OPEN') {
        this.state = 'CLOSED';
        this.failureCount = 0;
      }

      return result;
    } catch (error) {
      this.failureCount++;
      this.lastFailureTime = Date.now();

      if (this.failureCount >= this.threshold) {
        this.state = 'OPEN';
        console.error('Circuit breaker opened due to failures');

        // 记录熔断事件
        await logCircuitBreakerEvent({
          state: 'OPEN',
          failureCount: this.failureCount,
          timestamp: new Date(),
        });
      }

      if (fallback) return fallback();
      throw error;
    }
  }
}

// 使用示例
const rateLimiter = new RateLimiter(100, 10); // 100 tokens, refill 10/s
const circuitBreaker = new CircuitBreaker();

export async function generateEmbeddingWithProtection(text: string) {
  // 速率限制
  const allowed = await rateLimiter.acquire();
  if (!allowed) {
    throw new Error('Rate limit exceeded');
  }

  // 熔断保护
  return circuitBreaker.execute(
    () => vectorClient.generate(text),
    () => {
      // 降级：返回缓存或空向量
      console.warn('Using fallback for embedding generation');
      return getCachedEmbedding(text) || new Array(1024).fill(0);
    }
  );
}
```

---

## 🧪 跨阶段：测试与质量保障

### TEST.1 为向量检索添加 Vitest 单元测试

**优先级**: 🟡 高
**预计工时**: 6小时
**负责人**: 待分配
**依赖**: S1 完成

**任务描述**:
- 为 `lib/ai/vector-client.ts` 编写单元测试
- Mock DashScope API（使用 Vitest 的 `vi.mock`）
- 测试覆盖：生成、缓存、批量、成本估算
- 测试边界情况：空文本、超长文本、API 失败

**交付物**:
- 🧪 测试文件：`lib/ai/__tests__/vector-client.test.ts`
- 📊 覆盖率报告：≥80%

**验收标准**:
- [ ] 测试覆盖率 ≥80%
- [ ] 所有测试通过
- [ ] Mock 正确工作
- [ ] 边界情况覆盖

**测试示例**:
```typescript
// lib/ai/__tests__/vector-client.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { vectorClient } from '../vector-client';

// Mock DashScope API
vi.mock('@/lib/ai/dashscope-client', () => ({
  dashscopeClient: {
    generateEmbedding: vi.fn(),
  },
}));

describe('vectorClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('generate', () => {
    it('should generate embedding for valid text', async () => {
      const mockEmbedding = new Array(1024).fill(0.1);
      vi.mocked(dashscopeClient.generateEmbedding).mockResolvedValue(mockEmbedding);

      const result = await vectorClient.generate('test text');

      expect(result).toEqual(mockEmbedding);
      expect(dashscopeClient.generateEmbedding).toHaveBeenCalledWith('test text');
    });

    it('should throw error for empty text', async () => {
      await expect(vectorClient.generate('')).rejects.toThrow('Text cannot be empty');
    });

    it('should handle API failure gracefully', async () => {
      vi.mocked(dashscopeClient.generateEmbedding).mockRejectedValue(new Error('API Error'));

      await expect(vectorClient.generate('test')).rejects.toThrow('API Error');
    });
  });

  describe('generateBatch', () => {
    it('should generate embeddings for multiple texts', async () => {
      const mockEmbeddings = [
        new Array(1024).fill(0.1),
        new Array(1024).fill(0.2),
      ];
      vi.mocked(dashscopeClient.generateEmbedding)
        .mockResolvedValueOnce(mockEmbeddings[0])
        .mockResolvedValueOnce(mockEmbeddings[1]);

      const result = await vectorClient.generateBatch(['text1', 'text2']);

      expect(result).toEqual(mockEmbeddings);
      expect(dashscopeClient.generateEmbedding).toHaveBeenCalledTimes(2);
    });
  });

  describe('estimateCost', () => {
    it('should calculate cost correctly', () => {
      const cost = vectorClient.estimateCost(100, 500);

      // ¥0.0007 per 1K tokens, 500 chars ≈ 250 tokens
      // 100 texts * 250 tokens = 25K tokens
      // 25K tokens * ¥0.0007/1K = ¥0.0175
      expect(cost).toBeCloseTo(0.0175, 4);
    });
  });
});
```

---

### TEST.2 为推荐 API 添加集成测试（MSW mock）

**优先级**: 🟡 高
**预计工时**: 8小时
**负责人**: 待分配
**依赖**: S2 完成

**任务描述**:
- 为推荐 API 端点编写集成测试
- 使用 MSW (Mock Service Worker) mock Supabase 和 DashScope
- 测试覆盖：笔记/项目/任务推荐、反馈 API
- 测试场景：成功、无结果、API 失败、权限错误

**交付物**:
- 🧪 测试文件：`app/api/recommendations/__tests__/`
- 🔧 MSW 配置：`tests/mocks/handlers.ts`
- 📊 覆盖率报告：≥70%

**验收标准**:
- [ ] 测试覆盖率 ≥70%
- [ ] 所有测试通过
- [ ] MSW mock 正确工作
- [ ] 场景覆盖完整

---

### TEST.3 为推荐组件添加 E2E 测试（Playwright）

**优先级**: 🟢 中
**预计工时**: 8小时
**负责人**: 待分配
**依赖**: S2 完成

**任务描述**:
- 为推荐组件编写 E2E 测试（使用 Playwright）
- 测试场景：
  - 打开笔记详情 → 查看推荐 → 点击采纳
  - 创建任务 → 查看推荐 → 点击参考
  - AI 助手对话 → 查看上下文来源
- 验证 UI 交互和数据正确性

**交付物**:
- 🧪 测试文件：`tests/e2e/recommendations.spec.ts`
- 📸 测试截图/录屏

**验收标准**:
- [ ] 所有场景测试通过
- [ ] UI 交互流畅
- [ ] 数据显示正确
- [ ] 无控制台错误

---

### TEST.4 添加 SQL 回归测试脚本

**优先级**: 🟢 中
**预计工时**: 4小时
**负责人**: 待分配
**依赖**: S1 完成

**任务描述**:
- 编写 SQL 测试脚本，验证向量函数正确性
- 测试场景：
  - 向量检索结果准确性
  - 索引性能（查询时间 <100ms）
  - RLS 策略生效
  - 边界情况（空向量、维度不匹配）

**交付物**:
- 🔧 测试脚本：`tests/sql/vector-functions.test.sql`
- 📊 测试报告

**验收标准**:
- [ ] 所有 SQL 测试通过
- [ ] 查询性能符合预期
- [ ] RLS 策略正确
- [ ] 边界情况覆盖

---

## 📝 跨阶段：文档与运维

### DOC.1 更新 CLAUDE.md 中的向量数据库架构说明

**优先级**: 🟡 高
**预计工时**: 3小时
**负责人**: 待分配
**依赖**: S1 完成

**任务描述**:
- 更新 `CLAUDE.md` 中的向量数据库章节
- 添加架构图（系统组成、数据流）
- 记录 API 端点和使用示例
- 添加故障排查指南

**交付物**:
- 📄 更新后的 `CLAUDE.md`
- 📊 架构图（Mermaid 或图片）

**验收标准**:
- [ ] 架构说明清晰完整
- [ ] API 文档准确
- [ ] 示例代码可运行
- [ ] 团队评审通过

---

### DOC.2 编写向量数据库故障处理指南

**优先级**: 🟡 高
**预计工时**: 4小时
**负责人**: 待分配
**依赖**: S3 完成

**任务描述**:
- 编写故障处理文档：`docs/向量数据库故障处理指南.md`
- 涵盖常见问题：
  - DashScope API 失败
  - 向量检索不准确
  - 成本超标
  - 性能下降
- 每个问题提供：症状、原因、解决方案、预防措施

**交付物**:
- 📄 故障处理指南

**验收标准**:
- [ ] 覆盖所有常见问题
- [ ] 解决方案可执行
- [ ] 预防措施明确
- [ ] 团队评审通过

---

### DOC.3 编写 API 使用文档和最佳实践

**优先级**: 🟡 高
**预计工时**: 3小时
**负责人**: 待分配
**依赖**: S2 完成

**任务描述**:
- 编写 API 使用文档：`docs/向量数据库API文档.md`
- 记录所有推荐 API 端点
- 提供请求/响应示例
- 添加最佳实践建议

**交付物**:
- 📄 API 文档

**验收标准**:
- [ ] 所有端点有文档
- [ ] 示例代码可运行
- [ ] 最佳实践明确
- [ ] 开发者易理解

---

### OPS.1 配置定时任务环境（Supabase Scheduled Function）

**优先级**: 🔴 最高
**预计工时**: 6小时
**负责人**: 待分配
**依赖**: S1.3 完成

**任务描述**:
- 配置 Supabase Edge Function 运行 embedding 队列处理
- 设置定时触发（每5分钟执行一次）
- 配置环境变量（DashScope API Key）
- 添加错误通知（失败发送邮件）
- 记录运行日志

**交付物**:
- 🔧 Edge Function：`supabase/functions/process-embeddings/index.ts`
- 📝 部署文档：在运维手册中添加章节
- 🔔 报警配置

**验收标准**:
- [ ] Edge Function 正常运行
- [ ] 定时触发准确（每5分钟）
- [ ] 环境变量正确配置
- [ ] 错误通知及时送达
- [ ] 日志完整可查

**实现示例**:
```typescript
// supabase/functions/process-embeddings/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // 获取待处理任务
    const { data: jobs } = await supabase
      .from('embedding_jobs')
      .select('*')
      .eq('status', 'pending')
      .lt('retry_count', 3)
      .limit(10);

    if (!jobs || jobs.length === 0) {
      return new Response(JSON.stringify({ message: 'No pending jobs' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 处理任务（调用 process-embedding-jobs 逻辑）
    const results = await processJobs(jobs);

    return new Response(JSON.stringify({
      processed: results.success,
      failed: results.failed,
    }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    // 发送错误通知
    await sendErrorNotification(error);

    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
```

**定时任务配置**:
```sql
-- supabase/migrations/YYYYMMDD_schedule_embedding_processing.sql
-- 使用 pg_cron 配置定时任务（Supabase 提供）
SELECT cron.schedule(
  'process-embeddings',
  '*/5 * * * *', -- 每5分钟
  $$
  SELECT net.http_post(
    url := 'https://xxx.supabase.co/functions/v1/process-embeddings',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'))
  )
  $$
);
```

---

### OPS.2 设置 DashScope API 预算上限和报警

**优先级**: 🔴 最高
**预计工时**: 4小时
**负责人**: 待分配
**依赖**: S3.4 完成

**任务描述**:
- 设置 DashScope API 月度预算上限（例如 ¥500）
- 配置预警阈值（50%、80%、95%）
- 实现自动停止机制（超过100%停止调用）
- 发送报警通知（邮件/Webhook）
- 记录预算使用日志

**交付物**:
- 🔧 预算控制服务：`lib/monitoring/budget-control.ts`
- 🔔 报警配置
- 📝 文档：在运维手册中添加章节

**验收标准**:
- [ ] 预算阈值正确触发（手动测试）
- [ ] 报警及时送达（<1分钟）
- [ ] 自动停止生效（超过100%拒绝调用）
- [ ] 日志完整记录
- [ ] 可手动重置预算

**实现示例**:
```typescript
// lib/monitoring/budget-control.ts
export class BudgetControl {
  private monthlyBudget = 500; // ¥500
  private currentSpending = 0;
  private thresholds = [0.5, 0.8, 0.95]; // 50%, 80%, 95%

  async checkBudget(): Promise<{ allowed: boolean; reason?: string }> {
    // 从数据库获取本月累计消费
    this.currentSpending = await this.getCurrentMonthSpending();

    const usage = this.currentSpending / this.monthlyBudget;

    // 超过100%，拒绝调用
    if (usage >= 1.0) {
      await this.sendAlert('CRITICAL', '预算已用尽，已停止 API 调用');
      return {
        allowed: false,
        reason: 'Monthly budget exceeded',
      };
    }

    // 检查预警阈值
    for (const threshold of this.thresholds) {
      if (usage >= threshold && !this.hasAlerted(threshold)) {
        await this.sendAlert('WARNING', `预算使用达到 ${threshold * 100}%`);
        await this.markAlerted(threshold);
      }
    }

    return { allowed: true };
  }

  async recordCost(cost: number) {
    await supabase.from('api_cost_log').insert({
      cost,
      timestamp: new Date(),
      month: new Date().toISOString().slice(0, 7), // YYYY-MM
    });
  }

  private async sendAlert(level: string, message: string) {
    // 发送邮件/Webhook
    console.error(`[${level}] ${message}`);

    // TODO: 集成邮件服务或 Webhook
    await fetch('https://your-webhook-url.com', {
      method: 'POST',
      body: JSON.stringify({ level, message }),
    });
  }
}

// 使用示例
const budgetControl = new BudgetControl();

export async function generateEmbeddingWithBudgetControl(text: string) {
  // 检查预算
  const { allowed, reason } = await budgetControl.checkBudget();

  if (!allowed) {
    throw new Error(`Budget control: ${reason}`);
  }

  // 生成向量
  const embedding = await vectorClient.generate(text);

  // 记录成本
  const cost = vectorClient.estimateCost(1, text.length);
  await budgetControl.recordCost(cost);

  return embedding;
}
```

---

## 📈 进度跟踪

### 完成情况

- [ ] **阶段S0**: 基线核查与统一（0/4 完成）
- [ ] **阶段S1**: 自动生成与覆盖闭环（0/5 完成）
- [ ] **阶段S2**: 产品体验扩展（0/6 完成）
- [ ] **阶段S3**: 智能增强与评估体系（0/5 完成）
- [ ] **测试与质量**: 测试覆盖（0/4 完成）
- [ ] **文档与运维**: 文档完善（0/5 完成）

**总体进度**: 0/33 (0%)

---

## 🎯 关键里程碑

| 里程碑 | 日期 | 状态 | 验收标准 |
|--------|------|------|----------|
| **M1: S0 完成** | Week 1 结束 | ⏳ 待开始 | 审计报告、统一 SDK、运维手册 |
| **M2: S1 完成** | Week 3 结束 | ⏳ 待开始 | 覆盖率 ≥80%、队列系统上线 |
| **M3: S2 完成** | Week 5 结束 | ⏳ 待开始 | 推荐组件库、多触点集成 |
| **M4: S3 完成** | Week 6 结束 | ⏳ 待开始 | 评估体系、监控系统 |
| **M5: Go/No-Go 评审** | Week 6 结束 | ⏳ 待开始 | 所有指标达标、团队评审通过 |

---

## ⚠️ 风险管理

### 高风险项

1. **DashScope 限流/成本激增** 🔴
   - 缓解：速率限制 + 缓存 + OpenAI 备用 + 预算控制
   - 负责人：待分配
   - 监控：实时成本仪表盘

2. **数据一致性问题** 🔴
   - 缓解：内容哈希 + 幂等更新 + 事务日志
   - 负责人：待分配
   - 监控：数据质量检查脚本

3. **前端整合阻塞** 🟡
   - 缓解：组件 API 标准化 + 灰度开关
   - 负责人：待分配
   - 监控：进度周报

4. **测试欠缺导致回归** 🟡
   - 缓解：Vitest + MSW + Playwright 覆盖
   - 负责人：待分配
   - 监控：测试覆盖率报告

5. **人员支持不足** 🟡
   - 缓解：按优先级拆分任务 + 外部支援
   - 负责人：项目经理
   - 监控：资源分配周报

---

## 📊 成功标准

### 定量指标

| 指标 | 当前 | 目标 | 测量方法 |
|------|------|------|----------|
| **Embedding 覆盖率** | 项目35%、任务13%、笔记73% | ≥80% | SQL 查询统计 |
| **推荐采纳率** | - | ≥60% | 反馈数据统计 |
| **推荐响应时间** | - | <1s P95 | API 日志分析 |
| **DashScope 成功率** | - | ≥98% | 监控系统统计 |
| **月度成本偏差** | - | ≤15% | 预算跟踪系统 |
| **离线命中率** | - | ≥75% Top-5 | 评估脚本输出 |
| **测试覆盖率** | 0% | ≥70% | Vitest 覆盖率报告 |

### 定性指标

- ✅ 我能说出："这个推荐帮我节省了 X 时间"
- ✅ 我开始主动触发推荐（而非被动接受）
- ✅ 我向团队成员展示时，他们说"这个有用"
- ✅ 用了1周后，觉得"离不开了"
- ✅ 团队成员无需培训即可使用

---

## 🚀 下一步行动

**本周（Week 0）行动清单**:

1. ✅ 完成向量数据库升级 TODO 清单（本文档）
2. ⏳ 组建向量智能小组，分配任务负责人
3. ⏳ 启动 S0.1：梳理当前向量数据状态
4. ⏳ 评估定时任务部署方案（Supabase vs 自建）
5. ⏳ 与前端确认推荐组件的状态与视觉方案
6. ⏳ 梳理 DashScope API 限流策略与预算

**待确认的决策点**:

- [ ] 是否采用消息队列（Supabase queue）还是保留 cron 脚本模式？
- [ ] 推荐解释的呈现样式（贴近原 UI 还是引入单独弹窗）？
- [ ] 主动提醒（阶段3）是与风险预警模块融合，还是先独立试点？
- [ ] 预算与限流边界：每月 embedding 成本上限、失败自动降级策略？

---

**下一次复审**: 建议安排在阶段 S1 完成后的周会议（预计 Week 3）

**文档维护**: 请在每个里程碑完成后更新本文档的进度和状态
