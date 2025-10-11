/**
 * 🚀 推荐系统完整迁移脚本
 *
 * 执行方式：
 * 1. 打开 Supabase Dashboard: https://app.supabase.com
 * 2. 选择你的项目
 * 3. 进入 SQL Editor
 * 4. 复制粘贴本文件的全部内容
 * 5. 点击 Run 执行
 *
 * 包含的功能：
 * - 项目推荐系统
 * - 任务推荐系统
 * - 笔记本关联推荐系统
 * - 反馈系统
 *
 * 执行时间：预计 30-60 秒
 * 创建日期：2025-10-11
 */

-- ============================================================================
-- 开始执行标记
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE '🚀 开始执行推荐系统迁移...';
    RAISE NOTICE '📦 包含 4 个子系统：项目、任务、笔记本、反馈';
END $$;

-- ============================================================================
-- ============================================
-- 项目推荐数据库函数
-- 创建日期: 2025-10-11
-- 描述: 支持基于向量相似度的项目推荐功能
-- ============================================

-- 1. 为 projects 表添加 embedding 列（如果不存在）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'description_embedding_v4'
  ) THEN
    ALTER TABLE projects ADD COLUMN description_embedding_v4 vector(1024);
    COMMENT ON COLUMN projects.description_embedding_v4 IS '项目描述的向量嵌入（1024维，DashScope v4）';
  END IF;
END $$;

-- 2. 添加 embedding 元数据字段
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'embedding_generated_at'
  ) THEN
    ALTER TABLE projects ADD COLUMN embedding_generated_at TIMESTAMP WITH TIME ZONE;
    COMMENT ON COLUMN projects.embedding_generated_at IS 'Embedding 生成时间戳';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'embedding_hash'
  ) THEN
    ALTER TABLE projects ADD COLUMN embedding_hash VARCHAR(64);
    COMMENT ON COLUMN projects.embedding_hash IS '内容哈希，用于检测内容变化';
  END IF;
END $$;

-- 3. 创建项目相似度搜索函数（v4 版本，1024维）
CREATE OR REPLACE FUNCTION search_similar_projects_v4(
  query_embedding vector(1024),
  user_id UUID,
  match_threshold DECIMAL DEFAULT 0.65,
  match_count INTEGER DEFAULT 5,
  include_archived BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  description TEXT,
  status TEXT,
  progress INTEGER,
  priority TEXT,
  similarity DECIMAL,
  created_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE,
  task_count BIGINT,
  member_count BIGINT,
  tags TEXT[]
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.name,
    p.description,
    p.status,
    p.progress,
    p.priority,
    ROUND(
      (1 - (p.description_embedding_v4 <=> query_embedding))::DECIMAL,
      3
    ) AS similarity,
    p.created_at,
    p.updated_at,
    COUNT(DISTINCT t.id) AS task_count,
    COUNT(DISTINCT pm.user_id) AS member_count,
    ARRAY_AGG(DISTINCT pt.name) FILTER (WHERE pt.name IS NOT NULL) AS tags
  FROM projects p
  LEFT JOIN tasks t ON t.project_id = p.id AND t.status != 'deleted'
  LEFT JOIN project_members pm ON pm.project_id = p.id
  LEFT JOIN project_tags pt ON pt.project_id = p.id
  WHERE
    p.created_by = user_id
    AND p.description_embedding_v4 IS NOT NULL
    AND (include_archived OR p.status != 'archived')
    AND (1 - (p.description_embedding_v4 <=> query_embedding)) >= match_threshold
  GROUP BY p.id, p.name, p.description, p.status, p.progress, p.priority,
           p.created_at, p.updated_at, p.description_embedding_v4
  ORDER BY p.description_embedding_v4 <=> query_embedding ASC
  LIMIT match_count;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION search_similar_projects_v4 IS '基于 1024D 向量的项目相似度搜索';

-- 4. 创建项目 embedding 统计视图
CREATE OR REPLACE VIEW project_embedding_stats AS
SELECT
  COUNT(*) AS total_projects,
  COUNT(description_embedding_v4) AS projects_with_embedding,
  ROUND(
    (COUNT(description_embedding_v4)::DECIMAL / NULLIF(COUNT(*), 0)) * 100,
    2
  ) AS embedding_coverage_percent,
  COUNT(*) FILTER (
    WHERE embedding_generated_at > NOW() - INTERVAL '7 days'
  ) AS recently_generated,
  COUNT(*) FILTER (
    WHERE description_embedding_v4 IS NULL
    AND status != 'archived'
    AND description IS NOT NULL
    AND LENGTH(description) > 10
  ) AS needs_embedding
FROM projects
WHERE status != 'deleted';

COMMENT ON VIEW project_embedding_stats IS '项目 embedding 覆盖率统计';

-- 5. 创建 embedding 更新触发器（自动标记需要更新）
CREATE OR REPLACE FUNCTION mark_project_embedding_outdated()
RETURNS TRIGGER AS $$
BEGIN
  -- 如果名称或描述发生变化，清除 embedding
  IF (OLD.name != NEW.name OR OLD.description != NEW.description) THEN
    NEW.description_embedding_v4 = NULL;
    NEW.embedding_generated_at = NULL;
    NEW.embedding_hash = NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 创建触发器（如果不存在）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trigger_mark_project_embedding_outdated'
  ) THEN
    CREATE TRIGGER trigger_mark_project_embedding_outdated
    BEFORE UPDATE ON projects
    FOR EACH ROW
    WHEN (OLD.name IS DISTINCT FROM NEW.name OR OLD.description IS DISTINCT FROM NEW.description)
    EXECUTE FUNCTION mark_project_embedding_outdated();
  END IF;
