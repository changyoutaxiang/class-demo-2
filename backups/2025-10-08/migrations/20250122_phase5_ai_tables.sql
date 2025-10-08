-- ========================================
-- Phase 5: AI功能数据表
-- 智能项目拆解助手和项目问答系统
-- ========================================

-- 1. 项目模板库
CREATE TABLE IF NOT EXISTS project_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,
    category VARCHAR(50) NOT NULL, -- software_development, marketing, product_design等
    keywords TEXT[] DEFAULT '{}', -- 关键词匹配
    typical_structure JSONB NOT NULL, -- 典型任务结构
    common_risks TEXT[] DEFAULT '{}', -- 常见风险
    best_practices TEXT[] DEFAULT '{}', -- 最佳实践
    avg_duration_days INTEGER, -- 平均工期
    success_rate DECIMAL(3,2) DEFAULT 0.80, -- 成功率
    usage_count INTEGER DEFAULT 0, -- 使用次数
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. 用户偏好学习
CREATE TABLE IF NOT EXISTS user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    preference_type VARCHAR(50) NOT NULL, -- task_naming, duration_estimation, priority_setting等
    preference_data JSONB NOT NULL, -- 具体偏好数据
    usage_count INTEGER DEFAULT 0, -- 使用次数
    success_rate DECIMAL(3,2) DEFAULT 0.50, -- 成功率
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. 项目拆解历史
CREATE TABLE IF NOT EXISTS project_decomposition_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    original_description TEXT NOT NULL,
    generated_structure JSONB NOT NULL,
    user_modifications JSONB, -- 用户修改记录
    final_project_id UUID REFERENCES projects(id),
    template_used_id UUID REFERENCES project_templates(id),
    satisfaction_score INTEGER CHECK (satisfaction_score BETWEEN 1 AND 5),
    processing_time INTEGER, -- 处理时间(ms)
    ai_model_used VARCHAR(100), -- 使用的AI模型
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. 记事本语义索引表（为Phase 5.2做准备）
CREATE TABLE IF NOT EXISTS notebook_semantic_index (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notebook_id UUID REFERENCES notebooks(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id),
    task_id UUID REFERENCES tasks(id),

    -- 语义标签
    topics TEXT[] DEFAULT '{}',           -- AI提取的主题词
    entities TEXT[] DEFAULT '{}',         -- 提到的人、系统、技术等实体
    decisions TEXT[] DEFAULT '{}',        -- 识别出的决策点
    problems TEXT[] DEFAULT '{}',         -- 识别出的问题
    solutions TEXT[] DEFAULT '{}',        -- 识别出的解决方案

    -- 关联性
    mentioned_tasks UUID[] DEFAULT '{}',  -- 提到的任务ID
    mentioned_risks UUID[] DEFAULT '{}',  -- 提到的风险ID

    -- 时间相关
    temporal_refs DATE[] DEFAULT '{}',    -- 提到的日期

    -- 重要程度评分
    importance DECIMAL(3,2) DEFAULT 0.5, -- 0-1重要程度
    relevance DECIMAL(3,2) DEFAULT 0.5,  -- 0-1相关性评分

    -- 向量搜索支持（使用pgvector扩展）
    content_summary TEXT, -- 内容摘要
    last_indexed_at TIMESTAMP WITH TIME ZONE,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. 问答交互历史（为Phase 5.2做准备）
CREATE TABLE IF NOT EXISTS qa_interactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id),
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    data_sources JSONB, -- 用到的数据源记录
    confidence DECIMAL(3,2), -- 回答置信度 0-1
    response_time INTEGER, -- 响应时间(ms)
    user_feedback VARCHAR(20), -- helpful/not_helpful/partially_helpful
    feedback_reason TEXT, -- 反馈原因
    ai_model_used VARCHAR(100), -- 使用的AI模型
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. 问答模式学习（为Phase 5.2做准备）
CREATE TABLE IF NOT EXISTS qa_patterns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_pattern VARCHAR(500), -- 问题模式
    answer_template TEXT, -- 答案模板
    data_sources TEXT[], -- 常用数据源
    success_rate DECIMAL(3,2), -- 成功率
    usage_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_templates_category ON project_templates(category);
CREATE INDEX idx_templates_keywords ON project_templates USING GIN(keywords);
CREATE INDEX idx_templates_usage ON project_templates(usage_count DESC);

CREATE INDEX idx_preferences_type ON user_preferences(preference_type);
CREATE INDEX idx_preferences_usage ON user_preferences(usage_count DESC);

CREATE INDEX idx_decomposition_project ON project_decomposition_history(final_project_id);
CREATE INDEX idx_decomposition_template ON project_decomposition_history(template_used_id);
CREATE INDEX idx_decomposition_satisfaction ON project_decomposition_history(satisfaction_score DESC);

CREATE INDEX idx_semantic_notebook ON notebook_semantic_index(notebook_id);
CREATE INDEX idx_semantic_project ON notebook_semantic_index(project_id);
CREATE INDEX idx_semantic_task ON notebook_semantic_index(task_id);
CREATE INDEX idx_semantic_topics ON notebook_semantic_index USING GIN(topics);
CREATE INDEX idx_semantic_entities ON notebook_semantic_index USING GIN(entities);

