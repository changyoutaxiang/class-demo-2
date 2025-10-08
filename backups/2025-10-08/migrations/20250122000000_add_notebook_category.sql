-- 为记事本添加分类字段
-- Created: 2025-01-22

-- 添加 category 字段到 notebooks 表
ALTER TABLE notebooks
ADD COLUMN IF NOT EXISTS category VARCHAR(30)
CHECK (category IN (
    'ai-training',
    'team-building',
    'fsd-atomic',
    'fsd-infrastructure',
    'daily-project'
));

-- 添加分类索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_notebooks_category ON notebooks(category);

-- 添加注释
COMMENT ON COLUMN notebooks.category IS '记事本的顶级分类（固定的5个分类）';