END $$;

-- 6. 添加索引以优化查询性能
CREATE INDEX IF NOT EXISTS idx_projects_embedding_v4_hnsw
ON projects
USING hnsw (description_embedding_v4 vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

CREATE INDEX IF NOT EXISTS idx_projects_created_by
ON projects (created_by)
WHERE status != 'deleted';

CREATE INDEX IF NOT EXISTS idx_projects_status
ON projects (status);

-- 7. 验证安装
DO $$
DECLARE
  embedding_column_exists BOOLEAN;
  function_exists BOOLEAN;
BEGIN
  -- 检查列
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'description_embedding_v4'
  ) INTO embedding_column_exists;

  -- 检查函数
  SELECT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'search_similar_projects_v4'
  ) INTO function_exists;

  IF NOT embedding_column_exists THEN
    RAISE EXCEPTION '❌ description_embedding_v4 column not created';
  END IF;

  IF NOT function_exists THEN
    RAISE EXCEPTION '❌ search_similar_projects_v4 function not created';
  END IF;

  RAISE NOTICE '✅ 项目推荐数据库函数安装成功！';
  RAISE NOTICE '✓ Column: description_embedding_v4 (vector(1024))';
  RAISE NOTICE '✓ Function: search_similar_projects_v4()';
  RAISE NOTICE '✓ View: project_embedding_stats';
  RAISE NOTICE '✓ Trigger: mark_project_embedding_outdated';
  RAISE NOTICE '✓ Index: idx_projects_embedding_v4_hnsw';
  RAISE NOTICE '';
  RAISE NOTICE '📊 查看统计: SELECT * FROM project_embedding_stats;';
END $$;
-- ============================================
-- 任务推荐数据库函数
-- 创建日期: 2025-10-11
-- 描述: 支持基于向量相似度的任务推荐功能和负责人推荐
-- ============================================

-- 1. 为 tasks 表添加 embedding 列（如果不存在）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'description_embedding_v4'
  ) THEN
    ALTER TABLE tasks ADD COLUMN description_embedding_v4 vector(1024);
    COMMENT ON COLUMN tasks.description_embedding_v4 IS '任务描述的向量嵌入（1024维，DashScope v4）';
  END IF;
END $$;

-- 2. 添加 embedding 元数据字段
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'embedding_generated_at'
  ) THEN
    ALTER TABLE tasks ADD COLUMN embedding_generated_at TIMESTAMP WITH TIME ZONE;
    COMMENT ON COLUMN tasks.embedding_generated_at IS 'Embedding 生成时间戳';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'embedding_hash'
  ) THEN
    ALTER TABLE tasks ADD COLUMN embedding_hash VARCHAR(64);
    COMMENT ON COLUMN tasks.embedding_hash IS '内容哈希，用于检测内容变化';
  END IF;
END $$;

