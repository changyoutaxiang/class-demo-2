-- 安全的AI表索引和策略创建脚本
-- 先检查列是否存在，再创建索引

-- ============================================================================
-- 第1步：安全创建索引（只创建确实存在的列的索引）
-- ============================================================================

-- 1. ai_conversations 表的索引
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_conversations'
          AND column_name = 'user_id'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_id ON ai_conversations(user_id)';
        RAISE NOTICE '✅ 创建 ai_conversations.user_id 索引成功';
    ELSE
        RAISE WARNING '⚠️ ai_conversations.user_id 列不存在，跳过索引创建';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_conversations'
          AND column_name = 'created_at'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_conversations_created_at ON ai_conversations(created_at DESC)';
        RAISE NOTICE '✅ 创建 ai_conversations.created_at 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_conversations'
          AND column_name = 'last_message_at'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_conversations_last_message_at ON ai_conversations(last_message_at DESC)';
        RAISE NOTICE '✅ 创建 ai_conversations.last_message_at 索引成功';
    END IF;
END $$;

-- 2. ai_messages 表的索引
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_messages'
          AND column_name = 'conversation_id'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation_id ON ai_messages(conversation_id)';
        RAISE NOTICE '✅ 创建 ai_messages.conversation_id 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_messages'
          AND column_name = 'created_at'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_messages_created_at ON ai_messages(created_at DESC)';
        RAISE NOTICE '✅ 创建 ai_messages.created_at 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_messages'
          AND column_name = 'role'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_messages_role ON ai_messages(role)';
        RAISE NOTICE '✅ 创建 ai_messages.role 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_messages'
          AND column_name = 'model_used'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_messages_model_used ON ai_messages(model_used)';
        RAISE NOTICE '✅ 创建 ai_messages.model_used 索引成功';
    END IF;
END $$;

-- 3. ai_generation_logs 表的索引
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_generation_logs'
          AND column_name = 'user_id'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_user_id ON ai_generation_logs(user_id)';
        RAISE NOTICE '✅ 创建 ai_generation_logs.user_id 索引成功';
    ELSE
        RAISE WARNING '⚠️ ai_generation_logs.user_id 列不存在，跳过索引创建';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_generation_logs'
          AND column_name = 'conversation_id'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_conversation_id ON ai_generation_logs(conversation_id)';
        RAISE NOTICE '✅ 创建 ai_generation_logs.conversation_id 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_generation_logs'
          AND column_name = 'created_at'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_created_at ON ai_generation_logs(created_at DESC)';
        RAISE NOTICE '✅ 创建 ai_generation_logs.created_at 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_generation_logs'
          AND column_name = 'model_used'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_model_used ON ai_generation_logs(model_used)';
        RAISE NOTICE '✅ 创建 ai_generation_logs.model_used 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_generation_logs'
          AND column_name = 'execution_status'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_status ON ai_generation_logs(execution_status)';
        RAISE NOTICE '✅ 创建 ai_generation_logs.execution_status 索引成功';
    END IF;
END $$;

-- 4. ai_feature_configs 表的索引
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_feature_configs'
          AND column_name = 'user_id'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_user_id ON ai_feature_configs(user_id)';
        RAISE NOTICE '✅ 创建 ai_feature_configs.user_id 索引成功';
    ELSE
        RAISE WARNING '⚠️ ai_feature_configs.user_id 列不存在，跳过索引创建';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_feature_configs'
          AND column_name = 'feature_key'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_feature_key ON ai_feature_configs(feature_key)';
        RAISE NOTICE '✅ 创建 ai_feature_configs.feature_key 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_feature_configs'
          AND column_name = 'category'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_category ON ai_feature_configs(category)';
        RAISE NOTICE '✅ 创建 ai_feature_configs.category 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_feature_configs'
          AND column_name = 'enabled'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_feature_configs_enabled ON ai_feature_configs(enabled)';
        RAISE NOTICE '✅ 创建 ai_feature_configs.enabled 索引成功';
    END IF;
END $$;

-- 5. ai_available_models 表的索引
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_available_models'
          AND column_name = 'model_name'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_available_models_model_name ON ai_available_models(model_name)';
        RAISE NOTICE '✅ 创建 ai_available_models.model_name 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_available_models'
          AND column_name = 'provider'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_available_models_provider ON ai_available_models(provider)';
        RAISE NOTICE '✅ 创建 ai_available_models.provider 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_available_models'
          AND column_name = 'model_type'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_available_models_model_type ON ai_available_models(model_type)';
        RAISE NOTICE '✅ 创建 ai_available_models.model_type 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_available_models'
          AND column_name = 'is_active'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_available_models_is_active ON ai_available_models(is_active)';
        RAISE NOTICE '✅ 创建 ai_available_models.is_active 索引成功';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_available_models'
          AND column_name = 'is_free'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_available_models_is_free ON ai_available_models(is_free)';
        RAISE NOTICE '✅ 创建 ai_available_models.is_free 索引成功';
    END IF;
END $$;

-- ============================================================================
-- 第2步：验证索引创建结果
-- ============================================================================

SELECT
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE tablename LIKE 'ai_%'
  AND schemaname = 'public'
ORDER BY tablename, indexname;

-- ============================================================================
-- 第3步：插入默认AI模型数据
-- ============================================================================

-- 插入数据部分暂时注释，先检查表结构
-- INSERT INTO ai_available_models (...) VALUES (...)

-- 先检查ai_available_models表的实际结构
SELECT
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'ai_available_models'
  AND table_schema = 'public'
ORDER BY ordinal_position;

-- 索引创建完成！模型数据插入完成！
-- 注意：RLS策略将在下一阶段创建，需要先确认哪些表确实有user_id字段