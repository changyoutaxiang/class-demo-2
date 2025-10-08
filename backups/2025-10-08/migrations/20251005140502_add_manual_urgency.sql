-- 添加手动紧急性标记字段到tasks表
-- 用于支持艾森豪威尔矩阵的用户手动紧急性设置

-- 添加manual_urgency字段
ALTER TABLE tasks 
ADD COLUMN IF NOT EXISTS manual_urgency BOOLEAN DEFAULT NULL;

-- 添加字段注释
COMMENT ON COLUMN tasks.manual_urgency IS '用户手动设置的紧急性标记。NULL表示使用自动判断(基于截止日期),TRUE表示紧急,FALSE表示不紧急';

-- 创建索引以优化艾森豪威尔矩阵查询
CREATE INDEX IF NOT EXISTS idx_tasks_manual_urgency ON tasks(manual_urgency) 
WHERE manual_urgency IS NOT NULL;

-- 创建复合索引优化常见查询
CREATE INDEX IF NOT EXISTS idx_tasks_due_date_status ON tasks(due_date, status) 
WHERE due_date IS NOT NULL AND status IN ('todo', 'in_progress', 'blocked');