-- 3. 创建任务相似度搜索函数（v4 版本，1024维）
CREATE OR REPLACE FUNCTION search_similar_tasks_v4(
  query_embedding vector(1024),
  user_id UUID,
  match_threshold NUMERIC DEFAULT 0.70,
  match_count INTEGER DEFAULT 5,
  filter_project_id UUID DEFAULT NULL,
  include_completed BOOLEAN DEFAULT TRUE
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  description TEXT,
  status TEXT,
  priority TEXT,
  similarity NUMERIC,
  solution TEXT,
  assignee_id UUID,
  assignee_name TEXT,
  assignee_avatar TEXT,
  project_id UUID,
  project_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  time_spent NUMERIC,
  subtask_count INTEGER,
  tags TEXT[]
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    t.id,
    t.name AS title,
    t.description,
    t.status,
    t.priority,
    ROUND(
      (1 - (t.description_embedding_v4 <=> query_embedding))::DECIMAL,
      3
    ) AS similarity,
    t.solution,
    t.user_id AS assignee_id,
    u.full_name AS assignee_name,
    u.avatar_url AS assignee_avatar,
    t.project_id,
    p.name AS project_name,
    t.created_at,
    t.completed_at,
    CASE
      WHEN t.completed_at IS NOT NULL AND t.created_at IS NOT NULL
      THEN EXTRACT(EPOCH FROM (t.completed_at - t.created_at))::BIGINT * 1000
      ELSE NULL
    END AS time_spent,
    COUNT(DISTINCT st.id) AS subtask_count,
    ARRAY_AGG(DISTINCT tt.name) FILTER (WHERE tt.name IS NOT NULL) AS tags
  FROM tasks t
  LEFT JOIN users u ON u.id = t.user_id
  LEFT JOIN projects p ON p.id = t.project_id
  LEFT JOIN subtasks st ON st.task_id = t.id AND st.status != 'deleted'
  LEFT JOIN task_tags tt ON tt.task_id = t.id
  WHERE
    t.created_by = user_id
    AND t.description_embedding_v4 IS NOT NULL
    AND t.status != 'deleted'
    AND (include_completed OR t.status != 'done')
    AND (filter_project_id IS NULL OR t.project_id = filter_project_id)
    AND (1 - (t.description_embedding_v4 <=> query_embedding)) >= match_threshold
  GROUP BY t.id, t.name, t.description, t.status, t.priority, t.solution,
           t.user_id, u.full_name, u.avatar_url, t.project_id, p.name,
           t.created_at, t.completed_at, t.description_embedding_v4
  ORDER BY t.description_embedding_v4 <=> query_embedding ASC
  LIMIT match_count;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION search_similar_tasks_v4 IS '基于 1024D 向量的任务相似度搜索，返回相似历史任务及其解决方案';

-- 4. 创建负责人推荐函数（基于历史表现）
CREATE OR REPLACE FUNCTION recommend_task_assignees_v4(
  query_embedding vector(1024),
  user_id UUID,
  match_count INTEGER DEFAULT 10,
  filter_project_id UUID DEFAULT NULL,
  analysis_pool_size INTEGER DEFAULT 100
)
RETURNS TABLE (
  assignee_id UUID,
  name TEXT,
  email TEXT,
  avatar_url TEXT,
  relevance_score NUMERIC,
  similar_tasks_completed INTEGER,
  avg_completion_time_days NUMERIC,
  success_rate NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  WITH similar_tasks AS (
    -- 查找相似的历史任务
    SELECT
      t.id AS task_id,
      t.user_id AS assignee_id,
      ROUND((1 - (t.description_embedding_v4 <=> query_embedding))::DECIMAL, 3) AS similarity,
      CASE
        WHEN t.completed_at IS NOT NULL AND t.created_at IS NOT NULL
        THEN EXTRACT(EPOCH FROM (t.completed_at - t.created_at)) / 86400.0  -- 转换为天
        ELSE NULL
      END AS completion_time_days,
      CASE
        WHEN t.status = 'done' THEN 1
        ELSE 0
      END AS is_completed
    FROM tasks t
    WHERE
      t.created_by = recommend_task_assignees_v4.user_id
      AND t.description_embedding_v4 IS NOT NULL
      AND t.status != 'deleted'
      AND t.user_id IS NOT NULL
      AND (filter_project_id IS NULL OR t.project_id = filter_project_id)
      AND (1 - (t.description_embedding_v4 <=> query_embedding)) >= 0.65  -- 最低相似度要求
    ORDER BY t.description_embedding_v4 <=> query_embedding ASC
    LIMIT recommend_task_assignees_v4.analysis_pool_size  -- 可配置的分析池大小
  ),
  assignee_stats AS (
    -- 计算每个负责人的统计数据
    SELECT
      st.assignee_id,
      COUNT(*) AS similar_tasks_completed,
      AVG(st.completion_time_days) FILTER (WHERE st.completion_time_days IS NOT NULL) AS avg_completion_time_days,
      AVG(st.is_completed) AS success_rate,
      AVG(st.similarity) AS avg_similarity  -- 平均相似度作为相关性评分
    FROM similar_tasks st
    WHERE st.assignee_id IS NOT NULL
    GROUP BY st.assignee_id
    HAVING COUNT(*) >= 1  -- 至少完成过1个相似任务
  )
  SELECT
    u.id AS assignee_id,
    u.full_name AS name,
    u.email,
    u.avatar_url,
    ROUND(
      (
        -- 综合评分：相似度 * 0.5 + 成功率 * 0.3 + 完成效率 * 0.2
        (ast.avg_similarity * 0.5) +
        (ast.success_rate * 0.3) +
        (CASE
          WHEN ast.avg_completion_time_days <= 3 THEN 0.2
          WHEN ast.avg_completion_time_days <= 7 THEN 0.15
          WHEN ast.avg_completion_time_days <= 14 THEN 0.1
          ELSE 0.05
        END)
      )::NUMERIC,
      3
    ) AS relevance_score,
    ast.similar_tasks_completed::INTEGER,
    ROUND(ast.avg_completion_time_days::NUMERIC, 1) AS avg_completion_time_days,
    ROUND(ast.success_rate::NUMERIC, 2) AS success_rate
  FROM assignee_stats ast
  JOIN users u ON u.id = ast.assignee_id
  ORDER BY relevance_score DESC
  LIMIT recommend_task_assignees_v4.match_count;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION recommend_task_assignees_v4 IS '基于历史任务表现推荐合适的负责人，综合考虑相似度、成功率和完成效率';

-- 5. 创建任务 embedding 统计视图
CREATE OR REPLACE VIEW task_embedding_stats AS
SELECT
  COUNT(*) AS total_tasks,
  COUNT(description_embedding_v4) AS tasks_with_embedding,
  ROUND(
    (COUNT(description_embedding_v4)::DECIMAL / NULLIF(COUNT(*), 0)) * 100,
    2
  ) AS embedding_coverage_percent,
  COUNT(*) FILTER (
    WHERE embedding_generated_at > NOW() - INTERVAL '7 days'
  ) AS recently_generated,
  COUNT(*) FILTER (
    WHERE description_embedding_v4 IS NULL
    AND status NOT IN ('deleted', 'archived')
    AND description IS NOT NULL
    AND LENGTH(description) > 10
  ) AS needs_embedding,
  COUNT(*) FILTER (
    WHERE description_embedding_v4 IS NOT NULL
    AND status = 'done'
  ) AS completed_with_embedding
FROM tasks
WHERE status != 'deleted';

COMMENT ON VIEW task_embedding_stats IS '任务 embedding 覆盖率统计，包括已完成任务的 embedding 数量';

-- 6. 创建 embedding 更新触发器（自动标记需要更新）
CREATE OR REPLACE FUNCTION mark_task_embedding_outdated()
RETURNS TRIGGER AS $$
BEGIN
  -- 直接清除 embedding（触发器 WHEN 条件已经确保只在需要时执行）
  NEW.description_embedding_v4 = NULL;
  NEW.embedding_generated_at = NULL;
  NEW.embedding_hash = NULL;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 创建触发器（如果不存在）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trigger_mark_task_embedding_outdated'
  ) THEN
    CREATE TRIGGER trigger_mark_task_embedding_outdated
    BEFORE UPDATE ON tasks
    FOR EACH ROW
    WHEN (OLD.name IS DISTINCT FROM NEW.name OR OLD.description IS DISTINCT FROM NEW.description)
    EXECUTE FUNCTION mark_task_embedding_outdated();
  END IF;
END $$;

-- 7. 添加索引以优化查询性能

-- 先创建快速的 B-tree 索引
CREATE INDEX IF NOT EXISTS idx_tasks_created_by_status
ON tasks (created_by, status)
WHERE status != 'deleted';

CREATE INDEX IF NOT EXISTS idx_tasks_user_id_status
ON tasks (user_id, status)
WHERE user_id IS NOT NULL AND status != 'deleted';

CREATE INDEX IF NOT EXISTS idx_tasks_project_id_status
ON tasks (project_id, status)
WHERE status != 'deleted';

-- 添加支持统计视图的索引
CREATE INDEX IF NOT EXISTS idx_tasks_embedding_generated_at
ON tasks (embedding_generated_at)
WHERE embedding_generated_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_needs_embedding
ON tasks (status, description)
WHERE description_embedding_v4 IS NULL
  AND status NOT IN ('deleted', 'archived')
  AND description IS NOT NULL;

-- 最后创建耗时的 HNSW 向量索引（优化参数：针对 1024 维向量）
CREATE INDEX IF NOT EXISTS idx_tasks_embedding_v4_hnsw
ON tasks
USING hnsw (description_embedding_v4 vector_cosine_ops)
WITH (m = 32, ef_construction = 200);

-- 8. 验证安装
DO $$
DECLARE
  embedding_column_exists BOOLEAN;
  search_function_exists BOOLEAN;
  recommend_function_exists BOOLEAN;
  trigger_exists BOOLEAN;
  index_exists BOOLEAN;
BEGIN
  -- 检查列
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'description_embedding_v4'
  ) INTO embedding_column_exists;

  -- 检查搜索函数
  SELECT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'search_similar_tasks_v4'
  ) INTO search_function_exists;

  -- 检查推荐函数
  SELECT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'recommend_task_assignees_v4'
  ) INTO recommend_function_exists;

  -- 检查触发器
  SELECT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trigger_mark_task_embedding_outdated'
  ) INTO trigger_exists;

  -- 检查索引
  SELECT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE tablename = 'tasks' AND indexname = 'idx_tasks_embedding_v4_hnsw'
  ) INTO index_exists;

  -- 验证结果
  IF NOT embedding_column_exists THEN
    RAISE EXCEPTION '❌ description_embedding_v4 column not created';
  END IF;

  IF NOT search_function_exists THEN
    RAISE EXCEPTION '❌ search_similar_tasks_v4 function not created';
  END IF;

  IF NOT recommend_function_exists THEN
    RAISE EXCEPTION '❌ recommend_task_assignees_v4 function not created';
  END IF;

  IF NOT trigger_exists THEN
    RAISE EXCEPTION '❌ trigger_mark_task_embedding_outdated not created';
  END IF;

  IF NOT index_exists THEN
    RAISE EXCEPTION '❌ idx_tasks_embedding_v4_hnsw index not created';
  END IF;

  RAISE NOTICE '✅ 任务推荐数据库函数安装成功！';
  RAISE NOTICE '';
  RAISE NOTICE '📦 安装的组件：';
  RAISE NOTICE '  ✓ Column: description_embedding_v4 (vector(1024))';
  RAISE NOTICE '  ✓ Column: embedding_generated_at (TIMESTAMP)';
  RAISE NOTICE '  ✓ Column: embedding_hash (VARCHAR(64))';
  RAISE NOTICE '';
  RAISE NOTICE '🔍 搜索函数：';
  RAISE NOTICE '  ✓ search_similar_tasks_v4() - 查找相似任务';
  RAISE NOTICE '  ✓ recommend_task_assignees_v4() - 推荐负责人';
  RAISE NOTICE '';
  RAISE NOTICE '📊 统计视图：';
  RAISE NOTICE '  ✓ task_embedding_stats - Embedding 覆盖率统计';
  RAISE NOTICE '';
  RAISE NOTICE '🔄 触发器：';
  RAISE NOTICE '  ✓ trigger_mark_task_embedding_outdated - 自动失效过期 embedding';
  RAISE NOTICE '';
  RAISE NOTICE '⚡ 索引：';
  RAISE NOTICE '  ✓ idx_tasks_embedding_v4_hnsw - HNSW 向量索引';
  RAISE NOTICE '  ✓ idx_tasks_created_by_status - 用户状态复合索引';
  RAISE NOTICE '  ✓ idx_tasks_user_id_status - 负责人状态组合索引';
  RAISE NOTICE '  ✓ idx_tasks_project_id_status - 项目状态复合索引';
  RAISE NOTICE '';
  RAISE NOTICE '📊 查看统计: SELECT * FROM task_embedding_stats;';
  RAISE NOTICE '';
  RAISE NOTICE '🧪 测试查询示例：';
  RAISE NOTICE '  -- 搜索相似任务';
  RAISE NOTICE '  SELECT * FROM search_similar_tasks_v4(';
  RAISE NOTICE '    ''[0.1, 0.2, ...]''::vector(1024),  -- query_embedding';
  RAISE NOTICE '    ''user_id''::UUID,';
  RAISE NOTICE '    0.60,  -- match_threshold';
  RAISE NOTICE '    5      -- match_count';
  RAISE NOTICE '  );';
  RAISE NOTICE '';
  RAISE NOTICE '  -- 推荐负责人';
  RAISE NOTICE '  SELECT * FROM recommend_task_assignees_v4(';
  RAISE NOTICE '    ''[0.1, 0.2, ...]''::vector(1024),  -- query_embedding';
  RAISE NOTICE '    ''user_id''::UUID,';
  RAISE NOTICE '    10     -- match_count';
  RAISE NOTICE '  );';
