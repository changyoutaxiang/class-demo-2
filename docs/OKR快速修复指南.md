# OKR 快速修复指南 🚀

## 问题现象

点击项目卡片的关键结果（R）后：
- ✅ 立即显示奖杯图标和高亮效果
- ❌ 但刷新页面后，状态消失了

## 根本原因

数据库缺少 `okr_key_results` 和 `okr_objective` 字段，导致无法保存状态。

## 快速修复步骤

### 1. 登录 Supabase 控制台

访问：https://app.supabase.com

### 2. 打开 SQL Editor

- 选择你的项目
- 左侧菜单 → SQL Editor
- 点击 "New Query"

### 3. 复制并执行以下 SQL

```sql
-- ==================================================
-- 添加 OKR 字段到 projects 表
-- ==================================================

-- 添加 okr_objective 字段
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'okr_objective'
    ) THEN
        ALTER TABLE projects ADD COLUMN okr_objective TEXT;
        RAISE NOTICE '✅ Added okr_objective column';
    END IF;
END $$;

-- 添加 okr_key_results 字段（JSONB 类型）
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'okr_key_results'
    ) THEN
        -- 添加 JSONB 字段，默认为空数组
        ALTER TABLE projects ADD COLUMN okr_key_results JSONB DEFAULT '[]'::jsonb;

        -- 为现有数据设置默认空数组
        UPDATE projects SET okr_key_results = '[]'::jsonb WHERE okr_key_results IS NULL;

        -- 添加索引以提升性能
        CREATE INDEX idx_projects_okr_key_results ON projects USING GIN (okr_key_results);

        -- 添加验证约束
        ALTER TABLE projects
        ADD CONSTRAINT check_okr_key_results_is_array
        CHECK (jsonb_typeof(okr_key_results) = 'array');

        RAISE NOTICE '✅ Added okr_key_results column with index';
    END IF;
END $$;

-- 刷新 PostgREST schema 缓存
NOTIFY pgrst, 'reload schema';
```

### 4. 验证字段已添加

执行以下查询：

```sql
SELECT
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'projects'
AND column_name IN ('okr_objective', 'okr_key_results')
ORDER BY column_name;
```

预期输出：

| column_name | data_type | is_nullable | column_default |
|-------------|-----------|-------------|----------------|
| okr_key_results | jsonb | YES | '[]'::jsonb |
| okr_objective | text | YES | NULL |

### 5. 测试功能

1. 刷新你的应用页面
2. 进入工作台或项目管理页面
3. 点击任意项目卡片的关键结果（R）
4. 观察奖杯图标和高亮效果
5. **刷新页面**，验证状态是否保持

## 预期效果

### 点击前（未达成）
```
⭕ 完成核心功能开发  (文字: 灰色)
```

### 点击后（已达成）
```
🏆 完成核心功能开发  (文字: 琥珀色加粗, 背景: 琥珀色渐变发光)
```

### 刷新后
```
🏆 完成核心功能开发  (状态保持, 不会消失)
```

## 如果还有问题

### 检查浏览器控制台

打开浏览器开发者工具（F12），查看是否有错误：
- API 调用是否成功（200 状态码）
- 是否有 403 权限错误（RLS 策略问题）
- 是否有 404 错误（路由问题）

### 检查 Supabase 日志

Supabase 控制台 → Settings → Logs:
- 查看最近的数据库查询
- 查看是否有 RLS 策略拒绝
- 查看是否有字段不存在的错误

### 运行诊断脚本

在本地开发环境运行：

```bash
cd /path/to/project-manager
npx tsx scripts/diagnose-okr-data.ts
```

这会检查所有项目的 OKR 数据结构。

## 详细文档

完整的技术文档请参考：
- 📄 `docs/OKR功能修复说明.md`

## 需要帮助？

如果以上步骤无法解决问题，请提供：
1. 浏览器控制台截图
2. Supabase 日志截图
3. SQL 执行结果截图

---

**修复耗时**: 约 2-3 分钟
**技术难度**: ⭐⭐☆☆☆ (简单)
**影响范围**: 所有项目的 OKR 功能
