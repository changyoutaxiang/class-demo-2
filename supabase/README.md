# Supabase 数据库配置说明

## 数据库架构初始化

本项目的数据库架构定义在 `schema.sql` 文件中，包含了根据PRD 5.1.2节定义的11个核心表。

### 执行步骤

1. **通过Supabase Dashboard执行（推荐）**
   - 登录 Supabase Dashboard: https://app.supabase.com
   - 选择您的项目
   - 进入 SQL Editor
   - 复制 `schema.sql` 的全部内容
   - 粘贴到SQL编辑器中
   - 点击 "Run" 执行

2. **通过Supabase CLI执行**
   ```bash
   # 安装Supabase CLI
   npm install -g supabase

   # 登录Supabase
   supabase login

   # 链接到项目
   supabase link --project-ref zdgszsstnijidrcmnoqj

   # 执行SQL
   supabase db push --file supabase/schema.sql
   ```

3. **通过应用代码执行（不推荐用于生产环境）**
   - 在应用初始化时使用Service Role Key执行SQL
   - 仅适用于开发环境

### 数据库表结构

按照PRD定义，创建了以下11个核心表：

1. **project_groups** - 项目组（5个固定）
2. **projects** - 项目表
3. **tasks** - 任务表（6种状态）
4. **subtasks** - 子任务表
5. **subtask_dependencies** - 子任务依赖关系
6. **tags** - 标签表
7. **project_tags** - 项目标签关联
8. **task_tags** - 任务标签关联
9. **time_entries** - 时间记录
10. **attachments** - 附件表
11. *索引和触发器* - 自动创建

### 初始数据

执行 `schema.sql` 后会自动插入5个固定项目组：
- AI训战营
- 团队建设
- FSD原子场景
- FSD基建
- 日常项目

### 验证

执行后可以通过以下SQL验证表是否创建成功：

```sql
-- 查看所有表
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public';

-- 查看项目组数据
SELECT * FROM project_groups ORDER BY display_order;
```

### 注意事项

- 确保使用正确的项目URL和密钥
- 所有表都启用了 Row Level Security (RLS)
- 更新时间戳会自动更新
- 表之间的外键约束已设置级联删除