END $$;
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
        t.user_id AS assignee_id,
        u.display_name AS assignee_name,
        t.created_at,
        t.due_date,
        t.tags
    FROM tasks t
    LEFT JOIN projects p ON t.project_id = p.id
    LEFT JOIN auth.users u ON t.user_id = u.id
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
ON notebooks (created_by, content)
WHERE content_embedding_v4 IS NULL
  AND is_archived = FALSE
  AND is_template = FALSE
  AND content IS NOT NULL;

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
/**
 * 推荐反馈系统
 *
 * 功能：
 * 1. 记录用户对推荐结果的反馈（👍采纳 📖参考 ❌无关）
 * 2. 实时权重调整逻辑
 * 3. 反馈统计仪表板
 * 4. 推荐质量分析
 *
 * 使用场景：
 * - 用户点击推荐项上的反馈按钮
 * - 系统根据反馈调整推荐算法权重
 * - 管理员查看推荐系统质量指标
 *
 * Created: 2025-10-11
 */

-- ============================================================================
-- 表 1: 推荐反馈记录
-- ============================================================================

CREATE TABLE IF NOT EXISTS recommendation_feedbacks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- 用户信息
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- 推荐类型和实体
    recommendation_type VARCHAR(20) NOT NULL CHECK (
        recommendation_type IN ('project', 'task', 'notebook')
    ),
    source_entity_type VARCHAR(20) NOT NULL CHECK (
        source_entity_type IN ('project', 'task', 'notebook')
    ),
    source_entity_id UUID NOT NULL,
    recommended_entity_id UUID NOT NULL,

    -- 相似度分数（推荐时的分数）
    similarity_score NUMERIC(5, 4) NOT NULL CHECK (
        similarity_score >= 0 AND similarity_score <= 1
    ),

    -- 反馈类型
    feedback_type VARCHAR(10) NOT NULL CHECK (
        feedback_type IN ('accepted', 'referenced', 'rejected')
    ),
    -- accepted: 👍 采纳（用户点击并使用了推荐）
    -- referenced: 📖 参考（用户查看了但没有直接使用）
    -- rejected: ❌ 无关（用户认为推荐不相关）

    -- 反馈元数据
    feedback_context JSONB DEFAULT '{}'::jsonb,
    -- 可选字段：点击位置、推荐排名、用户操作等

    -- 时间戳
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- 约束：每个用户对每个推荐项只能反馈一次
    UNIQUE(user_id, source_entity_id, recommended_entity_id, recommendation_type)
);

