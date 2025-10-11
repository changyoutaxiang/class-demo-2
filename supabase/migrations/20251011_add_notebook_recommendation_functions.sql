/**
 * 笔记本关联推荐系统数据库函数
 *
 * 功能：
 * 1. 相关笔记本推荐 - 基于内容语义相似度
 * 2. 关联项目推荐 - 查找与笔记本相关的项目
 * 3. 关联任务推荐 - 查找与笔记本相关的任务
 *
 * 创建日期: 2025-10-11
 * 作者: AI Assistant
 */

-- ============================================================================
-- 前置检查：确保必要的扩展和列存在
-- ============================================================================

-- 检查 pgvector 扩展
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') THEN
        RAISE EXCEPTION 'pgvector extension not found. Please install it first.';
    END IF;
END $$;

-- 添加 notebooks 表的 embedding 相关字段（如果不存在）
DO $$
BEGIN
    -- content_embedding_v4: 1024维向量 (DashScope text-embedding-v4)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'notebooks' AND column_name = 'content_embedding_v4'
    ) THEN
        ALTER TABLE notebooks ADD COLUMN content_embedding_v4 vector(1024);
    END IF;

    -- embedding_generated_at: embedding 生成时间
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'notebooks' AND column_name = 'embedding_generated_at'
    ) THEN
        ALTER TABLE notebooks ADD COLUMN embedding_generated_at TIMESTAMP WITH TIME ZONE;
    END IF;

    -- embedding_hash: 内容哈希值，用于判断是否需要重新生成
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'notebooks' AND column_name = 'embedding_hash'
    ) THEN
        ALTER TABLE notebooks ADD COLUMN embedding_hash VARCHAR(64);
    END IF;
END $$;

-- ============================================================================
-- 函数 1: 搜索相关笔记本
-- ============================================================================

/**
 * search_related_notebooks_v4()
 *
 * 功能：基于内容语义相似度搜索相关笔记本
 *
 * 参数：
 * - query_embedding: 查询向量 (1024维)
 * - user_id: 用户ID (用于 RLS 过滤)
 * - match_threshold: 相似度阈值 (默认 0.60)
 * - match_count: 返回数量限制 (默认 10)
 * - exclude_notebook_id: 排除的笔记本ID (通常是当前笔记本，默认 NULL)
 * - filter_project_group_id: 按项目组过滤 (默认 NULL，不过滤)
 *
 * 返回：相关笔记本列表，按相似度降序排列
 */
