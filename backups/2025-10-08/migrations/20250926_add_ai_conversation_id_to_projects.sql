-- Add ai_conversation_id field to projects table
-- This allows tracking which AI conversation generated each project

ALTER TABLE projects
ADD COLUMN IF NOT EXISTS ai_conversation_id UUID DEFAULT NULL;

-- Add foreign key constraint
ALTER TABLE projects
ADD CONSTRAINT fk_projects_ai_conversation
FOREIGN KEY (ai_conversation_id)
REFERENCES ai_conversations(id)
ON DELETE SET NULL;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_projects_ai_conversation_id
ON projects(ai_conversation_id);

-- Comment
COMMENT ON COLUMN projects.ai_conversation_id IS 'AI对话ID - 关联生成此项目的AI对话记录';