-- ============================================================================
-- 表 2: 推荐质量指标（每小时聚合）
-- ============================================================================

CREATE TABLE IF NOT EXISTS recommendation_quality_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- 时间窗口
    time_bucket TIMESTAMP WITH TIME ZONE NOT NULL,
    -- 按小时聚合：YYYY-MM-DD HH:00:00

    -- 推荐类型
    recommendation_type VARCHAR(20) NOT NULL CHECK (
        recommendation_type IN ('project', 'task', 'notebook')
    ),

    -- 统计指标
    total_recommendations INTEGER DEFAULT 0,
    total_feedbacks INTEGER DEFAULT 0,
    accepted_count INTEGER DEFAULT 0,
    referenced_count INTEGER DEFAULT 0,
    rejected_count INTEGER DEFAULT 0,

    -- 质量指标
    acceptance_rate NUMERIC(5, 4) DEFAULT 0,
    -- 采纳率 = accepted_count / total_feedbacks
    reference_rate NUMERIC(5, 4) DEFAULT 0,
    -- 参考率 = referenced_count / total_feedbacks
    rejection_rate NUMERIC(5, 4) DEFAULT 0,
    -- 拒绝率 = rejected_count / total_feedbacks
    avg_similarity_score NUMERIC(5, 4) DEFAULT 0,
    -- 平均相似度分数

    -- 更新时间
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- 唯一约束：每个小时每种推荐类型一条记录
    UNIQUE(time_bucket, recommendation_type)
);

