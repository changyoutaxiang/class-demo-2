-- 创建AI表的RLS安全策略和触发器
-- 这是最后步骤，完善AI数据基础设施

-- ============================================================================
-- 第1步：为需要的表启用RLS
-- ============================================================================

-- 只为有user_id字段的表启用RLS
DO $$
BEGIN
    -- 检查并启用ai_conversations的RLS
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_conversations'
          AND column_name = 'user_id'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY';
        RAISE NOTICE '✅ ai_conversations 已启用RLS';
    END IF;

    -- 检查并启用ai_generation_logs的RLS
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_generation_logs'
          AND column_name = 'user_id'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'ALTER TABLE ai_generation_logs ENABLE ROW LEVEL SECURITY';
        RAISE NOTICE '✅ ai_generation_logs 已启用RLS';
    END IF;

    -- 检查并启用ai_feature_configs的RLS
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_feature_configs'
          AND column_name = 'user_id'
          AND table_schema = 'public'
    ) THEN
        EXECUTE 'ALTER TABLE ai_feature_configs ENABLE ROW LEVEL SECURITY';
        RAISE NOTICE '✅ ai_feature_configs 已启用RLS';
    END IF;
END $$;

-- ============================================================================
-- 第2步：创建RLS策略
-- ============================================================================

-- ai_conversations 表的策略
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_conversations'
          AND column_name = 'user_id'
          AND table_schema = 'public'
    ) THEN
        -- 删除已存在的策略
        DROP POLICY IF EXISTS "用户可以查看自己的对话" ON ai_conversations;
        DROP POLICY IF EXISTS "用户可以创建自己的对话" ON ai_conversations;
        DROP POLICY IF EXISTS "用户可以更新自己的对话" ON ai_conversations;
        DROP POLICY IF EXISTS "用户可以删除自己的对话" ON ai_conversations;

        -- 创建新策略
        CREATE POLICY "用户可以查看自己的对话" ON ai_conversations
          FOR SELECT USING (auth.uid() = user_id);

        CREATE POLICY "用户可以创建自己的对话" ON ai_conversations
          FOR INSERT WITH CHECK (auth.uid() = user_id);

        CREATE POLICY "用户可以更新自己的对话" ON ai_conversations
          FOR UPDATE USING (auth.uid() = user_id);

        CREATE POLICY "用户可以删除自己的对话" ON ai_conversations
          FOR DELETE USING (auth.uid() = user_id);

        RAISE NOTICE '✅ ai_conversations RLS策略创建完成';
    END IF;
END $$;

-- ai_messages 表的策略（通过conversation_id间接控制）
DO $$
BEGIN
    EXECUTE 'ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY';

    -- 删除已存在的策略
    DROP POLICY IF EXISTS "用户可以查看自己对话的消息" ON ai_messages;
    DROP POLICY IF EXISTS "用户可以创建自己对话的消息" ON ai_messages;

    -- 创建新策略
    CREATE POLICY "用户可以查看自己对话的消息" ON ai_messages
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM ai_conversations
          WHERE id = conversation_id
          AND user_id = auth.uid()
        )
      );

    CREATE POLICY "用户可以创建自己对话的消息" ON ai_messages
      FOR INSERT WITH CHECK (
        EXISTS (
          SELECT 1 FROM ai_conversations
          WHERE id = conversation_id
          AND user_id = auth.uid()
        )
      );

    RAISE NOTICE '✅ ai_messages RLS策略创建完成';
END $$;

-- ai_generation_logs 表的策略
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_generation_logs'
          AND column_name = 'user_id'
          AND table_schema = 'public'
    ) THEN
        -- 删除已存在的策略
        DROP POLICY IF EXISTS "用户可以查看自己的生成日志" ON ai_generation_logs;
        DROP POLICY IF EXISTS "用户可以创建自己的生成日志" ON ai_generation_logs;
        DROP POLICY IF EXISTS "用户可以更新自己的生成日志" ON ai_generation_logs;
        DROP POLICY IF EXISTS "用户可以删除自己的生成日志" ON ai_generation_logs;

        -- 创建新策略
        CREATE POLICY "用户可以查看自己的生成日志" ON ai_generation_logs
          FOR SELECT USING (auth.uid() = user_id);

        CREATE POLICY "用户可以创建自己的生成日志" ON ai_generation_logs
          FOR INSERT WITH CHECK (auth.uid() = user_id);

        CREATE POLICY "用户可以更新自己的生成日志" ON ai_generation_logs
          FOR UPDATE USING (auth.uid() = user_id);

        CREATE POLICY "用户可以删除自己的生成日志" ON ai_generation_logs
          FOR DELETE USING (auth.uid() = user_id);

        RAISE NOTICE '✅ ai_generation_logs RLS策略创建完成';
    END IF;
