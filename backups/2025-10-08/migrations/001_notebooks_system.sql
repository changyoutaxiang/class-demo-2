-- 记事本系统数据库迁移
-- Phase 1: 核心记事本功能
-- Created: 2025-01-21

-- 1. 记事本主表
CREATE TABLE IF NOT EXISTS notebooks (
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

-- 2. 记事本版本历史表
CREATE TABLE IF NOT EXISTS notebook_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notebook_id UUID REFERENCES notebooks(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    title VARCHAR(200) NOT NULL,
    content TEXT,
    change_summary TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE(notebook_id, version)
);

-- 3. 记事本模板表
CREATE TABLE IF NOT EXISTS notebook_templates (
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

-- 4. 创建索引优化查询性能
CREATE INDEX IF NOT EXISTS idx_notebooks_project_id ON notebooks(project_id);
CREATE INDEX IF NOT EXISTS idx_notebooks_task_id ON notebooks(task_id);
CREATE INDEX IF NOT EXISTS idx_notebooks_type ON notebooks(type);
CREATE INDEX IF NOT EXISTS idx_notebooks_tags ON notebooks USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_notebooks_content_search ON notebooks USING GIN (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(content, '')));

-- 5. 创建触发器更新updated_at
CREATE OR REPLACE FUNCTION update_notebook_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_notebooks_updated_at
    BEFORE UPDATE ON notebooks
    FOR EACH ROW
    EXECUTE FUNCTION update_notebook_updated_at();

-- 6. 插入默认模板
INSERT INTO notebook_templates (name, description, type, content, is_system) VALUES
(
    '会议纪要模板',
    '用于记录会议内容的标准模板',
    'meeting',
    '# 会议纪要

## 基本信息
- **会议时间**: {{date}}
- **参会人员**: {{attendees}}
- **会议主题**: {{topic}}

## 议题讨论

### 议题1:
- **讨论内容**:
- **决议**:

### 议题2:
- **讨论内容**:
- **决议**:

## 行动项
| 任务 | 负责人 | 截止日期 | 状态 |
|------|--------|----------|------|
| | | | |

## 下次会议安排
- **时间**:
- **地点**:
- **议题**: ',
    TRUE
),
(
    '技术方案模板',
    '用于记录技术方案设计',
    'technical_spec',
    '# 技术方案

## 需求背景
{{background}}

## 技术目标
-
-

## 方案设计

### 架构设计
```
描述架构设计
```

### 技术选型
| 技术点 | 选择 | 理由 |
|--------|------|------|
| | | |

### 接口设计
```typescript
// 接口定义
```

## 实施计划
1. 第一阶段:
2. 第二阶段:
3. 第三阶段:

## 风险评估
- **风险1**:
  - 影响:
  - 应对:

## 预期效果
- ',
    TRUE
),
(
    '问题解决模板',
    '用于记录问题分析和解决过程',
    'problem_solving',
    '# 问题解决记录

## 问题描述
**问题标题**: {{title}}
**发现时间**: {{date}}
**影响范围**: {{impact}}

## 问题分析

### 现象描述
-

### 根因分析
1.
2.

### 影响评估
- **业务影响**:
- **技术影响**:

## 解决方案

### 短期方案
-

### 长期方案
-

## 实施步骤
1.
2.
3.

## 验证结果
- [ ] 问题已解决
- [ ] 通过测试验证
- [ ] 无副作用

## 经验总结
- ',
    TRUE
),
(
    '项目总结模板',
    '用于项目结束后的总结',
    'lesson',
    '# 项目总结

## 项目概况
- **项目名称**: {{project_name}}
- **项目周期**: {{start_date}} - {{end_date}}
- **项目目标**: {{goals}}

## 完成情况

### 目标达成
- [ ] 目标1:
- [ ] 目标2:
- [ ] 目标3:

### 关键成果
1.
2.
3.

## 经验教训

### 做得好的方面
-
-

### 需要改进的方面
-
-

### 风险与问题
| 问题 | 影响 | 解决方案 | 状态 |
|------|------|----------|------|
| | | | |

## 最佳实践
1.
2.

## 建议与展望
- ',
    TRUE
)
ON CONFLICT DO NOTHING;

-- 7. 添加RLS策略（Row Level Security）
-- 暂时跳过RLS，因为这是个人项目管理系统

-- 8. 添加评论：记录迁移目的
COMMENT ON TABLE notebooks IS '记事本主表，存储项目和任务相关的文档和笔记';
COMMENT ON TABLE notebook_versions IS '记事本版本历史，用于追踪文档变更';
COMMENT ON TABLE notebook_templates IS '记事本模板，提供快速创建文档的模板';