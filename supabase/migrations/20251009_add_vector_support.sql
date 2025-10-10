-- ============================================
-- 记事本 AI 增强功能 - 向量支持迁移
-- 创建日期: 2025-10-09
-- 描述: 添加 pgvector 支持、向量字段、关系表和标签统计
-- ============================================

-- 1. 启用 pgvector 扩展
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. 为 notebooks 表添加向量相关字段
ALTER TABLE notebooks 
ADD COLUMN IF NOT EXISTS content_embedding vector(1536);

ALTER TABLE notebooks 
ADD COLUMN IF NOT EXISTS embedding_generated_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE notebooks 
ADD COLUMN IF NOT EXISTS content_hash TEXT;

-- 3. 添加注释说明字段用途
COMMENT ON COLUMN notebooks.content_embedding IS '笔记内容的向量嵌入（1536维，使用 text-embedding-3-small 生成）';
COMMENT ON COLUMN notebooks.embedding_generated_at IS '嵌入生成时间戳，用于追踪和调试';
COMMENT ON COLUMN notebooks.content_hash IS '内容哈希值，用于幂等检查和判断是否需要重新生成嵌入';

-- 4. 创建向量索引
-- 优先使用 HNSW 索引（更快，需要 pgvector 0.5.0+）
-- 如果 HNSW 不可用，会自动降级到 IVFFlat
DO $$
BEGIN
  -- 尝试创建 HNSW 索引
  BEGIN
    CREATE INDEX IF NOT EXISTS idx_notebooks_embedding_hnsw 
    ON notebooks 
    USING hnsw (content_embedding vector_cosine_ops) 
    WITH (m = 16, ef_construction = 64);
    
    RAISE NOTICE 'HNSW index created successfully';
  EXCEPTION WHEN OTHERS THEN
    -- HNSW 不可用，使用 IVFFlat 索引
    RAISE NOTICE 'HNSW not available, falling back to IVFFlat index';
    
    CREATE INDEX IF NOT EXISTS idx_notebooks_embedding_ivf 
    ON notebooks 
    USING ivfflat (content_embedding vector_cosine_ops) 
    WITH (lists = 100);
  END;
END $$;

-- 5. 创建笔记关系表
CREATE TABLE IF NOT EXISTS notebook_relations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_notebook_id UUID NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  target_notebook_id UUID NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  relation_type VARCHAR(50) NOT NULL CHECK (relation_type IN ('semantic', 'keyword', 'temporal', 'reference')),
  strength DECIMAL(3,2) NOT NULL CHECK (strength >= 0 AND strength <= 1),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- 防止重复关系
  UNIQUE(source_notebook_id, target_notebook_id, relation_type)
);

-- 关系表索引
CREATE INDEX IF NOT EXISTS idx_notebook_relations_source 
ON notebook_relations(source_notebook_id);

CREATE INDEX IF NOT EXISTS idx_notebook_relations_target 
ON notebook_relations(target_notebook_id);

CREATE INDEX IF NOT EXISTS idx_notebook_relations_type 
ON notebook_relations(relation_type);

CREATE INDEX IF NOT EXISTS idx_notebook_relations_strength 
ON notebook_relations(strength DESC);

-- 关系类型索引（用于按类型筛选）
CREATE INDEX IF NOT EXISTS idx_notebook_relations_source_type 
ON notebook_relations(source_notebook_id, relation_type);

-- 添加注释
COMMENT ON TABLE notebook_relations IS '笔记间的关系映射表，支持四种关系类型：语义、关键词、时间、引用';
COMMENT ON COLUMN notebook_relations.relation_type IS '关系类型: semantic(语义相似), keyword(关键词关联), temporal(时间序列), reference(引用关系)';
COMMENT ON COLUMN notebook_relations.strength IS '关系强度 0-1，数值越大表示关联越强';
COMMENT ON COLUMN notebook_relations.metadata IS '关系元数据，如共享的关键词、时间差等详细信息';

-- 6. 创建标签统计表
CREATE TABLE IF NOT EXISTS notebook_tag_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  usage_count INTEGER DEFAULT 1,
  last_used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(user_id, project_id, tag)
);

-- 标签统计表索引
CREATE INDEX IF NOT EXISTS idx_tag_stats_user_project 
ON notebook_tag_stats(user_id, project_id);

