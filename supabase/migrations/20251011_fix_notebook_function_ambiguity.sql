/**
 * 修复笔记本推荐函数中的列名歧义问题
 *
 * 问题：user_id 可能指函数参数或表列，需要明确指定
 * 修复：使用表别名明确指定列来源
 */

CREATE OR REPLACE FUNCTION search_related_notebooks_v4(
    query_embedding vector(1024),
    user_id UUID,
    match_threshold NUMERIC DEFAULT 0.60,
    match_count INTEGER DEFAULT 10,
    exclude_notebook_id UUID DEFAULT NULL,
    filter_category UUID DEFAULT NULL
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
    category UUID,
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
        n.category,
        n.ai_summary,
        n.ai_keywords
    FROM notebooks n
    WHERE
        -- 用户数据隔离（明确指定表别名）
        n.created_by = search_related_notebooks_v4.user_id
        -- 排除已归档
        AND n.is_archived = FALSE
        -- 排除模板
        AND n.is_template = FALSE
        -- 必须有 embedding
        AND n.content_embedding_v4 IS NOT NULL
        -- 排除指定笔记本
        AND (exclude_notebook_id IS NULL OR n.id != exclude_notebook_id)
        -- 分类(项目组)过滤
        AND (filter_category IS NULL OR n.category = filter_category)
        -- 相似度阈值
        AND (1 - (n.content_embedding_v4 <=> query_embedding)) >= match_threshold
    ORDER BY
        n.content_embedding_v4 <=> query_embedding ASC
    LIMIT match_count;
END;
$$;

COMMENT ON FUNCTION search_related_notebooks_v4 IS '
基于内容语义相似度搜索相关笔记本（修复版）
- 使用函数名限定符明确指定参数
- 避免列名歧义错误
';

-- 验证修复
DO $$
BEGIN
    RAISE NOTICE '✅ 笔记本推荐函数歧义修复完成';
    RAISE NOTICE '   - 使用 search_related_notebooks_v4.user_id 明确参数';
    RAISE NOTICE '   - 使用 n.created_by 明确表列';
END $$;
