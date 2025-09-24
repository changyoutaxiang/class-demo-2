-- 简单修复category字段长度限制
-- 将VARCHAR(30)改为TEXT以支持UUID

-- 1. 修改category字段类型
ALTER TABLE notebooks ALTER COLUMN category TYPE TEXT;

-- 2. 验证更改
SELECT column_name, data_type, character_maximum_length
FROM information_schema.columns
WHERE table_name = 'notebooks' AND column_name = 'category';