CREATE INDEX IF NOT EXISTS idx_tag_stats_usage 
ON notebook_tag_stats(usage_count DESC);

CREATE INDEX IF NOT EXISTS idx_tag_stats_tag 
ON notebook_tag_stats USING gin(to_tsvector('simple', tag));

CREATE INDEX IF NOT EXISTS idx_tag_stats_last_used 
ON notebook_tag_stats(last_used_at DESC);

-- 添加注释
COMMENT ON TABLE notebook_tag_stats IS '用户标签使用统计表，用于智能标签推荐';
COMMENT ON COLUMN notebook_tag_stats.usage_count IS '标签使用次数，用于识别热门标签';
COMMENT ON COLUMN notebook_tag_stats.last_used_at IS '最后使用时间，用于识别最近常用标签';

-- 7. 创建相似度检索存储函数
-- 先删除旧版本（如果存在）
DROP FUNCTION IF EXISTS get_related_notebooks(UUID, INTEGER, DECIMAL);
DROP FUNCTION IF EXISTS get_related_notebooks(UUID, INTEGER);
DROP FUNCTION IF EXISTS get_related_notebooks(UUID);

-- 创建新版本
CREATE OR REPLACE FUNCTION get_related_notebooks(
  notebook_id UUID,
  p_limit INTEGER DEFAULT 5,
  similarity_threshold DECIMAL DEFAULT 0.7
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  similarity_score DECIMAL,
  relation_type TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    n.id,
    n.title,
    ROUND(
      (1 - (nb.content_embedding <=> n.content_embedding))::DECIMAL, 
      3
    ) AS similarity_score,
    'semantic'::TEXT AS relation_type
  FROM notebooks nb
  CROSS JOIN notebooks n
  WHERE nb.id = notebook_id
    AND n.id != notebook_id
    AND nb.content_embedding IS NOT NULL
    AND n.content_embedding IS NOT NULL
    AND n.is_archived = FALSE
    -- 余弦相似度转换: 1 - cosine_distance
    -- pgvector 的 <=> 操作符计算余弦距离 (0 = 完全相同, 2 = 完全相反)
    AND (1 - (nb.content_embedding <=> n.content_embedding)) >= similarity_threshold
  ORDER BY nb.content_embedding <=> n.content_embedding ASC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION get_related_notebooks(UUID, INTEGER, DECIMAL) IS '基于向量相似度查找相关笔记，返回相似度得分 0-1';

-- 8. 创建触发器：自动更新 notebook_relations 的 updated_at
CREATE OR REPLACE FUNCTION update_notebook_relations_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_notebook_relations_timestamp
    BEFORE UPDATE ON notebook_relations
    FOR EACH ROW
    EXECUTE FUNCTION update_notebook_relations_timestamp();

-- 9. 配置 RLS 策略

-- notebook_relations 表 RLS
ALTER TABLE notebook_relations ENABLE ROW LEVEL SECURITY;

-- 用户可以查看自己笔记的关系
CREATE POLICY "Users can view relations in their notebooks"
ON notebook_relations FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM notebooks n
    WHERE n.id = source_notebook_id
    AND n.user_id = auth.uid()
  )
);

-- 服务角色可以管理所有关系（用于批量处理）
CREATE POLICY "Service role can manage all relations"
ON notebook_relations FOR ALL
USING (auth.jwt() ->> 'role' = 'service_role')
WITH CHECK (auth.jwt() ->> 'role' = 'service_role');

-- notebook_tag_stats 表 RLS
ALTER TABLE notebook_tag_stats ENABLE ROW LEVEL SECURITY;

-- 用户可以查看自己的标签统计
CREATE POLICY "Users can view their own tag stats"
ON notebook_tag_stats FOR SELECT
USING (user_id = auth.uid());

-- 用户可以插入和更新自己的标签统计
CREATE POLICY "Users can insert their own tag stats"
ON notebook_tag_stats FOR INSERT
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own tag stats"
ON notebook_tag_stats FOR UPDATE
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- 用户可以删除自己的标签统计
CREATE POLICY "Users can delete their own tag stats"
ON notebook_tag_stats FOR DELETE
USING (user_id = auth.uid());