CREATE INDEX idx_qa_project ON qa_interactions(project_id);
CREATE INDEX idx_qa_feedback ON qa_interactions(user_feedback);
CREATE INDEX idx_qa_created ON qa_interactions(created_at DESC);

CREATE INDEX idx_qa_patterns_usage ON qa_patterns(usage_count DESC);

-- 创建更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_project_templates_updated_at BEFORE UPDATE ON project_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_preferences_updated_at BEFORE UPDATE ON user_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_notebook_semantic_index_updated_at BEFORE UPDATE ON notebook_semantic_index
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 插入初始项目模板数据
INSERT INTO project_templates (name, category, keywords, typical_structure, common_risks, best_practices, avg_duration_days, success_rate) VALUES
(
    '软件开发项目',
    'software_development',
    ARRAY['开发', '软件', '系统', '应用', '程序', '代码', '功能', '模块'],
    '{
        "phases": [
            {
                "name": "需求分析",
                "duration_ratio": 0.15,
                "tasks": ["需求收集", "需求分析", "原型设计"]
            },
            {
                "name": "系统设计",
                "duration_ratio": 0.20,
                "tasks": ["架构设计", "数据库设计", "接口设计"]
            },
            {
                "name": "开发实现",
                "duration_ratio": 0.50,
                "tasks": ["前端开发", "后端开发", "数据库实现", "接口开发"]
            },
            {
                "name": "测试部署",
                "duration_ratio": 0.15,
                "tasks": ["单元测试", "集成测试", "部署上线", "文档编写"]
            }
        ]
    }',
    ARRAY['技术风险', '需求变更', '进度延期', '质量问题'],
    ARRAY['敏捷开发', '代码审查', '自动化测试', '持续集成'],
    30,
    0.85
),
(
    '用户管理系统',
    'software_development',
    ARRAY['用户', '管理', '认证', '权限', '登录', '注册'],
    '{
        "phases": [
            {
                "name": "用户认证模块",
                "duration_ratio": 0.35,
                "tasks": ["登录功能", "注册功能", "密码管理", "会话管理"]
            },
            {
                "name": "权限管理模块",
                "duration_ratio": 0.40,
                "tasks": ["角色管理", "权限分配", "访问控制", "权限验证"]
            },
            {
                "name": "用户界面",
                "duration_ratio": 0.25,
                "tasks": ["用户列表", "用户详情", "编辑功能", "管理后台"]
            }
        ]
    }',
    ARRAY['安全风险', '权限设计复杂', '第三方服务依赖'],
    ARRAY['安全编码', '权限最小化原则', '多因素认证'],
    14,
    0.90
),
(
    '数据分析项目',
    'data_analysis',
    ARRAY['数据', '分析', '统计', '报告', '可视化', '图表'],
    '{
        "phases": [
            {
                "name": "数据收集",
                "duration_ratio": 0.25,
                "tasks": ["数据源识别", "数据采集", "数据清洗"]
            },
            {
                "name": "数据分析",
                "duration_ratio": 0.45,
                "tasks": ["探索性分析", "统计分析", "模型建立"]
            },
            {
                "name": "结果呈现",
                "duration_ratio": 0.30,
                "tasks": ["数据可视化", "报告编写", "结果展示"]
            }
        ]
    }',
    ARRAY['数据质量', '分析偏差', '结果解释'],
    ARRAY['数据验证', '多重验证', '同行评议'],
    21,
    0.75
),
(
    '营销活动策划',
    'marketing',
    ARRAY['营销', '推广', '活动', '宣传', '品牌', '客户'],
    '{
        "phases": [
            {
                "name": "策略规划",
                "duration_ratio": 0.30,
                "tasks": ["市场调研", "目标定位", "策略制定"]
            },
            {
                "name": "内容制作",
                "duration_ratio": 0.40,
                "tasks": ["创意设计", "内容制作", "素材准备"]
            },
            {
                "name": "执行推广",
                "duration_ratio": 0.30,
                "tasks": ["渠道投放", "活动执行", "效果监测"]
            }
        ]
    }',
    ARRAY['市场响应不佳', '预算超支', '时间节点'],
    ARRAY['A/B测试', '数据驱动', '敏捷调整'],
    28,
    0.80
);

-- 插入常用偏好模式
INSERT INTO user_preferences (preference_type, preference_data, usage_count, success_rate) VALUES
(
    'task_naming',
    '{
        "patterns": [
            {"input": "开发", "output": "开发"},
            {"input": "实现", "output": "实现"},
            {"input": "设计", "output": "设计"},
            {"input": "测试", "output": "测试"}
        ]
    }',
    0,
    0.85
),
(
    'duration_estimation',
    '{
        "rules": [
            {"task_type": "frontend", "base_hours": 8, "complexity_multiplier": 1.5},
            {"task_type": "backend", "base_hours": 12, "complexity_multiplier": 2.0},
            {"task_type": "design", "base_hours": 6, "complexity_multiplier": 1.2},
            {"task_type": "testing", "base_hours": 4, "complexity_multiplier": 1.3}
        ]
    }',
    0,
    0.75
),
(
    'priority_setting',
    '{
        "keywords": {
            "urgent": ["紧急", "立即", "马上", "优先"],
            "high": ["重要", "关键", "核心"],
            "medium": ["一般", "普通", "常规"],
            "low": ["次要", "可选", "后续"]
        }
    }',
    0,
    0.80
);