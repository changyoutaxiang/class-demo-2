-- 插入测试数据
-- 先插入一些测试项目

-- AI训战营项目组的项目
INSERT INTO projects (project_group_id, name, description, goals, owner, status, priority, start_date, estimated_end_date, progress_percentage, doc_url)
SELECT
    pg.id,
    'AI训练营第一期',
    '为团队成员提供AI技术培训，包括LLM、Agent开发等内容',
    '让团队成员掌握AI开发技能，能够独立完成AI项目',
    '张三',
    'in_progress',
    'high',
    '2025-01-15',
    '2025-03-15',
    30,
    'https://example.com/ai-training'
FROM project_groups pg
WHERE pg.name = 'AI训战营';

INSERT INTO projects (project_group_id, name, description, goals, owner, status, priority, start_date, estimated_end_date, progress_percentage)
SELECT
    pg.id,
    'AI助手开发实战',
    '开发一个基于GPT的智能助手应用',
    '实战练习AI应用开发',
    '李四',
    'planning',
    'medium',
    '2025-02-01',
    '2025-04-01',
    0
FROM project_groups pg
WHERE pg.name = 'AI训战营';

-- 团队建设项目组的项目
INSERT INTO projects (project_group_id, name, description, goals, owner, status, priority, start_date, estimated_end_date, progress_percentage)
SELECT
    pg.id,
    '团队OKR制定',
    'Q1季度OKR目标制定和分解',
    '明确团队Q1目标和关键结果',
    '王五',
    'in_progress',
    'urgent',
    '2025-01-10',
    '2025-01-25',
    60
FROM project_groups pg
WHERE pg.name = '团队建设';

-- FSD原子场景项目组的项目
INSERT INTO projects (project_group_id, name, description, goals, owner, status, priority, start_date, estimated_end_date, progress_percentage)
SELECT
    pg.id,
    '自动泊车场景开发',
    '实现自动泊车功能的原子场景',
    '完成自动泊车场景的开发和测试',
    '赵六',
    'in_progress',
    'high',
    '2025-01-05',
    '2025-02-28',
    45
FROM project_groups pg
WHERE pg.name = 'FSD原子场景';

-- FSD基建项目组的项目
INSERT INTO projects (project_group_id, name, description, goals, owner, status, priority, start_date, estimated_end_date, progress_percentage)
SELECT
    pg.id,
    '感知算法优化',
    '优化FSD感知算法性能',
    '提升感知准确率到95%以上',
    '钱七',
    'in_progress',
    'high',
    '2025-01-01',
    '2025-03-31',
    25
FROM project_groups pg
WHERE pg.name = 'FSD基建';

-- 日常项目组的项目
INSERT INTO projects (project_group_id, name, description, goals, owner, status, priority, start_date, estimated_end_date, progress_percentage)
SELECT
    pg.id,
    '文档整理',
    '整理和更新项目文档',
    '确保所有项目文档完整且最新',
    '周八',
    'in_progress',
    'low',
    '2025-01-20',
    '2025-02-10',
    10
FROM project_groups pg
WHERE pg.name = '日常项目';

-- 为AI训练营第一期项目插入任务
WITH ai_project AS (
    SELECT id FROM projects WHERE name = 'AI训练营第一期' LIMIT 1
)
INSERT INTO tasks (project_id, name, description, status, priority, owner, estimated_hours, start_date, due_date, position, doc_url)
SELECT
    ai_project.id,
    task_name,
    task_description,
    task_status,
    task_priority,
    task_owner,
    estimated_hours,
    start_date::DATE,
    due_date::DATE,
    position,
    doc_url
FROM ai_project
CROSS JOIN (VALUES
    ('需求分析', '分析培训需求和学员情况', 'done', 'high', '张三', 16, '2025-01-15', '2025-01-18', 1, NULL),
    ('课程大纲设计', '设计培训课程大纲和内容结构', 'done', 'high', '张三', 24, '2025-01-19', '2025-01-22', 2, NULL),
    ('准备培训材料', '准备PPT、代码示例等培训材料', 'in_progress', 'high', '张三', 40, '2025-01-23', '2025-02-01', 3, 'https://example.com/materials'),
    ('环境搭建指南', '编写开发环境搭建指南', 'in_progress', 'medium', '李四', 8, '2025-01-25', '2025-01-27', 4, NULL),
    ('第一周课程', 'LLM基础理论课程', 'todo', 'high', '张三', 16, '2025-02-03', '2025-02-07', 5, NULL),
    ('第二周课程', 'Prompt工程实践', 'todo', 'high', '张三', 16, '2025-02-10', '2025-02-14', 6, NULL),
    ('第三周课程', 'Agent开发入门', 'planning', 'high', '张三', 16, '2025-02-17', '2025-02-21', 7, NULL),
    ('第四周课程', 'RAG系统构建', 'planning', 'high', '李四', 16, '2025-02-24', '2025-02-28', 8, NULL),
    ('实战项目', '学员实战项目指导', 'planning', 'medium', '张三', 32, '2025-03-03', '2025-03-14', 9, NULL),
    ('效果评估', '培训效果评估和总结', 'planning', 'low', '王五', 8, '2025-03-15', '2025-03-15', 10, NULL)
) AS t(task_name, task_description, task_status, task_priority, task_owner, estimated_hours, start_date, due_date, position, doc_url);

