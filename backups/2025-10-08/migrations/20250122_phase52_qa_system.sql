-- Phase 5.2: 项目智能问答系统
-- 创建知识库索引和对话历史表

-- 创建知识库内容表（用于索引项目、记事本等内容）
CREATE TABLE IF NOT EXISTS knowledge_base (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_type VARCHAR(20) NOT NULL CHECK (source_type IN ('project', 'task', 'subtask', 'notebook')),
    source_id UUID NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    content_vector vector(1536), -- OpenAI embedding向量
    tags TEXT[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- 创建复合索引
    UNIQUE(source_type, source_id)
);

-- 创建对话历史表
CREATE TABLE IF NOT EXISTS qa_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_question TEXT NOT NULL,
    ai_response TEXT NOT NULL,
    context_sources JSONB DEFAULT '[]', -- 使用的知识源信息
    response_rating INTEGER CHECK (response_rating >= 1 AND response_rating <= 5),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- 性能统计字段
    processing_time INTEGER, -- 毫秒
    token_usage JSONB -- {input: number, output: number, total: number}
);

-- 创建问答会话表（支持多轮对话）
CREATE TABLE IF NOT EXISTS qa_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_title TEXT,
    conversation_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 为qa_conversations添加session_id外键
ALTER TABLE qa_conversations
ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES qa_sessions(id) ON DELETE CASCADE;

-- 创建智能建议表（基于问答历史生成的建议）
CREATE TABLE IF NOT EXISTS smart_suggestions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    suggestion_type VARCHAR(20) NOT NULL CHECK (suggestion_type IN ('optimization', 'risk_alert', 'resource_reallocation', 'timeline_adjustment')),
    target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('project', 'task', 'subtask')),
    target_id UUID NOT NULL,
    suggestion_title TEXT NOT NULL,
    suggestion_content TEXT NOT NULL,
    confidence_score DECIMAL(3,2) CHECK (confidence_score >= 0 AND confidence_score <= 1),
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'implemented')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    implemented_at TIMESTAMP WITH TIME ZONE
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_knowledge_base_source ON knowledge_base(source_type, source_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_base_tags ON knowledge_base USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_qa_conversations_session ON qa_conversations(session_id);
CREATE INDEX IF NOT EXISTS idx_qa_conversations_created ON qa_conversations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_smart_suggestions_target ON smart_suggestions(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_smart_suggestions_status ON smart_suggestions(status);

-- 创建向量相似度搜索索引（需要pgvector扩展）
-- CREATE INDEX IF NOT EXISTS idx_knowledge_base_vector ON knowledge_base USING ivfflat (content_vector vector_cosine_ops);

-- 创建触发器：更新知识库时自动更新时间戳
CREATE OR REPLACE FUNCTION update_knowledge_base_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_knowledge_base_timestamp
    BEFORE UPDATE ON knowledge_base
    FOR EACH ROW
    EXECUTE FUNCTION update_knowledge_base_timestamp();

-- 创建触发器：更新会话时间戳和对话计数
CREATE OR REPLACE FUNCTION update_qa_session_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE qa_sessions
        SET conversation_count = conversation_count + 1,
            updated_at = NOW()
        WHERE id = NEW.session_id;
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_qa_session_stats
    AFTER INSERT ON qa_conversations
    FOR EACH ROW
    EXECUTE FUNCTION update_qa_session_stats();

-- 插入初始会话数据
INSERT INTO qa_sessions (id, session_title)
VALUES ('00000000-0000-0000-0000-000000000001', '默认对话')
ON CONFLICT DO NOTHING;

-- 创建知识库内容同步函数（用于同步项目数据到知识库）
CREATE OR REPLACE FUNCTION sync_project_to_knowledge_base()
RETURNS TRIGGER AS $$
BEGIN
    -- 项目数据同步
    IF TG_TABLE_NAME = 'projects' THEN
        INSERT INTO knowledge_base (source_type, source_id, title, content, tags)
        VALUES (
            'project',
            NEW.id,
            NEW.name,
            COALESCE(NEW.description, '') || ' ' || COALESCE(NEW.goals, '') || ' ' || COALESCE(NEW.notes, ''),
            ARRAY[NEW.priority, NEW.status]
        )
        ON CONFLICT (source_type, source_id)
        DO UPDATE SET
            title = EXCLUDED.title,
            content = EXCLUDED.content,
            tags = EXCLUDED.tags,
            updated_at = NOW();
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 创建触发器（暂时注释，等待项目表结构确认后启用）
-- CREATE TRIGGER trigger_sync_projects_to_knowledge
--     AFTER INSERT OR UPDATE ON projects
--     FOR EACH ROW
--     EXECUTE FUNCTION sync_project_to_knowledge_base();

COMMENT ON TABLE knowledge_base IS '知识库内容表，用于存储和索引项目、任务、记事本等内容';
COMMENT ON TABLE qa_conversations IS 'AI问答对话历史表';
COMMENT ON TABLE qa_sessions IS '问答会话表，支持多轮对话';
COMMENT ON TABLE smart_suggestions IS '智能建议表，基于AI分析生成的优化建议';