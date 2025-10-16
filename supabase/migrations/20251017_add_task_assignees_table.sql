-- ============================================================================
-- 任务责任人关联表 (支持多责任人)
-- 创建时间: 2025-10-17
-- 目的: 实现任务多责任人功能,替代 tasks.owner 单一字段
-- ============================================================================

-- 1. 创建 task_assignees 表
CREATE TABLE IF NOT EXISTS task_assignees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) DEFAULT 'assignee' CHECK (role IN ('assignee', 'reviewer', 'observer')),
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    assigned_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- 确保同一任务的同一用户不能重复添加
    UNIQUE(task_id, user_id)
);

-- 2. 创建索引优化查询性能
CREATE INDEX idx_task_assignees_task_id ON task_assignees(task_id);
CREATE INDEX idx_task_assignees_user_id ON task_assignees(user_id);
CREATE INDEX idx_task_assignees_role ON task_assignees(role);

-- 3. 添加注释
COMMENT ON TABLE task_assignees IS '任务责任人关联表,支持一个任务分配给多个用户';
COMMENT ON COLUMN task_assignees.role IS '责任人角色: assignee(执行者), reviewer(审核者), observer(观察者)';

-- 4. 迁移现有 tasks.owner 数据到 task_assignees 表
-- 注意: 这是一次性迁移,将现有的单一 owner 转换为多责任人模式
DO $$
DECLARE
    task_record RECORD;
    user_record RECORD;
BEGIN
    -- 遍历所有有 owner 的任务
    FOR task_record IN
        SELECT id, owner
        FROM tasks
        WHERE owner IS NOT NULL AND owner != ''
    LOOP
        -- 尝试根据 owner 字段(邮箱或ID)查找用户
        SELECT id INTO user_record
        FROM users
        WHERE email = task_record.owner OR id::text = task_record.owner
        LIMIT 1;

        -- 如果找到用户,创建关联记录
        IF user_record.id IS NOT NULL THEN
            INSERT INTO task_assignees (task_id, user_id, role)
            VALUES (task_record.id, user_record.id, 'assignee')
            ON CONFLICT (task_id, user_id) DO NOTHING;
        END IF;
    END LOOP;
END $$;

-- 5. (可选) 如果确认迁移完成,可以删除 tasks.owner 字段
-- 注意: 先保留 owner 字段作为备份,后续确认无误后再删除
-- ALTER TABLE tasks DROP COLUMN owner;

-- 6. 创建视图: 任务及其责任人列表
CREATE OR REPLACE VIEW task_assignees_view AS
SELECT
    t.id AS task_id,
    t.name AS task_name,
    t.status AS task_status,
    ta.id AS assignee_id,
    ta.user_id,
    ta.role,
    u.name AS user_name,
    u.email AS user_email,
    u.avatar AS user_avatar,
    ta.assigned_at,
    ta.created_at
FROM tasks t
LEFT JOIN task_assignees ta ON t.id = ta.task_id
LEFT JOIN users u ON ta.user_id = u.id
ORDER BY t.id, ta.role, ta.assigned_at;

COMMENT ON VIEW task_assignees_view IS '任务责任人视图,方便查询任务及其所有责任人';

-- 7. 创建函数: 获取任务的所有责任人
CREATE OR REPLACE FUNCTION get_task_assignees(p_task_id UUID)
RETURNS TABLE (
    user_id UUID,
    user_name VARCHAR,
    user_email VARCHAR,
    user_avatar TEXT,
    role VARCHAR,
    assigned_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        u.id,
        u.name,
        u.email,
        u.avatar,
        ta.role,
        ta.assigned_at
    FROM task_assignees ta
    JOIN users u ON ta.user_id = u.id
    WHERE ta.task_id = p_task_id
    ORDER BY ta.role, ta.assigned_at;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_task_assignees IS '获取指定任务的所有责任人,包含用户详细信息';

-- 8. 创建函数: 批量分配任务责任人
CREATE OR REPLACE FUNCTION assign_users_to_task(
    p_task_id UUID,
    p_user_ids UUID[],
    p_role VARCHAR DEFAULT 'assignee',
    p_assigned_by UUID DEFAULT NULL
)
RETURNS INTEGER AS $$
DECLARE
    affected_rows INTEGER := 0;
    user_id UUID;
BEGIN
    -- 遍历用户ID数组
    FOREACH user_id IN ARRAY p_user_ids
    LOOP
        INSERT INTO task_assignees (task_id, user_id, role, assigned_by)
        VALUES (p_task_id, user_id, p_role, p_assigned_by)
        ON CONFLICT (task_id, user_id)
        DO UPDATE SET role = p_role, assigned_at = NOW()
        RETURNING 1 INTO affected_rows;
    END LOOP;

    RETURN affected_rows;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION assign_users_to_task IS '批量分配用户到任务,支持指定角色';

-- 9. 创建 RLS 策略 (行级安全)
ALTER TABLE task_assignees ENABLE ROW LEVEL SECURITY;

-- 所有用户可以查看任务责任人
CREATE POLICY "Anyone can view task assignees"
    ON task_assignees FOR SELECT
    USING (true);

-- 只有任务所属项目的成员可以管理责任人
CREATE POLICY "Project members can manage task assignees"
    ON task_assignees FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM tasks t
            JOIN project_members pm ON t.project_id = pm.project_id
            WHERE t.id = task_assignees.task_id
            AND pm.user_id = auth.uid()
        )
    );
