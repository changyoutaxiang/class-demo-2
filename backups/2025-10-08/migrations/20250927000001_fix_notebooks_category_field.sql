-- ========================================
-- 修复notebooks表的category字段类型问题
-- 创建日期: 2025-09-27
-- 目的：将category字段从VARCHAR(30)升级为UUID类型
-- ========================================

-- 第一步：删除依赖的视图
DROP VIEW IF EXISTS notebooks_with_creator CASCADE;

-- 第二步：删除约束
ALTER TABLE notebooks DROP CONSTRAINT IF EXISTS notebooks_category_check;
ALTER TABLE notebooks DROP CONSTRAINT IF EXISTS fk_notebooks_category_project_group;

-- 第三步：先扩大字段长度以容纳UUID字符串（过渡步骤）
ALTER TABLE notebooks ALTER COLUMN category TYPE VARCHAR(100);

-- 第四步：将旧的字符串值转换为对应的UUID字符串
UPDATE notebooks
SET category = CASE
    WHEN category = 'ai-training' THEN (SELECT id::text FROM project_groups WHERE name = 'AI训战营' LIMIT 1)
    WHEN category = 'team-building' THEN (SELECT id::text FROM project_groups WHERE name = '茶叶蛋团队建设' LIMIT 1)
    WHEN category = 'fsd-scenarios' THEN (SELECT id::text FROM project_groups WHERE name = 'FSD侧面战场' LIMIT 1)
    WHEN category = 'fsd-infrastructure' THEN (SELECT id::text FROM project_groups WHERE name = 'FSD正面战场' LIMIT 1)
    WHEN category = 'daily-projects' THEN (SELECT id::text FROM project_groups WHERE name = '日常项目' LIMIT 1)
    ELSE category
END
WHERE category IS NOT NULL;

-- 第五步：修改category字段类型为UUID
ALTER TABLE notebooks
ALTER COLUMN category TYPE UUID
USING category::UUID;

-- 第六步：添加外键约束
ALTER TABLE notebooks
ADD CONSTRAINT fk_notebooks_category_project_group
FOREIGN KEY (category) REFERENCES project_groups(id);

-- 第七步：重建视图（增强版，包含category_name）
CREATE OR REPLACE VIEW notebooks_with_creator AS
SELECT
  n.*,
  u.email as creator_email,
  COALESCE(u.raw_user_meta_data->>'name', SPLIT_PART(u.email, '@', 1)) as creator_name,
  p.name as project_name,
  t.name as task_name,
  pg.name as category_name
FROM notebooks n
LEFT JOIN auth.users u ON n.created_by = u.id
LEFT JOIN projects p ON n.project_id = p.id
LEFT JOIN tasks t ON n.task_id = t.id
LEFT JOIN project_groups pg ON n.category = pg.id;

-- 第八步：授予权限
GRANT SELECT ON notebooks_with_creator TO authenticated;
GRANT SELECT ON notebooks_with_creator TO anon;

-- 第九步：为category为NULL的笔记填充正确的值
-- 根据project_id自动推断category
UPDATE notebooks n
SET category = p.project_group_id
FROM projects p
WHERE n.project_id = p.id AND n.category IS NULL;

-- 第十步：为没有project_id的笔记设置默认category（日常项目）
UPDATE notebooks
SET category = (SELECT id FROM project_groups WHERE name = '日常项目' LIMIT 1)
WHERE category IS NULL;

-- 第十一步：添加索引
CREATE INDEX IF NOT EXISTS idx_notebooks_category ON notebooks(category);

-- 第十二步：更新列注释
COMMENT ON COLUMN notebooks.category IS '记事本的分类（项目组UUID）';

-- 说明：
-- 1. 此迁移修复了category字段类型不匹配的问题
-- 2. 将VARCHAR(30)升级为UUID类型，正确关联project_groups表
-- 3. 自动转换旧的字符串值（如'ai-training'）为对应的UUID
-- 4. 为所有笔记填充正确的category值
-- 5. 重建视图以包含category_name字段