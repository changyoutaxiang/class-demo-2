-- ============================================================================
-- 诊断：检查 project_members 表的删除权限
-- ============================================================================

-- 1. 检查 RLS 是否启用
SELECT '=== RLS 状态 ===' AS section;
SELECT
  schemaname,
  tablename,
  rowsecurity
FROM pg_tables
WHERE tablename = 'project_members';

-- 2. 检查所有 RLS 策略
SELECT '=== DELETE 策略 ===' AS section;
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'project_members'
  AND cmd = 'DELETE'
ORDER BY policyname;

-- 3. 检查是否有阻止删除的触发器
SELECT '=== DELETE 触发器 ===' AS section;
SELECT
  trigger_name,
  event_manipulation,
  action_statement
FROM information_schema.triggers
WHERE event_object_table = 'project_members'
  AND event_manipulation = 'DELETE';

-- 4. 测试删除操作（安全测试，会回滚）
SELECT '=== 测试删除 ===' AS section;
DO $$
DECLARE
  test_member_id UUID;
  test_result TEXT;
BEGIN
  -- 查找一个非 owner 的成员
  SELECT id INTO test_member_id
  FROM project_members
  WHERE role != 'owner'
  LIMIT 1;

  IF test_member_id IS NULL THEN
    RAISE NOTICE '没有找到可以测试的成员（非 owner）';
  ELSE
    RAISE NOTICE '测试成员 ID: %', test_member_id;

    -- 尝试删除（在事务中，会回滚）
    BEGIN
      DELETE FROM project_members WHERE id = test_member_id;
      test_result := '✅ 删除测试成功（已回滚）';
      RAISE NOTICE '%', test_result;

      -- 回滚
      RAISE EXCEPTION 'ROLLBACK';
    EXCEPTION
      WHEN OTHERS THEN
        IF SQLERRM = 'ROLLBACK' THEN
          RAISE NOTICE '✅ 测试完成，数据已回滚';
        ELSE
          RAISE NOTICE '❌ 删除失败: %', SQLERRM;
        END IF;
    END;
  END IF;
END $$;
