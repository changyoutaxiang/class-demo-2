-- 为 notebooks 表添加 AI 相关字段
-- 迁移日期: 2025-10-08
-- 用途: 支持 AI 辅助分析功能

-- 添加 AI 相关字段
ALTER TABLE notebooks 
ADD COLUMN IF NOT EXISTS ai_metadata JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS ai_summary TEXT,
ADD COLUMN IF NOT EXISTS ai_keywords TEXT[],
ADD COLUMN IF NOT EXISTS ai_quality_score INTEGER,
ADD COLUMN IF NOT EXISTS last_ai_analysis_at TIMESTAMP WITH TIME ZONE;

-- 添加注释说明字段用途
COMMENT ON COLUMN notebooks.ai_metadata IS 'AI 生成的元数据，包含实体识别、情感分析、行动项等';
COMMENT ON COLUMN notebooks.ai_summary IS 'AI 生成的摘要（150字左右）';
COMMENT ON COLUMN notebooks.ai_keywords IS 'AI 提取的关键词（5-10个）';
COMMENT ON COLUMN notebooks.ai_quality_score IS 'AI 评估的文档质量评分（0-100）';
COMMENT ON COLUMN notebooks.last_ai_analysis_at IS '最后一次 AI 分析时间';

-- 创建 GIN 索引用于快速搜索关键词
CREATE INDEX IF NOT EXISTS idx_notebooks_ai_keywords 
ON notebooks USING GIN (ai_keywords);

-- 创建 AI 增强的全文搜索索引
CREATE INDEX IF NOT EXISTS idx_notebooks_ai_search 
ON notebooks USING GIN (
  to_tsvector('simple', 
    COALESCE(title, '') || ' ' || 
    COALESCE(ai_summary, '') || ' ' || 
    COALESCE(array_to_string(ai_keywords, ' '), '')
  )
);

-- 创建索引用于按质量评分排序
CREATE INDEX IF NOT EXISTS idx_notebooks_quality_score 
ON notebooks(ai_quality_score DESC NULLS LAST);

-- 创建索引用于查询需要重新分析的笔记
CREATE INDEX IF NOT EXISTS idx_notebooks_ai_analysis_time 
ON notebooks(last_ai_analysis_at NULLS FIRST);
