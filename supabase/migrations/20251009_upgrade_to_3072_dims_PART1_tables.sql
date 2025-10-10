-- ============================================
-- 升级到 3072 维向量 - 第一部分：表结构
-- 可在 Supabase Dashboard SQL Editor 中直接执行
-- ============================================

-- 1. 添加新的 3072 维向量列
ALTER TABLE notebooks 
ADD COLUMN IF NOT EXISTS content_embedding_v2 vector(3072);

-- 添加元数据字段
COMMENT ON COLUMN notebooks.content_embedding_v2 IS '高性能 3072 维向量嵌入 (text-embedding-3-large)';

-- 2. 创建迁移状态追踪表
CREATE TABLE IF NOT EXISTS embedding_migration_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notebook_id UUID NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  old_dimension INTEGER DEFAULT 1536,
  new_dimension INTEGER DEFAULT 3072,
  migrated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  migration_time_ms INTEGER,
  token_usage INTEGER,
  success BOOLEAN DEFAULT TRUE,
  error_message TEXT,
  
  UNIQUE(notebook_id)
);

CREATE INDEX IF NOT EXISTS idx_migration_log_success 
ON embedding_migration_log(success, migrated_at DESC);

COMMENT ON TABLE embedding_migration_log IS '向量迁移日志，用于追踪 1536D -> 3072D 的迁移进度';
