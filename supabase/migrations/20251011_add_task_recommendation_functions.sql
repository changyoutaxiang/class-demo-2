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
    t.assigned_to AS assignee_id,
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
  LEFT JOIN users u ON u.id = t.assigned_to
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
           t.assigned_to, u.full_name, u.avatar_url, t.project_id, p.name,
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
      t.assigned_to AS assignee_id,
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
      AND t.assigned_to IS NOT NULL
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

CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to
ON tasks (assigned_to)
WHERE assigned_to IS NOT NULL AND status != 'deleted';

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
  RAISE NOTICE '  ✓ idx_tasks_assigned_to - 负责人索引';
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
