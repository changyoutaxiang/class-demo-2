-- 为notebooks表添加is_favorite字段
ALTER TABLE notebooks
ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN DEFAULT FALSE;

-- 创建索引以优化查询性能
CREATE INDEX IF NOT EXISTS idx_notebooks_is_favorite ON notebooks(is_favorite);

-- 更新现有记录，设置默认值
UPDATE notebooks SET is_favorite = FALSE WHERE is_favorite IS NULL;