END $$;

-- ai_feature_configs 表的策略
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ai_feature_configs'
          AND column_name = 'user_id'
          AND table_schema = 'public'
    ) THEN
        -- 删除已存在的策略
        DROP POLICY IF EXISTS "用户可以查看自己的功能配置" ON ai_feature_configs;
        DROP POLICY IF EXISTS "用户可以创建自己的功能配置" ON ai_feature_configs;
        DROP POLICY IF EXISTS "用户可以更新自己的功能配置" ON ai_feature_configs;
        DROP POLICY IF EXISTS "用户可以删除自己的功能配置" ON ai_feature_configs;

        -- 创建新策略
        CREATE POLICY "用户可以查看自己的功能配置" ON ai_feature_configs
          FOR SELECT USING (auth.uid() = user_id);

        CREATE POLICY "用户可以创建自己的功能配置" ON ai_feature_configs
          FOR INSERT WITH CHECK (auth.uid() = user_id);

        CREATE POLICY "用户可以更新自己的功能配置" ON ai_feature_configs
          FOR UPDATE USING (auth.uid() = user_id);

        CREATE POLICY "用户可以删除自己的功能配置" ON ai_feature_configs
          FOR DELETE USING (auth.uid() = user_id);

        RAISE NOTICE '✅ ai_feature_configs RLS策略创建完成';
    END IF;
END $$;

-- ============================================================================
-- 第3步：创建自动更新时间戳的触发器
-- ============================================================================

-- 创建更新时间戳函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- 为需要的表创建触发器
DO $$
BEGIN
    -- ai_conversations 触发器
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ai_conversations') THEN
        DROP TRIGGER IF EXISTS update_ai_conversations_updated_at ON ai_conversations;
        CREATE TRIGGER update_ai_conversations_updated_at
          BEFORE UPDATE ON ai_conversations
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        RAISE NOTICE '✅ ai_conversations 触发器创建完成';
    END IF;

    -- ai_generation_logs 触发器
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ai_generation_logs') THEN
        DROP TRIGGER IF EXISTS update_ai_generation_logs_updated_at ON ai_generation_logs;
        CREATE TRIGGER update_ai_generation_logs_updated_at
          BEFORE UPDATE ON ai_generation_logs
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        RAISE NOTICE '✅ ai_generation_logs 触发器创建完成';
    END IF;

    -- ai_feature_configs 触发器
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ai_feature_configs') THEN
        DROP TRIGGER IF EXISTS update_ai_feature_configs_updated_at ON ai_feature_configs;
        CREATE TRIGGER update_ai_feature_configs_updated_at
          BEFORE UPDATE ON ai_feature_configs
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        RAISE NOTICE '✅ ai_feature_configs 触发器创建完成';
    END IF;

    -- ai_available_models 触发器
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ai_available_models') THEN
        DROP TRIGGER IF EXISTS update_ai_available_models_updated_at ON ai_available_models;
        CREATE TRIGGER update_ai_available_models_updated_at
          BEFORE UPDATE ON ai_available_models
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        RAISE NOTICE '✅ ai_available_models 触发器创建完成';
    END IF;
END $$;

-- ============================================================================
-- 第4步：验证创建结果
-- ============================================================================

-- 验证RLS启用状态
SELECT
    schemaname,
    tablename,
    rowsecurity
FROM pg_tables
WHERE tablename LIKE 'ai_%'
  AND schemaname = 'public'
ORDER BY tablename;

-- 验证策略创建
SELECT
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd
FROM pg_policies
WHERE tablename LIKE 'ai_%'
  AND schemaname = 'public'
ORDER BY tablename, policyname;

-- 验证触发器创建
SELECT
    event_object_table,
    trigger_name,
    action_timing,
    action_orientation,
    action_statement
FROM information_schema.triggers
WHERE event_object_table LIKE 'ai_%'
ORDER BY event_object_table, trigger_name;

-- AI数据基础设施完成！
-- 包含：5个表 + 17个索引 + 9个模型配置 + RLS策略 + 触发器