-- 为团队OKR制定项目插入任务
WITH okr_project AS (
    SELECT id FROM projects WHERE name = '团队OKR制定' LIMIT 1
)
INSERT INTO tasks (project_id, name, description, status, priority, owner, estimated_hours, start_date, due_date, position)
SELECT
    okr_project.id,
    task_name,
    task_description,
    task_status,
    task_priority,
    task_owner,
    estimated_hours,
    start_date::DATE,
    due_date::DATE,
    position
FROM okr_project
CROSS JOIN (VALUES
    ('收集上季度数据', '收集Q4季度的业绩数据和完成情况', 'done', 'high', '王五', 8, '2025-01-10', '2025-01-12', 1),
    ('制定团队O', '制定团队级别的目标', 'done', 'urgent', '王五', 16, '2025-01-13', '2025-01-15', 2),
    ('分解KR指标', '将目标分解为可衡量的关键结果', 'in_progress', 'urgent', '王五', 16, '2025-01-16', '2025-01-18', 3),
    ('个人OKR对齐', '帮助团队成员制定个人OKR', 'in_progress', 'high', '王五', 24, '2025-01-19', '2025-01-22', 4),
    ('评审和调整', 'OKR评审会议和调整', 'todo', 'high', '王五', 8, '2025-01-23', '2025-01-24', 5),
    ('系统录入', '将OKR录入管理系统', 'todo', 'medium', '李四', 4, '2025-01-25', '2025-01-25', 6)
) AS t(task_name, task_description, task_status, task_priority, task_owner, estimated_hours, start_date, due_date, position);

-- 为自动泊车场景开发项目插入任务
WITH fsd_project AS (
    SELECT id FROM projects WHERE name = '自动泊车场景开发' LIMIT 1
)
INSERT INTO tasks (project_id, name, description, status, priority, owner, estimated_hours, start_date, due_date, position)
SELECT
    fsd_project.id,
    task_name,
    task_description,
    task_status,
    task_priority,
    task_owner,
    estimated_hours,
    start_date::DATE,
    due_date::DATE,
    position
FROM fsd_project
CROSS JOIN (VALUES
    ('场景需求分析', '分析自动泊车场景需求', 'done', 'high', '赵六', 24, '2025-01-05', '2025-01-08', 1),
    ('感知模块开发', '开发泊车场景的感知模块', 'done', 'urgent', '赵六', 80, '2025-01-09', '2025-01-20', 2),
    ('规划算法实现', '实现泊车路径规划算法', 'in_progress', 'urgent', '赵六', 60, '2025-01-21', '2025-01-31', 3),
    ('控制模块开发', '开发车辆控制模块', 'in_progress', 'high', '钱七', 40, '2025-01-25', '2025-02-05', 4),
    ('仿真测试', '在仿真环境中测试', 'todo', 'high', '赵六', 32, '2025-02-06', '2025-02-12', 5),
    ('实车测试', '实车环境测试', 'planning', 'high', '赵六', 40, '2025-02-13', '2025-02-20', 6),
    ('问题修复', '修复测试中发现的问题', 'planning', 'medium', '赵六', 24, '2025-02-21', '2025-02-25', 7),
    ('文档编写', '编写技术文档', 'planning', 'low', '李四', 16, '2025-02-26', '2025-02-28', 8)
) AS t(task_name, task_description, task_status, task_priority, task_owner, estimated_hours, start_date, due_date, position);

-- 添加一些阻塞和搁置的任务
INSERT INTO tasks (project_id, name, description, status, priority, owner, estimated_hours, start_date, due_date, position)
SELECT
    p.id,
    '第三方API集成',
    '集成外部API服务，等待API权限开通',
    'blocked',
    'high',
    '吴九',
    24,
    '2025-01-18'::DATE,
    '2025-01-25'::DATE,
    11
FROM projects p
WHERE p.name = '感知算法优化'
LIMIT 1;

INSERT INTO tasks (project_id, name, description, status, priority, owner, estimated_hours, start_date, due_date, position)
SELECT
    p.id,
    '用户调研',
    '进行用户需求调研，暂时搁置',
    'pending',
    'low',
    '郑十',
    40,
    '2025-02-01'::DATE,
    '2025-02-15'::DATE,
    12
FROM projects p
WHERE p.name = '文档整理'
LIMIT 1;

-- 为一些任务添加子任务（以"准备培训材料"任务为例）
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
) AS t(subtask_name, subtask_description, subtask_status, subtask_priority, subtask_owner, estimated_hours, start_date, due_date, position);