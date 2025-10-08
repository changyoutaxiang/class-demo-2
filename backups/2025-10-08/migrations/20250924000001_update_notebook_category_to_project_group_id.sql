-- 更新记事本分类字段，支持动态项目组ID
-- Created: 2025-09-24

-- 1. 删除原有的分类检查约束
ALTER TABLE notebooks DROP CONSTRAINT IF EXISTS notebooks_category_check;

-- 2. 修改category字段类型，移除固定值约束，改为存储项目组ID
ALTER TABLE notebooks
ALTER COLUMN category TYPE UUID USING
  CASE
    WHEN category = 'ai-training' THEN '0e4ac155-0274-4d7b-b7e5-0875949a112a'::UUID
    WHEN category = 'team-building' THEN 'd34bff25-ecc5-45b9-a5d4-9953e25dfafb'::UUID
    WHEN category = 'fsd-atomic' THEN '7e46112c-ca09-451a-a74c-890e3ecbbbf7'::UUID
    WHEN category = 'fsd-infra' THEN 'c9295761-72de-49d5-b417-f12811c428c2'::UUID
    WHEN category = 'daily-project' THEN 'cf140996-0364-4d9b-85fb-07a8962f6313'::UUID
    ELSE NULL
  END;

-- 3. 添加外键约束，引用project_groups表
ALTER TABLE notebooks
ADD CONSTRAINT fk_notebooks_category_project_group
FOREIGN KEY (category) REFERENCES project_groups(id);

-- 4. 更新列注释
COMMENT ON COLUMN notebooks.category IS '记事本的分类（项目组ID）';

-- 5. 重建索引
DROP INDEX IF EXISTS idx_notebooks_category;
CREATE INDEX idx_notebooks_category ON notebooks(category);