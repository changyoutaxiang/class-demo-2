-- 查询 notebooks 表的所有列
SELECT
    column_name,
    data_type,
    is_nullable,
    column_default,
    character_maximum_length
FROM information_schema.columns
WHERE table_name = 'notebooks'
ORDER BY ordinal_position;