-- ============================================================================
-- 索引优化
-- ============================================================================

-- 反馈记录索引
CREATE INDEX IF NOT EXISTS idx_feedbacks_user_id
ON recommendation_feedbacks(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedbacks_recommendation_type
ON recommendation_feedbacks(recommendation_type, feedback_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedbacks_source_entity
ON recommendation_feedbacks(source_entity_type, source_entity_id);

CREATE INDEX IF NOT EXISTS idx_feedbacks_recommended_entity
ON recommendation_feedbacks(recommended_entity_id);

-- 质量指标索引
CREATE INDEX IF NOT EXISTS idx_quality_metrics_time_bucket
ON recommendation_quality_metrics(time_bucket DESC, recommendation_type);

-- ============================================================================
-- 函数 1: 记录反馈
-- ============================================================================

/**
 * record_recommendation_feedback()
 *
 * 功能：记录用户对推荐的反馈
 * 调用时机：用户点击反馈按钮时
 *
 * 参数：
 * - p_user_id: 用户ID
 * - p_recommendation_type: 推荐类型 (project/task/notebook)
 * - p_source_entity_type: 来源实体类型
 * - p_source_entity_id: 来源实体ID
 * - p_recommended_entity_id: 推荐实体ID
 * - p_similarity_score: 相似度分数
 * - p_feedback_type: 反馈类型 (accepted/referenced/rejected)
 * - p_feedback_context: 反馈上下文（可选）
 *
 * 返回：反馈记录ID
 */
CREATE OR REPLACE FUNCTION record_recommendation_feedback(
    p_user_id UUID,
    p_recommendation_type VARCHAR,
    p_source_entity_type VARCHAR,
    p_source_entity_id UUID,
    p_recommended_entity_id UUID,
    p_similarity_score NUMERIC,
    p_feedback_type VARCHAR,
    p_feedback_context JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
    v_feedback_id UUID;
BEGIN
    -- 插入或更新反馈记录
    INSERT INTO recommendation_feedbacks (
        user_id,
        recommendation_type,
        source_entity_type,
        source_entity_id,
        recommended_entity_id,
        similarity_score,
        feedback_type,
        feedback_context
    ) VALUES (
        p_user_id,
        p_recommendation_type,
        p_source_entity_type,
        p_source_entity_id,
        p_recommended_entity_id,
        p_similarity_score,
        p_feedback_type,
        p_feedback_context
    )
    ON CONFLICT (user_id, source_entity_id, recommended_entity_id, recommendation_type)
    DO UPDATE SET
        feedback_type = EXCLUDED.feedback_type,
        similarity_score = EXCLUDED.similarity_score,
        feedback_context = EXCLUDED.feedback_context,
        created_at = NOW()
    RETURNING id INTO v_feedback_id;

    -- 触发质量指标更新（异步）
    PERFORM update_recommendation_quality_metrics(
        p_recommendation_type,
        date_trunc('hour', NOW())
    );

    RETURN v_feedback_id;
END;
$$;

-- ============================================================================
-- 函数 2: 更新推荐质量指标
-- ============================================================================

/**
 * update_recommendation_quality_metrics()
 *
 * 功能：更新指定时间窗口的推荐质量指标
 * 调用时机：每次记录反馈后自动调用
 * 并发控制：使用 advisory lock 防止并发更新冲突
 *
 * 参数：
 * - p_recommendation_type: 推荐类型
 * - p_time_bucket: 时间窗口（小时级别）
 */
CREATE OR REPLACE FUNCTION update_recommendation_quality_metrics(
    p_recommendation_type VARCHAR,
    p_time_bucket TIMESTAMP WITH TIME ZONE
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    v_lock_key BIGINT;
    v_total_feedbacks INTEGER;
    v_accepted_count INTEGER;
    v_referenced_count INTEGER;
    v_rejected_count INTEGER;
    v_avg_similarity NUMERIC;
BEGIN
    -- 生成唯一的锁键（基于推荐类型和时间窗口）
    v_lock_key := hashtext(p_recommendation_type || p_time_bucket::text);

    -- 获取 advisory lock（防止并发更新冲突）
    PERFORM pg_advisory_lock(v_lock_key);

    BEGIN
        -- 统计该时间窗口的反馈数据
        SELECT
            COUNT(*),
            COUNT(*) FILTER (WHERE feedback_type = 'accepted'),
            COUNT(*) FILTER (WHERE feedback_type = 'referenced'),
            COUNT(*) FILTER (WHERE feedback_type = 'rejected'),
            AVG(similarity_score)
        INTO
            v_total_feedbacks,
            v_accepted_count,
            v_referenced_count,
            v_rejected_count,
            v_avg_similarity
        FROM recommendation_feedbacks
        WHERE
            recommendation_type = p_recommendation_type
            AND created_at >= p_time_bucket
            AND created_at < p_time_bucket + INTERVAL '1 hour';

        -- 插入或更新质量指标
        INSERT INTO recommendation_quality_metrics (
            time_bucket,
            recommendation_type,
            total_recommendations,
            total_feedbacks,
            accepted_count,
            referenced_count,
            rejected_count,
            acceptance_rate,
            reference_rate,
            rejection_rate,
            avg_similarity_score
        ) VALUES (
            p_time_bucket,
            p_recommendation_type,
            v_total_feedbacks, -- 注意：这里等于 total_feedbacks（简化）
            v_total_feedbacks,
            v_accepted_count,
            v_referenced_count,
            v_rejected_count,
            CASE WHEN v_total_feedbacks > 0 THEN v_accepted_count::NUMERIC / v_total_feedbacks ELSE 0 END,
            CASE WHEN v_total_feedbacks > 0 THEN v_referenced_count::NUMERIC / v_total_feedbacks ELSE 0 END,
            CASE WHEN v_total_feedbacks > 0 THEN v_rejected_count::NUMERIC / v_total_feedbacks ELSE 0 END,
            COALESCE(v_avg_similarity, 0)
        )
        ON CONFLICT (time_bucket, recommendation_type)
        DO UPDATE SET
            total_feedbacks = EXCLUDED.total_feedbacks,
            accepted_count = EXCLUDED.accepted_count,
            referenced_count = EXCLUDED.referenced_count,
            rejected_count = EXCLUDED.rejected_count,
            acceptance_rate = EXCLUDED.acceptance_rate,
            reference_rate = EXCLUDED.reference_rate,
            rejection_rate = EXCLUDED.rejection_rate,
            avg_similarity_score = EXCLUDED.avg_similarity_score,
            updated_at = NOW();
    EXCEPTION
        WHEN OTHERS THEN
            -- 释放锁并重新抛出异常
            PERFORM pg_advisory_unlock(v_lock_key);
            RAISE;
    END;

    -- 释放 advisory lock
    PERFORM pg_advisory_unlock(v_lock_key);
END;
$$;

-- ============================================================================
-- 函数 3: 获取推荐质量报告
-- ============================================================================

/**
 * get_recommendation_quality_report()
 *
 * 功能：获取指定时间范围的推荐质量报告
 *
 * 参数：
 * - p_start_time: 开始时间
 * - p_end_time: 结束时间
 * - p_recommendation_type: 推荐类型（可选，NULL 表示全部）
 *
 * 返回：质量报告数据
 */
CREATE OR REPLACE FUNCTION get_recommendation_quality_report(
    p_start_time TIMESTAMP WITH TIME ZONE,
    p_end_time TIMESTAMP WITH TIME ZONE,
    p_recommendation_type VARCHAR DEFAULT NULL
)
RETURNS TABLE (
    recommendation_type VARCHAR,
    total_recommendations BIGINT,
    total_feedbacks BIGINT,
    accepted_count BIGINT,
    referenced_count BIGINT,
    rejected_count BIGINT,
    acceptance_rate NUMERIC,
    reference_rate NUMERIC,
    rejection_rate NUMERIC,
    avg_similarity_score NUMERIC
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT
        m.recommendation_type,
        SUM(m.total_recommendations)::BIGINT,
        SUM(m.total_feedbacks)::BIGINT,
        SUM(m.accepted_count)::BIGINT,
        SUM(m.referenced_count)::BIGINT,
        SUM(m.rejected_count)::BIGINT,
        CASE
            WHEN SUM(m.total_feedbacks) > 0
            THEN (SUM(m.accepted_count)::NUMERIC / SUM(m.total_feedbacks))
            ELSE 0
        END AS acceptance_rate,
        CASE
            WHEN SUM(m.total_feedbacks) > 0
            THEN (SUM(m.referenced_count)::NUMERIC / SUM(m.total_feedbacks))
            ELSE 0
        END AS reference_rate,
        CASE
            WHEN SUM(m.total_feedbacks) > 0
            THEN (SUM(m.rejected_count)::NUMERIC / SUM(m.total_feedbacks))
            ELSE 0
        END AS rejection_rate,
        AVG(m.avg_similarity_score) AS avg_similarity_score
    FROM recommendation_quality_metrics m
    WHERE
        m.time_bucket >= p_start_time
        AND m.time_bucket < p_end_time
        AND (p_recommendation_type IS NULL OR m.recommendation_type = p_recommendation_type)
    GROUP BY m.recommendation_type
    ORDER BY m.recommendation_type;
END;
$$;

-- ============================================================================
-- 函数 4: 获取用户反馈历史
-- ============================================================================

/**
 * get_user_feedback_history()
 *
 * 功能：获取用户的反馈历史
 *
 * 参数：
 * - p_user_id: 用户ID
 * - p_limit: 返回数量限制
 * - p_offset: 偏移量（分页）
 *
 * 返回：用户反馈历史列表
 */
CREATE OR REPLACE FUNCTION get_user_feedback_history(
    p_user_id UUID,
    p_limit INTEGER DEFAULT 50,
    p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
    id UUID,
    recommendation_type VARCHAR,
    source_entity_type VARCHAR,
    source_entity_id UUID,
    recommended_entity_id UUID,
    similarity_score NUMERIC,
    feedback_type VARCHAR,
    created_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT
        f.id,
        f.recommendation_type,
        f.source_entity_type,
        f.source_entity_id,
        f.recommended_entity_id,
        f.similarity_score,
        f.feedback_type,
        f.created_at
    FROM recommendation_feedbacks f
    WHERE f.user_id = p_user_id
    ORDER BY f.created_at DESC
    LIMIT p_limit
    OFFSET p_offset;
END;
$$;

-- ============================================================================
-- 统计视图：实时推荐质量仪表板
-- ============================================================================

CREATE OR REPLACE VIEW recommendation_quality_dashboard AS
SELECT
    recommendation_type,
    COUNT(*) AS total_feedbacks,
    COUNT(*) FILTER (WHERE feedback_type = 'accepted') AS accepted_count,
    COUNT(*) FILTER (WHERE feedback_type = 'referenced') AS referenced_count,
    COUNT(*) FILTER (WHERE feedback_type = 'rejected') AS rejected_count,
    ROUND(
        COUNT(*) FILTER (WHERE feedback_type = 'accepted')::NUMERIC /
        NULLIF(COUNT(*), 0) * 100,
        2
    ) AS acceptance_rate_percent,
    ROUND(
        COUNT(*) FILTER (WHERE feedback_type = 'referenced')::NUMERIC /
        NULLIF(COUNT(*), 0) * 100,
        2
    ) AS reference_rate_percent,
    ROUND(
        COUNT(*) FILTER (WHERE feedback_type = 'rejected')::NUMERIC /
        NULLIF(COUNT(*), 0) * 100,
        2
    ) AS rejection_rate_percent,
    ROUND(AVG(similarity_score), 4) AS avg_similarity_score,
    -- 最近 24 小时的指标
    COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours') AS feedbacks_24h,
    ROUND(
        COUNT(*) FILTER (WHERE feedback_type = 'accepted' AND created_at > NOW() - INTERVAL '24 hours')::NUMERIC /
        NULLIF(COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours'), 0) * 100,
        2
    ) AS acceptance_rate_24h_percent
FROM recommendation_feedbacks
GROUP BY recommendation_type;

-- ============================================================================
-- RLS 策略
-- ============================================================================

-- 启用 RLS
ALTER TABLE recommendation_feedbacks ENABLE ROW LEVEL SECURITY;
ALTER TABLE recommendation_quality_metrics ENABLE ROW LEVEL SECURITY;

-- 用户只能查看和创建自己的反馈
CREATE POLICY "Users can view their own feedbacks"
ON recommendation_feedbacks FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own feedbacks"
ON recommendation_feedbacks FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own feedbacks"
ON recommendation_feedbacks FOR UPDATE
USING (auth.uid() = user_id);

-- 所有用户可以查看质量指标（聚合数据）
CREATE POLICY "All authenticated users can view quality metrics"
ON recommendation_quality_metrics FOR SELECT
USING (auth.role() = 'authenticated');

-- ============================================================================
-- 注释说明
-- ============================================================================

COMMENT ON TABLE recommendation_feedbacks IS '
推荐反馈记录表
- 记录用户对推荐结果的反馈
- 支持三种反馈类型：采纳、参考、拒绝
- 每个用户对每个推荐项只能反馈一次
';

COMMENT ON TABLE recommendation_quality_metrics IS '
推荐质量指标表（按小时聚合）
- 用于监控推荐系统质量
- 支持按推荐类型分组统计
- 每小时自动更新一次
';

COMMENT ON FUNCTION record_recommendation_feedback IS '
记录用户反馈并触发质量指标更新
- 支持插入或更新（防止重复反馈）
- 自动触发质量指标计算
';

COMMENT ON FUNCTION get_recommendation_quality_report IS '
获取指定时间范围的推荐质量报告
- 支持按推荐类型过滤
- 返回聚合统计数据
';

COMMENT ON VIEW recommendation_quality_dashboard IS '
实时推荐质量仪表板
- 展示各推荐类型的质量指标
- 包含 24 小时内的实时指标
- 用于监控推荐系统表现
';

-- ============================================================================
-- 完成标记
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE '✅ 推荐反馈系统数据库创建完成';
    RAISE NOTICE '📋 表列表:';
    RAISE NOTICE '  1. recommendation_feedbacks - 反馈记录表';
    RAISE NOTICE '  2. recommendation_quality_metrics - 质量指标表';
    RAISE NOTICE '🔧 函数列表:';
    RAISE NOTICE '  1. record_recommendation_feedback() - 记录反馈';
    RAISE NOTICE '  2. update_recommendation_quality_metrics() - 更新质量指标';
    RAISE NOTICE '  3. get_recommendation_quality_report() - 获取质量报告';
    RAISE NOTICE '  4. get_user_feedback_history() - 获取用户反馈历史';
    RAISE NOTICE '📊 视图: recommendation_quality_dashboard';
    RAISE NOTICE '🔒 RLS 策略已启用';
END $$;


-- ============================================================================
-- 完成标记
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE '✅ 推荐系统迁移执行完成！';
    RAISE NOTICE '📊 验证结果：';
    RAISE NOTICE '  - 检查函数: SELECT routine_name FROM information_schema.routines WHERE routine_name LIKE ''%recommendation%'';';
    RAISE NOTICE '  - 检查表: SELECT table_name FROM information_schema.tables WHERE table_name LIKE ''%recommendation%'';';
    RAISE NOTICE '  - 检查索引: SELECT indexname FROM pg_indexes WHERE indexname LIKE ''%embedding%hnsw%'';';
END $$;