-- 10. 创建辅助函数：更新或插入标签统计
DROP FUNCTION IF EXISTS upsert_tag_stat(UUID, UUID, TEXT);

CREATE OR REPLACE FUNCTION upsert_tag_stat(
  p_user_id UUID,
  p_project_id UUID,
  p_tag TEXT
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO notebook_tag_stats (user_id, project_id, tag, usage_count, last_used_at)
  VALUES (p_user_id, p_project_id, p_tag, 1, NOW())
  ON CONFLICT (user_id, project_id, tag)
  DO UPDATE SET
    usage_count = notebook_tag_stats.usage_count + 1,
    last_used_at = NOW();
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION upsert_tag_stat IS '更新或插入标签使用统计，自动累加使用次数';

-- 11. 创建清理过期关系的函数（可选）
DROP FUNCTION IF EXISTS cleanup_outdated_relations(INTEGER);
DROP FUNCTION IF EXISTS cleanup_outdated_relations();

CREATE OR REPLACE FUNCTION cleanup_outdated_relations(
  days_threshold INTEGER DEFAULT 30
)
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- 删除超过指定天数未更新且强度较低的关系
  DELETE FROM notebook_relations
  WHERE updated_at < NOW() - (days_threshold || ' days')::INTERVAL
    AND strength < 0.5;
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION cleanup_outdated_relations IS '清理过期的弱关系记录，默认删除30天未更新且强度<0.5的关系';

-- 12. 创建性能监控视图（可选）
CREATE OR REPLACE VIEW notebook_embedding_stats AS
SELECT 
  COUNT(*) AS total_notebooks,
  COUNT(content_embedding) AS notebooks_with_embedding,
  ROUND(
    (COUNT(content_embedding)::DECIMAL / NULLIF(COUNT(*), 0)) * 100, 
    2
  ) AS embedding_coverage_percent,
  COUNT(*) FILTER (WHERE embedding_generated_at > NOW() - INTERVAL '7 days') AS recently_generated,
  COUNT(*) FILTER (WHERE content_embedding IS NULL AND is_archived = FALSE) AS needs_embedding
FROM notebooks
WHERE is_archived = FALSE;

COMMENT ON VIEW notebook_embedding_stats IS '嵌入生成统计视图，用于监控嵌入覆盖率';

-- 13. 创建热门标签查询函数
DROP FUNCTION IF EXISTS get_popular_tags(UUID, UUID, INTEGER);
DROP FUNCTION IF EXISTS get_popular_tags(UUID, UUID);
DROP FUNCTION IF EXISTS get_popular_tags(UUID);

CREATE OR REPLACE FUNCTION get_popular_tags(
  p_user_id UUID,
  p_project_id UUID DEFAULT NULL,
  p_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
  tag TEXT,
  usage_count INTEGER,
  last_used_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    nts.tag,
    nts.usage_count,
    nts.last_used_at
  FROM notebook_tag_stats nts
  WHERE nts.user_id = p_user_id
    AND (p_project_id IS NULL OR nts.project_id = p_project_id)
  ORDER BY nts.usage_count DESC, nts.last_used_at DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION get_popular_tags IS '获取用户的热门标签，可选按项目过滤';

-- 14. 验证迁移
DO $$
BEGIN
  -- 检查 pgvector 扩展
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') THEN
    RAISE EXCEPTION 'pgvector extension not installed';
  END IF;
  
  -- 检查字段
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'notebooks' AND column_name = 'content_embedding'
  ) THEN
    RAISE EXCEPTION 'content_embedding column not created';
  END IF;
  
  -- 检查表
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_name = 'notebook_relations'
  ) THEN
    RAISE EXCEPTION 'notebook_relations table not created';
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_name = 'notebook_tag_stats'
  ) THEN
    RAISE EXCEPTION 'notebook_tag_stats table not created';
  END IF;
  
  RAISE NOTICE 'Migration completed successfully!';
  RAISE NOTICE '✓ pgvector extension enabled';
  RAISE NOTICE '✓ Vector fields added to notebooks';
  RAISE NOTICE '✓ notebook_relations table created';
  RAISE NOTICE '✓ notebook_tag_stats table created';
  RAISE NOTICE '✓ Helper functions and RLS policies configured';
END $$;
