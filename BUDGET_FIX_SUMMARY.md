# 预算数据保存和显示问题修复总结

## 问题描述
用户在项目编辑页面填写预算金额后保存，数据没有被保存到数据库，卡片也不显示预算信息。

## 根本原因
预算数据存储在独立的 `project_budgets` 表中（一对一关系），但项目 API 没有正确处理这个表的读写操作。

## 修复内容

### 1. `/api/projects/[id]/route.ts` - 单个项目 API
#### GET 接口
- 关联查询 `project_budgets` 表
- 将 `total_budget` 和 `actual_cost` 合并到项目对象中

#### PUT 接口
- 分离 `budget` 和 `actual_cost` 字段
- 项目基本信息更新到 `projects` 表
- 预算数据 upsert 到 `project_budgets` 表（不存在则创建，存在则更新）

### 2. `/api/projects/route.ts` - 项目列表 API
#### GET 接口
- 使用 LEFT JOIN 关联查询 `project_budgets` 表
- 将嵌套的预算数据展平为 `total_budget` 和 `actual_cost` 字段

#### POST 接口
- 分离预算字段
- 创建项目后，同时创建 `project_budgets` 记录

### 3. 数据转换层
`components/projects/project-card-neo/transformers.ts` 中的 `pickBudget` 函数会从以下位置提取预算：
1. `project.total_budget` / `project.actual_cost` (我们刚添加的)
2. `project.budget_detail.total_budget` / `project.budget_detail.actual_cost`
3. `project.budget` (前端表单字段)

## 测试步骤

### 1. 测试创建新项目并添加预算
1. 进入项目页面 `/projects`
2. 点击"新建项目"
3. 填写项目名称和其他信息
4. 在"项目预算"字段填写：`100000`
5. 保存项目
6. 刷新页面，检查项目卡片是否显示预算信息
7. 再次编辑项目，检查预算字段是否保留

### 2. 测试编辑现有项目的预算
1. 选择一个现有项目
2. 点击编辑按钮
3. 在"项目预算"字段填写：`50000`
4. 在"项目实际成本"字段填写：`15000`
5. 保存项目
6. 刷新页面
7. 检查卡片显示："预算消耗 15.0k / 50.0k"
8. 再次编辑，确认预算数据仍然存在

### 3. 数据库验证
在 Supabase 控制台执行：
```sql
-- 查看所有项目的预算数据
SELECT
  p.id,
  p.name,
  pb.total_budget,
  pb.actual_cost
FROM projects p
LEFT JOIN project_budgets pb ON pb.project_id = p.id
WHERE p.created_by = 'your-user-id'
ORDER BY p.created_at DESC;
```

## 预期结果
- ✅ 创建项目时填写的预算会被保存
- ✅ 编辑项目时修改预算会被保存
- ✅ 刷新页面后预算数据仍然显示
- ✅ 项目卡片正确显示"💰 预算消耗 used / total"
- ✅ 数据存储在 `project_budgets` 表中，通过 `project_id` 外键关联

## 技术细节

### 数据库表结构
```sql
CREATE TABLE project_budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL,
    total_budget DECIMAL(15,2) DEFAULT 0,
    actual_cost DECIMAL(15,2) DEFAULT 0,
    currency VARCHAR(10) DEFAULT 'CNY',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT project_budgets_project_id_fkey
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    CONSTRAINT project_budgets_project_id_unique UNIQUE (project_id)
);
```

### RLS 策略
```sql
-- 所有用户均可查看、创建、更新、删除
CREATE POLICY "允许所有用户查看project_budgets" ON project_budgets FOR SELECT USING (true);
CREATE POLICY "允许所有用户创建project_budgets" ON project_budgets FOR INSERT WITH CHECK (true);
CREATE POLICY "允许所有用户更新project_budgets" ON project_budgets FOR UPDATE USING (true);
CREATE POLICY "允许所有用户删除project_budgets" ON project_budgets FOR DELETE USING (true);
```

## 故障排查

### 如果仍然不工作：

1. **检查浏览器控制台**
   - 打开开发者工具（F12）
   - 查看 Network 标签
   - 筛选 XHR/Fetch 请求
   - 检查 PUT `/api/projects/[id]` 请求和响应

2. **检查数据库**
   - 登录 Supabase 控制台
   - Table Editor -> project_budgets
   - 查看是否有对应的记录

3. **检查服务器日志**
   - 查看终端输出
   - 查找 error 或 warning 信息

4. **清除缓存**
   ```bash
   # 清除项目列表缓存（代码中已实现 CacheInvalidation.invalidateProject）
   ```

5. **检查 RLS 策略**
   ```sql
   -- 验证 RLS 是否启用
   SELECT tablename, rowsecurity FROM pg_tables WHERE tablename = 'project_budgets';

   -- 查看 RLS 策略
   SELECT * FROM pg_policies WHERE tablename = 'project_budgets';
   ```

## 相关文件
- `/app/api/projects/route.ts` - 项目列表 API（GET, POST）
- `/app/api/projects/[id]/route.ts` - 单个项目 API（GET, PUT, DELETE）
- `/components/projects/project-card-neo/index.tsx` - 项目卡片 UI
- `/components/projects/project-card-neo/transformers.ts` - 数据转换逻辑
- `/app/(dashboard)/projects/page.tsx` - 项目页面和编辑表单
- `/supabase/migrations/20250922120000_create_project_budgets_table.sql` - 预算表创建脚本