CREATE OR REPLACE FUNCTION search_related_notebooks_v4(
    query_embedding vector(1024),
    user_id UUID,
    match_threshold NUMERIC DEFAULT 0.60,
    match_count INTEGER DEFAULT 10,
    exclude_notebook_id UUID DEFAULT NULL,
    filter_project_group_id UUID DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    title VARCHAR,
    content TEXT,
    type VARCHAR,
    tags TEXT[],
    similarity NUMERIC,
    created_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE,
    is_template BOOLEAN,
    is_favorite BOOLEAN,
    project_id UUID,
    task_id UUID,
    project_group_id UUID,
    ai_summary TEXT,
    ai_keywords TEXT[]
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT
        n.id,
        n.title,
        n.content,
        n.type,
        n.tags,
        -- 计算相似度分数 (1 - 余弦距离)
        (1 - (n.content_embedding_v4 <=> query_embedding))::NUMERIC AS similarity,
        n.created_at,
        n.updated_at,
        n.is_template,
        n.is_favorite,
        n.project_id,
        n.task_id,
        n.project_group_id,
        n.ai_summary,
        n.ai_keywords
    FROM notebooks n
    WHERE
        -- 用户数据隔离
        n.created_by = user_id
        -- 排除已归档
        AND n.is_archived = FALSE
        -- 排除模板
        AND n.is_template = FALSE
        -- 必须有 embedding
        AND n.content_embedding_v4 IS NOT NULL
        -- 排除指定笔记本
        AND (exclude_notebook_id IS NULL OR n.id != exclude_notebook_id)
        -- 项目组过滤
        AND (filter_project_group_id IS NULL OR n.project_group_id = filter_project_group_id)
        -- 相似度阈值
        AND (1 - (n.content_embedding_v4 <=> query_embedding)) >= match_threshold
    ORDER BY
        n.content_embedding_v4 <=> query_embedding ASC
    LIMIT match_count;
END;
$$;

-- ============================================================================
-- 函数 2: 查找笔记本关联的相关项目
-- ============================================================================

/**
 * find_related_projects_for_notebook_v4()
 *
 * 功能：基于笔记本内容查找相关项目
 *
 * 参数：
 * - query_embedding: 查询向量 (1024维)
 * - user_id: 用户ID (用于 RLS 过滤)
 * - match_threshold: 相似度阈值 (默认 0.55，比笔记本阈值稍低)
 * - match_count: 返回数量限制 (默认 5)
 *
 * 返回：相关项目列表，按相似度降序排列
 */
CREATE OR REPLACE FUNCTION find_related_projects_for_notebook_v4(
    query_embedding vector(1024),
    user_id UUID,
    match_threshold NUMERIC DEFAULT 0.55,
    match_count INTEGER DEFAULT 5
)
RETURNS TABLE (
    id UUID,
    name VARCHAR,
    description TEXT,
    status VARCHAR,
    priority VARCHAR,
    progress NUMERIC,
    similarity NUMERIC,
    created_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE,
    start_date DATE,
    end_date DATE,
    task_count INTEGER,
    tags TEXT[]
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.id,
        p.name,
        p.description,
        p.status,
        p.priority,
        p.progress,
        -- 计算相似度分数
        (1 - (p.description_embedding_v4 <=> query_embedding))::NUMERIC AS similarity,
        p.created_at,
        p.updated_at,
        p.start_date,
        p.end_date,
        -- 统计任务数量
        (SELECT COUNT(*)::INTEGER FROM tasks t WHERE t.project_id = p.id AND t.status != 'deleted') AS task_count,
        p.tags
    FROM projects p
    WHERE
        -- 用户数据隔离
        p.created_by = user_id
        -- 排除已归档/已删除
        AND p.status NOT IN ('archived', 'deleted')
        -- 必须有 embedding
        AND p.description_embedding_v4 IS NOT NULL
        -- 相似度阈值
        AND (1 - (p.description_embedding_v4 <=> query_embedding)) >= match_threshold
    ORDER BY
        p.description_embedding_v4 <=> query_embedding ASC
    LIMIT match_count;
END;
$$;

-- ============================================================================
-- 函数 3: 查找笔记本关联的相关任务
-- ============================================================================

/**
 * find_related_tasks_for_notebook_v4()
 *
 * 功能：基于笔记本内容查找相关任务
 *
 * 参数：
 * - query_embedding: 查询向量 (1024维)
 * - user_id: 用户ID (用于 RLS 过滤)
 * - match_threshold: 相似度阈值 (默认 0.60)
 * - match_count: 返回数量限制 (默认 5)
 * - include_completed: 是否包含已完成任务 (默认 TRUE)
 *
 * 返回：相关任务列表，按相似度降序排列
 */
CREATE OR REPLACE FUNCTION find_related_tasks_for_notebook_v4(
    query_embedding vector(1024),
    user_id UUID,
    match_threshold NUMERIC DEFAULT 0.60,
    match_count INTEGER DEFAULT 5,
    include_completed BOOLEAN DEFAULT TRUE
)
RETURNS TABLE (
    id UUID,
    name VARCHAR,
    description TEXT,
    status VARCHAR,
    priority VARCHAR,
    similarity NUMERIC,
    project_id UUID,
    project_name VARCHAR,
    assignee_id UUID,
    assignee_name VARCHAR,
    created_at TIMESTAMP WITH TIME ZONE,
    due_date DATE,
    tags TEXT[]
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT
        t.id,
        t.name,
        t.description,
        t.status,
        t.priority,
        -- 计算相似度分数
        (1 - (t.description_embedding_v4 <=> query_embedding))::NUMERIC AS similarity,
        t.project_id,
        p.name AS project_name,
        t.assigned_to AS assignee_id,
        u.display_name AS assignee_name,
        t.created_at,
        t.due_date,
        t.tags
    FROM tasks t
    LEFT JOIN projects p ON t.project_id = p.id
    LEFT JOIN auth.users u ON t.assigned_to = u.id
    WHERE
        -- 用户数据隔离
        t.created_by = user_id
        -- 排除已删除
        AND t.status != 'deleted'
        -- 完成状态过滤
        AND (include_completed OR t.status != 'done')
        -- 必须有 embedding
        AND t.description_embedding_v4 IS NOT NULL
        -- 相似度阈值
        AND (1 - (t.description_embedding_v4 <=> query_embedding)) >= match_threshold
    ORDER BY
        t.description_embedding_v4 <=> query_embedding ASC
    LIMIT match_count;
END;
$$;

-- ============================================================================
-- 索引优化
-- ============================================================================

-- HNSW 向量索引 (优化笔记本向量搜索)
-- 参数说明:
-- - m = 24: 适中的图连接数，平衡召回率和索引大小
-- - ef_construction = 150: 适中的构建参数，平衡构建时间和质量
CREATE INDEX IF NOT EXISTS idx_notebooks_embedding_v4_hnsw
ON notebooks USING hnsw (content_embedding_v4 vector_cosine_ops)
WITH (m = 24, ef_construction = 150)
WHERE content_embedding_v4 IS NOT NULL;

-- 复合索引：优化用户+归档状态查询
CREATE INDEX IF NOT EXISTS idx_notebooks_created_by_archived
ON notebooks (created_by, is_archived)
WHERE is_template = FALSE;

-- 复合索引：优化项目组过滤
CREATE INDEX IF NOT EXISTS idx_notebooks_project_group
ON notebooks (project_group_id, created_by)
WHERE is_archived = FALSE AND is_template = FALSE;

-- 统计视图支持索引
CREATE INDEX IF NOT EXISTS idx_notebooks_embedding_generated_at
ON notebooks (embedding_generated_at)
WHERE embedding_generated_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notebooks_needs_embedding
ON notebooks (created_by)
WHERE content_embedding_v4 IS NULL
  AND is_archived = FALSE
  AND is_template = FALSE
  AND content IS NOT NULL
  AND LENGTH(content) >= 10;

-- ============================================================================
-- 触发器：自动失效过期的 embedding
-- ============================================================================

/**
 * mark_notebook_embedding_outdated()
 *
 * 功能：当笔记本标题或内容修改时，自动清除旧的 embedding
 * 触发时机：UPDATE notebooks (标题或内容变化时)
 */
CREATE OR REPLACE FUNCTION mark_notebook_embedding_outdated()
RETURNS TRIGGER AS $$
BEGIN
    -- 直接清除 embedding（触发器 WHEN 条件已确保只在需要时执行）
    NEW.content_embedding_v4 = NULL;
    NEW.embedding_generated_at = NULL;
    NEW.embedding_hash = NULL;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 创建触发器
DROP TRIGGER IF EXISTS trigger_mark_notebook_embedding_outdated ON notebooks;
CREATE TRIGGER trigger_mark_notebook_embedding_outdated
BEFORE UPDATE ON notebooks
FOR EACH ROW
WHEN (
    OLD.title IS DISTINCT FROM NEW.title
    OR OLD.content IS DISTINCT FROM NEW.content
)
EXECUTE FUNCTION mark_notebook_embedding_outdated();

-- ============================================================================
-- 统计视图：监控 embedding 覆盖率
-- ============================================================================

CREATE OR REPLACE VIEW notebook_embedding_stats AS
SELECT
    COUNT(*) AS total_notebooks,
    COUNT(content_embedding_v4) AS notebooks_with_embedding,
    ROUND(
        (COUNT(content_embedding_v4)::NUMERIC / NULLIF(COUNT(*), 0)) * 100,
        2
    ) AS embedding_coverage_percent,
    COUNT(*) FILTER (
        WHERE embedding_generated_at > NOW() - INTERVAL '7 days'
    ) AS recently_generated,
    COUNT(*) FILTER (
        WHERE content_embedding_v4 IS NULL
          AND is_archived = FALSE
          AND is_template = FALSE
          AND content IS NOT NULL
          AND LENGTH(content) >= 10
    ) AS needs_embedding,
    COUNT(*) FILTER (
        WHERE content_embedding_v4 IS NOT NULL
          AND is_template = FALSE
    ) AS active_with_embedding
FROM notebooks;

-- ============================================================================
-- 注释说明
-- ============================================================================

COMMENT ON FUNCTION search_related_notebooks_v4 IS '
基于内容语义相似度搜索相关笔记本
- 使用 DashScope text-embedding-v4 (1024维)
- 余弦相似度算法
- 支持项目组过滤和笔记本排除
';

COMMENT ON FUNCTION find_related_projects_for_notebook_v4 IS '
基于笔记本内容查找相关项目
- 跨实体推荐（笔记本 → 项目）
- 较低的相似度阈值（0.55）以提高召回率
';

COMMENT ON FUNCTION find_related_tasks_for_notebook_v4 IS '
基于笔记本内容查找相关任务
- 跨实体推荐（笔记本 → 任务）
- 支持完成状态过滤
- 包含任务负责人和项目信息
';

COMMENT ON COLUMN notebooks.content_embedding_v4 IS '笔记本内容的语义向量 (1024维，DashScope text-embedding-v4)';
COMMENT ON COLUMN notebooks.embedding_generated_at IS 'Embedding 生成时间戳';
COMMENT ON COLUMN notebooks.embedding_hash IS '内容哈希值，用于判断是否需要重新生成 embedding';

COMMENT ON VIEW notebook_embedding_stats IS '
笔记本 Embedding 覆盖率统计视图
- 监控 embedding 生成进度
- 识别需要生成 embedding 的笔记本
- 追踪最近生成的 embedding 数量
';

-- ============================================================================
-- 完成标记
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE '✅ 笔记本关联推荐系统数据库函数创建完成';
    RAISE NOTICE '📊 函数列表:';
    RAISE NOTICE '  1. search_related_notebooks_v4() - 相关笔记本推荐';
    RAISE NOTICE '  2. find_related_projects_for_notebook_v4() - 关联项目推荐';
    RAISE NOTICE '  3. find_related_tasks_for_notebook_v4() - 关联任务推荐';
    RAISE NOTICE '🔍 统计视图: notebook_embedding_stats';
    RAISE NOTICE '⚡ HNSW 索引已创建 (m=24, ef_construction=150)';
END $$;
