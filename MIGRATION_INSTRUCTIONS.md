# 🚀 数据库迁移执行指南

## ⚠️  重要提示

请在 **Supabase SQL 编辑器** 中按顺序执行以下两个 SQL 脚本，以修复严重的安全和功能问题。

---

## 📋 执行步骤

### 第一步：填充历史数据的 created_by 字段

**文件位置：** `supabase/migrations/20251025_backfill_created_by.sql`

**目的：** 确保所有项目都有正确的 `created_by` 值，避免后续 RLS 策略验证失败。

**操作步骤：**
1. 打开 Supabase Dashboard
2. 进入 **SQL Editor**
3. 点击 **New query**
4. 复制粘贴以下 SQL 内容：

```sql
-- =====================================================
-- 填充历史项目的 created_by 字段
-- =====================================================
-- 创建日期: 2025-10-25
-- 目的: 确保所有项目都有正确的 created_by 值
-- 问题: 部分历史项目的 created_by 字段为 NULL
-- 解决: 使用 user_id 字段填充 created_by
-- =====================================================

-- 显示修复前的状态
DO $$
DECLARE
    null_count INTEGER;
    total_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO null_count
    FROM projects
    WHERE created_by IS NULL;

    SELECT COUNT(*) INTO total_count
    FROM projects;

    RAISE NOTICE '📊 修复前统计:';
    RAISE NOTICE '  - 项目总数: %', total_count;
    RAISE NOTICE '  - created_by 为 NULL 的项目数: %', null_count;
END $$;

-- =====================================================
-- 执行数据填充
-- =====================================================

-- 对于 created_by 为 NULL 的项目，使用 user_id 填充
UPDATE projects
SET created_by = user_id
WHERE created_by IS NULL
  AND user_id IS NOT NULL;

-- =====================================================
-- 验证修复结果
-- =====================================================
DO $$
DECLARE
    null_count INTEGER;
    total_count INTEGER;
    fixed_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO null_count
    FROM projects
    WHERE created_by IS NULL;

    SELECT COUNT(*) INTO total_count
    FROM projects;

    fixed_count := total_count - null_count;

    RAISE NOTICE '';
    RAISE NOTICE '📊 修复后统计:';
    RAISE NOTICE '  - 项目总数: %', total_count;
    RAISE NOTICE '  - 已修复的项目数: %', fixed_count;
    RAISE NOTICE '  - created_by 仍为 NULL 的项目数: %', null_count;

    IF null_count = 0 THEN
        RAISE NOTICE '✅ 所有项目的 created_by 字段都已填充！';
    ELSIF null_count > 0 THEN
        RAISE WARNING '⚠️  仍有 % 个项目的 created_by 字段为 NULL', null_count;
        RAISE WARNING '提示: 这些项目可能是 user_id 也为 NULL 的孤儿数据，需要手动处理';

        -- 显示有问题的项目
        RAISE NOTICE '有问题的项目列表:';
        FOR r IN
            SELECT id, name, user_id, created_at
            FROM projects
            WHERE created_by IS NULL
            LIMIT 10
        LOOP
            RAISE NOTICE '  - ID: %, 名称: %, user_id: %, 创建时间: %',
                r.id, r.name, COALESCE(r.user_id::text, 'NULL'), r.created_at;
        END LOOP;
    END IF;
END $$;
```

5. 点击 **Run** 执行
6. 查看执行结果，确认显示 **"✅ 所有项目的 created_by 字段都已填充！"**

---

### 第二步：修复 project_budgets 表的 RLS 策略

**文件位置：** `supabase/migrations/20251025_fix_project_budgets_rls.sql`

**目的：** 修复严重的安全漏洞，只允许项目所有者访问其预算数据。

**操作步骤：**
1. 在 SQL Editor 中新建查询
2. 复制粘贴以下 SQL 内容：

