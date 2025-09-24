-- 修复记事本分类字段的安全迁移脚本
-- 执行前请备份数据库

-- 1. 首先检查当前数据结构
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'notebooks' AND column_name = 'category';

-- 2. 查看现有的分类数据
SELECT DISTINCT category, COUNT(*) as count
FROM notebooks
WHERE category IS NOT NULL
GROUP BY category;

-- 3. 删除现有的检查约束（如果存在）
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.constraint_column_usage
        WHERE table_name = 'notebooks'
        AND constraint_name LIKE '%category%'
    ) THEN
        ALTER TABLE notebooks DROP CONSTRAINT IF EXISTS notebooks_category_check;
    END IF;
END $$;

-- 4. 如果category字段类型是VARCHAR，需要转换为UUID
DO $$
BEGIN
    -- 检查category字段类型
    IF (SELECT data_type FROM information_schema.columns
        WHERE table_name = 'notebooks' AND column_name = 'category') = 'character varying' THEN

        -- 添加临时UUID字段
        ALTER TABLE notebooks ADD COLUMN category_new UUID;

        -- 根据旧值映射新的UUID值
        UPDATE notebooks SET category_new =
            CASE
                WHEN category = 'ai-training' THEN '0e4ac155-0274-4d7b-b7e5-0875949a112a'::UUID
                WHEN category = 'team-building' THEN 'd34bff25-ecc5-45b9-a5d4-9953e25dfafb'::UUID
                WHEN category = 'fsd-atomic' THEN '7e46112c-ca09-451a-a74c-890e3ecbbbf7'::UUID
                WHEN category = 'fsd-infra' OR category = 'fsd-infrastructure' THEN 'c9295761-72de-49d5-b417-f12811c428c2'::UUID
                WHEN category = 'daily-project' THEN 'cf140996-0364-4d9b-85fb-07a8962f6313'::UUID
                ELSE NULL
            END
        WHERE category IS NOT NULL;

        -- 删除旧字段
        ALTER TABLE notebooks DROP COLUMN category;

        -- 重命名新字段
        ALTER TABLE notebooks RENAME COLUMN category_new TO category;
    END IF;
END $$;

-- 5. 添加外键约束
ALTER TABLE notebooks
ADD CONSTRAINT fk_notebooks_category_project_group
FOREIGN KEY (category) REFERENCES project_groups(id);

-- 6. 重建索引
DROP INDEX IF EXISTS idx_notebooks_category;
CREATE INDEX idx_notebooks_category ON notebooks(category);

-- 7. 更新列注释
COMMENT ON COLUMN notebooks.category IS '记事本的分类（项目组ID）';

-- 8. 验证结果
SELECT 'Migration completed successfully' as status;

-- 检查更新后的数据
SELECT
    n.category,
    pg.name as project_group_name,
    COUNT(*) as notebook_count
FROM notebooks n
LEFT JOIN project_groups pg ON n.category = pg.id
GROUP BY n.category, pg.name
ORDER BY pg.name;