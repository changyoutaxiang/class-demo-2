-- 记事本主表
CREATE TABLE notebooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    content TEXT,
    content_type VARCHAR(20) DEFAULT 'markdown' CHECK (content_type IN ('markdown', 'html', 'plain')),
    type VARCHAR(30) CHECK (type IN (
        'project_overview', 'meeting', 'decision', 'risk', 'lesson',
        'task_detail', 'problem_solving', 'technical_spec', 'progress_report'
    )),
    tags TEXT[],
    is_template BOOLEAN DEFAULT FALSE,
    template_id UUID REFERENCES notebooks(id),
    version INTEGER DEFAULT 1,
    is_archived BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- 约束：要么属于项目，要么属于任务，不能两者都有或都没有
    CHECK (
        (project_id IS NOT NULL AND task_id IS NULL) OR
        (project_id IS NULL AND task_id IS NOT NULL)
    )
);

-- 记事本版本历史表
CREATE TABLE notebook_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notebook_id UUID REFERENCES notebooks(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    title VARCHAR(200) NOT NULL,
    content TEXT,
    change_summary TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE(notebook_id, version)
);

-- 记事本模板表
CREATE TABLE notebook_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    type VARCHAR(30),
    content TEXT NOT NULL,
    variables JSONB, -- 模板变量定义
    is_system BOOLEAN DEFAULT FALSE,
    usage_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_notebooks_project_id ON notebooks(project_id);
CREATE INDEX idx_notebooks_task_id ON notebooks(task_id);
CREATE INDEX idx_notebooks_type ON notebooks(type);
CREATE INDEX idx_notebooks_tags ON notebooks USING GIN (tags);
CREATE INDEX idx_notebooks_created_at ON notebooks(created_at);
CREATE INDEX idx_notebooks_updated_at ON notebooks(updated_at);

-- 中文全文搜索索引（使用简单的to_tsvector）
CREATE INDEX idx_notebooks_content_search ON notebooks
USING GIN (to_tsvector('simple', COALESCE(title, '') || ' ' || COALESCE(content, '')));

-- 创建触发器自动更新updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_notebooks_updated_at
    BEFORE UPDATE ON notebooks
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 添加一些默认的系统模板
INSERT INTO notebook_templates (name, description, type, content, is_system) VALUES
('会议纪要', '用于记录会议内容和决策', 'meeting', '# 会议纪要

## 会议信息
- **日期**：{{date}}
- **时间**：{{time}}
- **参会人员**：{{attendees}}
- **会议主题**：{{subject}}

## 会议议程
1. {{agenda_item_1}}
2. {{agenda_item_2}}

## 讨论内容

### 议题1
{{discussion_1}}

### 议题2
{{discussion_2}}

## 决策事项
1. {{decision_1}}
2. {{decision_2}}

## 行动计划
| 任务 | 负责人 | 截止日期 |
|------|--------|----------|
| {{task_1}} | {{owner_1}} | {{due_date_1}} |
| {{task_2}} | {{owner_2}} | {{due_date_2}} |

## 下次会议
- **日期**：{{next_date}}
- **议题**：{{next_topics}}', true),

('技术方案', '用于记录技术实现方案', 'technical_spec', '# 技术方案

## 背景与目标
{{background}}

## 技术选型
- **前端框架**：{{frontend}}
- **后端框架**：{{backend}}
- **数据库**：{{database}}
- **其他工具**：{{tools}}

## 系统架构
{{architecture}}

## 实现方案

### 功能模块1
{{module_1}}

### 功能模块2
{{module_2}}

## API设计
```typescript
{{api_design}}
```

## 数据模型
```sql
{{data_model}}
```

## 性能考虑
{{performance}}

## 安全考虑
{{security}}

## 测试策略
{{testing}}

## 部署计划
{{deployment}}', true),

('问题解决记录', '用于记录问题及其解决方案', 'problem_solving', '# 问题解决记录

## 问题描述
**问题标题**：{{problem_title}}
**发现时间**：{{discovered_time}}
**严重程度**：{{severity}}

### 问题详情
{{problem_details}}

### 影响范围
{{impact}}

## 原因分析
{{root_cause}}

## 解决方案

### 临时解决方案
{{temporary_solution}}

### 永久解决方案
{{permanent_solution}}

## 实施步骤
1. {{step_1}}
2. {{step_2}}
3. {{step_3}}

## 验证结果
{{verification}}

## 预防措施
{{prevention}}

## 经验总结
{{lessons_learned}}', true),

('项目概览', '项目整体信息概览', 'project_overview', '# 项目概览

## 项目信息
- **项目名称**：{{project_name}}
- **项目经理**：{{project_manager}}
- **开始日期**：{{start_date}}
- **计划结束日期**：{{end_date}}
- **当前阶段**：{{current_phase}}

## 项目目标
{{objectives}}

## 项目范围
{{scope}}

## 关键里程碑
| 里程碑 | 计划日期 | 状态 |
|--------|----------|------|
| {{milestone_1}} | {{date_1}} | {{status_1}} |
| {{milestone_2}} | {{date_2}} | {{status_2}} |

## 项目团队
{{team_members}}

## 风险与挑战
{{risks}}

## 当前进度
{{current_progress}}

## 下一步计划
{{next_steps}}', true);

-- 创建Row Level Security策略
ALTER TABLE notebooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE notebook_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE notebook_templates ENABLE ROW LEVEL SECURITY;

-- notebooks表的RLS策略
CREATE POLICY "允许所有用户查看notebooks" ON notebooks FOR SELECT USING (true);
CREATE POLICY "允许所有用户创建notebooks" ON notebooks FOR INSERT WITH CHECK (true);
CREATE POLICY "允许所有用户更新notebooks" ON notebooks FOR UPDATE USING (true);
CREATE POLICY "允许所有用户删除notebooks" ON notebooks FOR DELETE USING (true);

-- notebook_versions表的RLS策略
CREATE POLICY "允许所有用户查看notebook_versions" ON notebook_versions FOR SELECT USING (true);
CREATE POLICY "允许所有用户创建notebook_versions" ON notebook_versions FOR INSERT WITH CHECK (true);

-- notebook_templates表的RLS策略
CREATE POLICY "允许所有用户查看notebook_templates" ON notebook_templates FOR SELECT USING (true);
CREATE POLICY "允许所有用户创建非系统模板" ON notebook_templates FOR INSERT WITH CHECK (is_system = false);
CREATE POLICY "允许所有用户更新非系统模板" ON notebook_templates FOR UPDATE USING (is_system = false);
CREATE POLICY "允许所有用户删除非系统模板" ON notebook_templates FOR DELETE USING (is_system = false);