-- ============================================================================
-- 简化任务负责人实现
-- 创建时间: 2025-10-20
-- 目的: 将复杂的多责任人系统简化为单一负责人字段
-- ============================================================================

-- 1. 验证 users 表存在
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'users') THEN
        RAISE EXCEPTION 'users 表不存在,无法创建外键约束';
    END IF;
END $$;

-- 2. 在 tasks 表添加 assigned_to 字段
ALTER TABLE tasks
ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES users(id) ON DELETE SET NULL;

-- 3. 创建索引优化查询性能
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks(assigned_to);

-- 4. 添加注释
COMMENT ON COLUMN tasks.assigned_to IS '任务负责人 (单一负责人)';

-- 5. 必须先备份 task_assignees 表数据
CREATE TABLE IF NOT EXISTS task_assignees_backup AS
SELECT *, NOW() AS backup_time FROM task_assignees;

COMMENT ON TABLE task_assignees_backup IS '简化前的多负责人数据备份 - 2025-10-20';

-- 6. 迁移 task_assignees 表中的数据到 tasks.assigned_to
-- 策略: 只迁移角色为 'assignee' 的第一个责任人
DO $$
DECLARE
    task_record RECORD;
    discarded_count INTEGER := 0;
    migrated_count INTEGER := 0;
BEGIN
    -- 统计将被丢弃的负责人数量
    SELECT COUNT(*) INTO discarded_count
    FROM task_assignees ta1
    WHERE EXISTS (
        SELECT 1 FROM task_assignees ta2
        WHERE ta1.task_id = ta2.task_id
        AND ta1.role = 'assignee'
        AND ta2.role = 'assignee'
        AND ta1.assigned_at > ta2.assigned_at
    );

    IF discarded_count > 0 THEN
        RAISE NOTICE '警告: 有 % 个额外负责人记录将被丢弃,已备份到 task_assignees_backup 表', discarded_count;
    END IF;

    -- 迁移逻辑
    FOR task_record IN
        SELECT DISTINCT ON (task_id)
            task_id,
            user_id
        FROM task_assignees
        WHERE role = 'assignee'
        ORDER BY task_id, assigned_at ASC
    LOOP
        UPDATE tasks
        SET assigned_to = task_record.user_id
        WHERE id = task_record.task_id;

        migrated_count := migrated_count + 1;
    END LOOP;

    RAISE NOTICE '成功迁移 % 个任务的负责人', migrated_count;
END $$;

-- 6. (可选) 删除 task_assignees 表及相关对象
-- 注意: 先确认迁移成功后再执行此步骤
-- DROP VIEW IF EXISTS task_assignees_view;
-- DROP FUNCTION IF EXISTS get_task_assignees(UUID);
-- DROP FUNCTION IF EXISTS assign_users_to_task(UUID, UUID[], VARCHAR, UUID);
-- DROP TABLE IF EXISTS task_assignees;

-- 7. 创建视图: 任务及其负责人信息
CREATE OR REPLACE VIEW tasks_with_assignee AS
SELECT
    t.id AS task_id,
    t.name AS task_name,
    t.status AS task_status,
    t.priority AS task_priority,
    t.assigned_to AS assignee_id,
    u.name AS assignee_name,
    u.email AS assignee_email,
    u.avatar AS assignee_avatar
FROM tasks t
LEFT JOIN users u ON t.assigned_to = u.id;

COMMENT ON VIEW tasks_with_assignee IS '任务及其负责人视图,方便查询任务的负责人信息';

-- 8. 创建函数: 批量分配任务负责人
CREATE OR REPLACE FUNCTION batch_assign_tasks(
    p_task_ids UUID[],
    p_user_id UUID
)
RETURNS INTEGER AS $$
DECLARE
    affected_rows INTEGER := 0;
BEGIN
    UPDATE tasks
    SET assigned_to = p_user_id,
        updated_at = NOW()
    WHERE id = ANY(p_task_ids);

    GET DIAGNOSTICS affected_rows = ROW_COUNT;
    RETURN affected_rows;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION batch_assign_tasks IS '批量分配任务给指定用户';
