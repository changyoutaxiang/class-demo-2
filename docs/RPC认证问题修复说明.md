# RPC 认证问题修复说明

## 📋 问题描述

**问题**: Job Processor 无法调用 `get_next_embedding_job` RPC 函数
**错误信息**: "获取任务失败: 用户未认证"
**影响范围**: 无法处理 199 个队列中的 embedding jobs

## 🔍 根本原因分析

### 1. 原始 RPC 函数设计

```sql
-- 旧版本 (有问题)
CREATE OR REPLACE FUNCTION public.get_next_embedding_job(
  p_user_id UUID DEFAULT NULL
)
...
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  -- ❌ 问题: 强制要求用户认证
  v_user_id := COALESCE(p_user_id, auth.uid());

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '用户未认证';  -- ❌ 这里会抛出异常
  END IF;

  -- 只查询该用户的任务
  WHERE status = 'pending' AND created_by = v_user_id
END;
$$;
```

### 2. Service Role Key 的特性

- **Service Role Key**: 用于服务端操作,绕过 RLS
- **auth.uid()**: Service Role 没有 `uid`,返回 `NULL`
- **结果**: `v_user_id` 为 NULL → 抛出异常 → 无法获取任务

### 3. 使用场景冲突

| 调用者 | auth.uid() | 期望行为 |
|--------|-----------|----------|
| 普通用户 (浏览器) | 有效 UUID | 只能处理自己的任务 |
| Service Role (脚本) | `NULL` | 需要处理所有用户的任务 |

**矛盾**: 原函数设计只支持普通用户,不支持 Service Role

## ✅ 解决方案

### 核心思路: Service Role 检测

```sql
-- 新版本 (已修复)
CREATE OR REPLACE FUNCTION public.get_next_embedding_job(
  p_user_id UUID DEFAULT NULL
)
...
AS $$
DECLARE
  v_user_id UUID;
  v_is_service_role BOOLEAN;
BEGIN
  -- ✅ 检测是否为 Service Role
  v_is_service_role := (auth.jwt() ->> 'role' = 'service_role');

  IF v_is_service_role THEN
    -- ✅ Service Role: 可以处理任何用户的任务
    v_user_id := p_user_id;  -- NULL = 处理所有用户
  ELSE
    -- ✅ 普通用户: 只能处理自己的任务
    v_user_id := COALESCE(p_user_id, auth.uid());

    IF v_user_id IS NULL THEN
      RAISE EXCEPTION '用户未认证';
    END IF;
  END IF;

  -- ✅ 动态过滤条件
  WHERE
    status = 'pending'
    -- Service Role 可以看到所有用户, 普通用户只能看到自己的
    AND (v_is_service_role OR created_by = v_user_id)
END;
$$;
```

### 修复范围

修复了 4 个 RPC 函数:
1. ✅ `get_next_embedding_job` - 获取下一个任务
2. ✅ `complete_embedding_job` - 标记任务完成
3. ✅ `fail_embedding_job` - 标记任务失败
4. ✅ `get_embedding_queue_stats` - 获取队列统计

## 🚀 部署步骤

### 方法 1: Supabase Dashboard (推荐)

1. **打开 SQL Editor**:
   ```
   https://supabase.com/dashboard/project/zdgszsstnijidrcmnoqj/sql/new
   ```

2. **粘贴 SQL**:
   SQL 已复制到剪贴板,直接粘贴 (Cmd+V)

   或手动复制:
   ```bash
   pbcopy < supabase/migrations/20251019_fix_service_role_access.sql
   ```

3. **执行迁移**:
   点击 "Run" 按钮

4. **验证部署**:
   查看终端输出,应该看到:
   ```
   ✅ Service Role 访问权限修复完成
   ```

### 方法 2: Supabase CLI (备选)

```bash
# 1. 初始化 Supabase 项目链接 (如果还没有)
supabase link --project-ref zdgszsstnijidrcmnoqj

# 2. 推送单个迁移 (需要先标记之前的迁移为已完成)
supabase db push --include-seed
```

**注意**: CLI 方法可能会尝试推送所有迁移,如果遇到冲突请使用方法 1

## 🧪 验证修复

部署完成后,运行以下测试:

```bash
# 测试 1: 获取单个任务 (应该成功)
npm run process-embeddings -- --limit 1

# 预期输出:
# 🔄 处理任务: notebook/xxx
#    优先级: 2, 内容: ...
#    ✅ 向量生成成功 (1536 维)
#    ✅ 向量存储成功
#    ✅ 任务完成 (耗时: xxxms)
```

```bash
# 测试 2: 查看队列统计
npm run test:embedding-jobs

# 预期输出:
# ✅ 队列状态流转: 通过
#    pending → processing → completed
```

```bash
# 测试 3: 批量处理 (处理所有 199 个任务)
npm run process-embeddings

# 预期输出:
# 📊 任务统计:
#    总处理数: 199
#    成功: 199 ✅
#    失败: 0 ❌
```

## 🔐 安全性验证

### Service Role 权限边界

修复后的 RPC 函数:
- ✅ **Service Role**: 可以处理所有用户的任务 (用于批处理脚本)
- ✅ **普通用户**: 仍然只能访问自己的数据 (RLS 策略未改变)
- ✅ **数据隔离**: RLS 策略在表级别仍然生效
- ✅ **最小权限**: Service Role 仅通过 RPC 函数访问,不直接操作表

### 权限验证矩阵

| 操作 | Service Role | 普通用户 (自己) | 普通用户 (他人) |
|------|-------------|----------------|----------------|
| 获取任务 | ✅ 所有用户 | ✅ 允许 | ❌ 拒绝 |
| 更新任务 | ✅ 所有用户 | ✅ 允许 | ❌ 拒绝 |
| 查看统计 | ✅ 全局统计 | ✅ 自己统计 | ❌ 拒绝 |

## 📊 预期结果

修复完成后:
1. ✅ Job Processor 能够成功调用 RPC 函数
2. ✅ 处理 199 个队列任务 (15 notebooks + 184 tasks)
3. ✅ 生成 199 个向量嵌入 (1536 维)
4. ✅ 向量覆盖率从 0% 提升到 80.9%

## 🔄 回滚方案

如果修复导致问题,可以回滚到原版本:

```sql
-- 回滚到原始版本 (不支持 Service Role)
-- 执行 supabase/migrations/20251018_embedding_jobs_table.sql 中的原始函数定义
```

**影响**: 回滚后 Job Processor 将无法工作,只能通过普通用户 API 调用生成向量

## 📝 相关文件

- **迁移文件**: `supabase/migrations/20251019_fix_service_role_access.sql`
- **原始问题**: `supabase/migrations/20251018_embedding_jobs_table.sql` (line 154-203)
- **Job Processor**: `scripts/process-embedding-jobs.ts`
- **部署确认**: `docs/部署完成确认.md`

## ✅ 检查清单

部署前:
- [ ] 备份当前数据库状态
- [ ] 确认 Service Role Key 配置正确
- [ ] 验证 SQL 文件语法正确

部署后:
- [ ] 运行 `npm run process-embeddings -- --limit 1` 验证单任务处理
- [ ] 检查日志,确认没有错误信息
- [ ] 运行完整测试 `npm run test:embedding-jobs`
- [ ] 批量处理所有任务 `npm run process-embeddings`
- [ ] 验证覆盖率 `npm run test:p1-fixes`

---

**创建时间**: 2025-10-19
**问题级别**: P1 (阻塞性问题)
**修复状态**: ✅ 迁移文件已创建,等待部署
**下一步**: 在 Supabase Dashboard 执行迁移 SQL