```sql
-- =====================================================
-- 修复 project_budgets 表的 RLS 策略
-- =====================================================
-- 创建日期: 2025-10-25
-- 目的: 修复过于宽松的 RLS 策略，加强数据安全性
-- 问题: 旧策略允许任何用户访问所有项目的预算记录
-- 解决: 创建基于项目所有权的细粒度 RLS 策略
-- =====================================================

-- 删除过于宽松的旧策略
DROP POLICY IF EXISTS "project_budgets_policy" ON project_budgets;

-- =====================================================
-- 创建安全的 RLS 策略（通过 projects 表关联验证权限）
-- =====================================================

-- SELECT 策略：用户可以查看自己项目的预算
CREATE POLICY "project_budgets_select_policy" ON project_budgets
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- INSERT 策略：用户只能为自己的项目创建预算
CREATE POLICY "project_budgets_insert_policy" ON project_budgets
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- UPDATE 策略：用户只能更新自己项目的预算
CREATE POLICY "project_budgets_update_policy" ON project_budgets
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- DELETE 策略：用户只能删除自己项目的预算
CREATE POLICY "project_budgets_delete_policy" ON project_budgets
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- =====================================================
-- 验证策略创建
-- =====================================================
DO $$
DECLARE
    policy_count INTEGER;
BEGIN
    SELECT COUNT(*)
    INTO policy_count
    FROM pg_policies
    WHERE tablename = 'project_budgets'
    AND schemaname = 'public';

    RAISE NOTICE '✅ project_budgets 表共创建 % 个 RLS 策略', policy_count;

    IF policy_count = 4 THEN
        RAISE NOTICE '✅ RLS 策略配置正确！';
    ELSE
        RAISE WARNING '⚠️  预期 4 个策略，实际 % 个，请检查配置', policy_count;
    END IF;
END $$;

-- =====================================================
-- 刷新 PostgREST schema 缓存
-- =====================================================
NOTIFY pgrst, 'reload schema';
```

3. 点击 **Run** 执行
4. 查看执行结果，确认显示 **"✅ RLS 策略配置正确！"**

---

## ✅ 验证步骤

执行完毕后，请验证以下内容：

### 1. 检查 created_by 字段

在 SQL Editor 中运行：

```sql
SELECT
    COUNT(*) as total_projects,
    COUNT(created_by) as projects_with_created_by,
    COUNT(*) - COUNT(created_by) as null_created_by
FROM projects;
```

**预期结果：** `null_created_by` 应该为 0

---

### 2. 检查 RLS 策略

在 SQL Editor 中运行：

```sql
SELECT
    schemaname,
    tablename,
    policyname,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE tablename = 'project_budgets'
ORDER BY policyname;
```

**预期结果：** 应该看到 4 个策略：
- `project_budgets_select_policy`
- `project_budgets_insert_policy`
- `project_budgets_update_policy`
- `project_budgets_delete_policy`

---

### 3. 测试功能

1. 在项目管理页面，使用模板创建一个新项目
2. 填写预算信息
3. 提交创建
4. **预期结果：**
   - 项目创建成功
   - 预算信息正常保存（不再出现 PGRST204 错误）
   - 如果预算保存失败，会显示明确的警告提示

---

## 📊 本次修复的问题

### 🔴 严重问题

1. **project_budgets.created_by 字段不存在**
   - ❌ 之前：每次预算创建都会静默失败
   - ✅ 现在：预算可以正常创建

2. **缺乏用户反馈**
   - ❌ 之前：预算失败时用户不知道
   - ✅ 现在：显示明确的警告提示

3. **RLS 安全风险**
   - ❌ 之前：任何用户都能访问所有预算数据
   - ✅ 现在：只有项目所有者可以访问

---

## 🆘 遇到问题？

如果执行过程中遇到任何错误，请：

1. 复制完整的错误信息
2. 截图 SQL Editor 的输出
3. 告诉我具体在哪一步失败

我会立即帮你解决！

---

## 📝 相关文件

- 代码修改：[components/project/project-template-selector-new.tsx](components/project/project-template-selector-new.tsx)
- 完整审查报告：[REVIEW_FIX_EXAMPLE.md](REVIEW_FIX_EXAMPLE.md)
- 迁移脚本 1：[supabase/migrations/20251025_backfill_created_by.sql](supabase/migrations/20251025_backfill_created_by.sql)
- 迁移脚本 2：[supabase/migrations/20251025_fix_project_budgets_rls.sql](supabase/migrations/20251025_fix_project_budgets_rls.sql)
