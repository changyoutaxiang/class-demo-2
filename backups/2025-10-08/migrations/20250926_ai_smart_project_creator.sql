-- AI Smart Project Creator Tables
-- This migration creates tables to support AI-driven project creation with Socratic dialogue

-- 1. ai_conversations: 存储AI对话记录
CREATE TABLE IF NOT EXISTS ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid(),

  -- 对话基本信息
  conversation_type VARCHAR(50) NOT NULL DEFAULT 'project_creation',
  status VARCHAR(20) NOT NULL DEFAULT 'active',

  -- 对话内容
  messages JSONB NOT NULL DEFAULT '[]',

  -- 质量评估
  quality_score JSONB DEFAULT NULL,

  -- 关联项目 (创建成功后填充)
  generated_project_id UUID DEFAULT NULL,

  -- 元数据
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ DEFAULT NULL,

  -- 外键
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  FOREIGN KEY (generated_project_id) REFERENCES projects(id) ON DELETE SET NULL
);

-- 2. ai_generation_logs: 存储项目生成日志和结果
CREATE TABLE IF NOT EXISTS ai_generation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL,
  user_id UUID NOT NULL DEFAULT auth.uid(),

  -- 生成输入
  user_input TEXT NOT NULL,
  clarified_requirements JSONB DEFAULT NULL,

  -- AI生成的结构
  generated_structure JSONB NOT NULL,

  -- 项目组匹配
  matched_project_group_id UUID DEFAULT NULL,
  match_confidence DECIMAL(3,2) DEFAULT NULL,
  match_reasoning TEXT DEFAULT NULL,

  -- 执行结果
  execution_status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_project_id UUID DEFAULT NULL,
  error_message TEXT DEFAULT NULL,

  -- AI模型信息
  model_used VARCHAR(50) NOT NULL,
  tokens_used JSONB DEFAULT NULL,
  generation_time_ms INTEGER DEFAULT NULL,

  -- 时间戳
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  executed_at TIMESTAMPTZ DEFAULT NULL,

  -- 外键
  FOREIGN KEY (conversation_id) REFERENCES ai_conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  FOREIGN KEY (matched_project_group_id) REFERENCES project_groups(id) ON DELETE SET NULL,
  FOREIGN KEY (created_project_id) REFERENCES projects(id) ON DELETE SET NULL
);

-- 3. project_milestones: 项目里程碑 (可选增强功能)
CREATE TABLE IF NOT EXISTS project_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL,
  user_id UUID NOT NULL DEFAULT auth.uid(),

  -- 里程碑信息
  title VARCHAR(255) NOT NULL,
  description TEXT DEFAULT NULL,
  target_date DATE NOT NULL,

  -- 状态
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  completed_at TIMESTAMPTZ DEFAULT NULL,

  -- 关联任务
  related_task_ids UUID[] DEFAULT '{}',

  -- 时间戳
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- 外键
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- 创建索引优化查询性能
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_id ON ai_conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_status ON ai_conversations(status);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_created_at ON ai_conversations(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_conversation_id ON ai_generation_logs(conversation_id);
CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_user_id ON ai_generation_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_status ON ai_generation_logs(execution_status);

CREATE INDEX IF NOT EXISTS idx_project_milestones_project_id ON project_milestones(project_id);
CREATE INDEX IF NOT EXISTS idx_project_milestones_user_id ON project_milestones(user_id);
CREATE INDEX IF NOT EXISTS idx_project_milestones_target_date ON project_milestones(target_date);

-- 启用RLS (Row Level Security)
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_generation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_milestones ENABLE ROW LEVEL SECURITY;

-- RLS策略: ai_conversations
CREATE POLICY "Users can view their own conversations"
  ON ai_conversations FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own conversations"
  ON ai_conversations FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own conversations"
  ON ai_conversations FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own conversations"
  ON ai_conversations FOR DELETE
  USING (auth.uid() = user_id);

-- RLS策略: ai_generation_logs
CREATE POLICY "Users can view their own generation logs"
  ON ai_generation_logs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own generation logs"
  ON ai_generation_logs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- RLS策略: project_milestones
CREATE POLICY "Users can view their own project milestones"
  ON project_milestones FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own project milestones"
  ON project_milestones FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own project milestones"
  ON project_milestones FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own project milestones"
  ON project_milestones FOR DELETE
  USING (auth.uid() = user_id);

-- 自动更新 updated_at 触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_ai_conversations_updated_at
    BEFORE UPDATE ON ai_conversations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_project_milestones_updated_at
    BEFORE UPDATE ON project_milestones
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 注释说明
COMMENT ON TABLE ai_conversations IS 'AI对话记录表 - 存储智能项目创建的多轮对话';
COMMENT ON TABLE ai_generation_logs IS 'AI项目生成日志表 - 记录每次项目生成的详细信息';
COMMENT ON TABLE project_milestones IS '项目里程碑表 - 追踪项目关键节点';

COMMENT ON COLUMN ai_conversations.quality_score IS '对话质量评分 - 包含clarity、depth、readiness、health等维度';
COMMENT ON COLUMN ai_conversations.messages IS '对话消息数组 - 包含所有用户和AI的消息';
COMMENT ON COLUMN ai_generation_logs.generated_structure IS 'AI生成的项目结构 - 包含任务和子任务的完整层级';
COMMENT ON COLUMN ai_generation_logs.tokens_used IS 'Token使用统计 - 包含输入/输出token数和成本';