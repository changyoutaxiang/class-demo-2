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
