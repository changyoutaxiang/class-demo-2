-- 为现有任务添加测试子任务数据
-- 先获取任务ID，然后为每个任务添加一些子任务

-- 为"准备培训材料"任务添加子任务
WITH training_task AS (
    SELECT id FROM tasks WHERE name = '准备培训材料' LIMIT 1
)
INSERT INTO subtasks (task_id, name, description, status, priority, owner, estimated_hours, start_date, due_date, position)
SELECT
    training_task.id,
    subtask_name,
    subtask_description,
    subtask_status,
    subtask_priority,
    subtask_owner,
    estimated_hours,
    start_date::DATE,
    due_date::DATE,
    position
FROM training_task
CROSS JOIN (VALUES
    ('制作PPT模板', '设计培训PPT模板', 'done', 'high', '张三', 4, '2025-01-23', '2025-01-23', 1),
    ('编写第一周PPT', 'LLM基础理论PPT', 'done', 'high', '张三', 8, '2025-01-24', '2025-01-25', 2),
    ('准备代码示例', '准备各章节的代码示例', 'in_progress', 'high', '李四', 12, '2025-01-26', '2025-01-28', 3),
    ('编写练习题', '编写课后练习题', 'todo', 'medium', '张三', 8, '2025-01-29', '2025-01-30', 4),
    ('录制视频教程', '录制补充视频教程', 'planning', 'low', '张三', 8, '2025-01-31', '2025-02-01', 5)
) AS t(subtask_name, subtask_description, subtask_status, subtask_priority, subtask_owner, estimated_hours, start_date, due_date, position)
ON CONFLICT DO NOTHING;

-- 为"规划算法实现"任务添加子任务
WITH planning_task AS (
    SELECT id FROM tasks WHERE name = '规划算法实现' LIMIT 1
)
INSERT INTO subtasks (task_id, name, description, status, priority, owner, estimated_hours, start_date, due_date, position)
SELECT
    planning_task.id,
    subtask_name,
    subtask_description,
    subtask_status,
    subtask_priority,
    subtask_owner,
    estimated_hours,
    start_date::DATE,
    due_date::DATE,
    position
FROM planning_task
CROSS JOIN (VALUES
    ('算法设计', '设计泊车路径规划算法', 'done', 'urgent', '赵六', 16, '2025-01-21', '2025-01-22', 1),
    ('代码实现', '实现核心算法', 'in_progress', 'urgent', '赵六', 24, '2025-01-23', '2025-01-26', 2),
    ('单元测试', '编写单元测试', 'todo', 'high', '赵六', 8, '2025-01-27', '2025-01-28', 3),
    ('算法优化', '优化算法性能', 'planning', 'medium', '钱七', 12, '2025-01-29', '2025-01-31', 4)
) AS t(subtask_name, subtask_description, subtask_status, subtask_priority, subtask_owner, estimated_hours, start_date, due_date, position)
ON CONFLICT DO NOTHING;

-- 为"分解KR指标"任务添加子任务
WITH kr_task AS (
    SELECT id FROM tasks WHERE name = '分解KR指标' LIMIT 1
)
INSERT INTO subtasks (task_id, name, description, status, priority, owner, estimated_hours, start_date, due_date, position)
SELECT
    kr_task.id,
    subtask_name,
    subtask_description,
    subtask_status,
    subtask_priority,
    subtask_owner,
    estimated_hours,
    start_date::DATE,
    due_date::DATE,
    position
FROM kr_task
CROSS JOIN (VALUES
    ('业务KR制定', '制定业务相关的关键结果', 'done', 'urgent', '王五', 4, '2025-01-16', '2025-01-16', 1),
    ('技术KR制定', '制定技术相关的关键结果', 'in_progress', 'urgent', '王五', 4, '2025-01-17', '2025-01-17', 2),
    ('团队KR制定', '制定团队建设相关的关键结果', 'in_progress', 'high', '王五', 4, '2025-01-17', '2025-01-17', 3),
    ('指标量化', '将所有KR进行量化处理', 'todo', 'high', '王五', 4, '2025-01-18', '2025-01-18', 4)
) AS t(subtask_name, subtask_description, subtask_status, subtask_priority, subtask_owner, estimated_hours, start_date, due_date, position)
ON CONFLICT DO NOTHING;

-- 添加一些子任务依赖关系（以"准备培训材料"的子任务为例）
WITH subtask_ids AS (
    SELECT
        s1.id as predecessor_id,
        s2.id as successor_id
    FROM subtasks s1
    JOIN subtasks s2 ON s1.task_id = s2.task_id
    JOIN tasks t ON s1.task_id = t.id
    WHERE t.name = '准备培训材料'
        AND s1.name = '制作PPT模板'
        AND s2.name = '编写第一周PPT'
)
INSERT INTO subtask_dependencies (predecessor_id, successor_id, dependency_type)
SELECT predecessor_id, successor_id, 'finish_to_start'
FROM subtask_ids
ON CONFLICT DO NOTHING;

WITH subtask_ids AS (
    SELECT
        s1.id as predecessor_id,
        s2.id as successor_id
    FROM subtasks s1
    JOIN subtasks s2 ON s1.task_id = s2.task_id
    JOIN tasks t ON s1.task_id = t.id
    WHERE t.name = '准备培训材料'
        AND s1.name = '编写第一周PPT'
        AND s2.name = '准备代码示例'
)
INSERT INTO subtask_dependencies (predecessor_id, successor_id, dependency_type)
SELECT predecessor_id, successor_id, 'finish_to_start'
FROM subtask_ids
ON CONFLICT DO NOTHING;

-- 为算法实现的子任务添加依赖
WITH subtask_ids AS (
    SELECT
        s1.id as predecessor_id,
        s2.id as successor_id
    FROM subtasks s1
    JOIN subtasks s2 ON s1.task_id = s2.task_id
    JOIN tasks t ON s1.task_id = t.id
    WHERE t.name = '规划算法实现'
        AND s1.name = '算法设计'
        AND s2.name = '代码实现'
)
INSERT INTO subtask_dependencies (predecessor_id, successor_id, dependency_type)
SELECT predecessor_id, successor_id, 'finish_to_start'
FROM subtask_ids
ON CONFLICT DO NOTHING;

WITH subtask_ids AS (
    SELECT
        s1.id as predecessor_id,
        s2.id as successor_id
    FROM subtasks s1
    JOIN subtasks s2 ON s1.task_id = s2.task_id
    JOIN tasks t ON s1.task_id = t.id
    WHERE t.name = '规划算法实现'
        AND s1.name = '代码实现'
        AND s2.name = '单元测试'
)
INSERT INTO subtask_dependencies (predecessor_id, successor_id, dependency_type)
SELECT predecessor_id, successor_id, 'finish_to_start'
FROM subtask_ids
ON CONFLICT DO NOTHING;