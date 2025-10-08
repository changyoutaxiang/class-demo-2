-- Add 'generating' status to ai_conversations
-- This prevents race conditions when multiple requests try to generate a project simultaneously

-- Update status constraint to include 'generating'
ALTER TABLE ai_conversations DROP CONSTRAINT IF EXISTS ai_conversations_status_check;

ALTER TABLE ai_conversations
  ADD CONSTRAINT ai_conversations_status_check
  CHECK (status IN ('active', 'generating', 'completed', 'paused'));

-- Add index for faster status queries
CREATE INDEX IF NOT EXISTS idx_ai_conversations_status
  ON ai_conversations(status)
  WHERE status IN ('active', 'generating');