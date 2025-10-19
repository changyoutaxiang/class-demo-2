-- ============================================================================
-- 最终修复 project_members RLS 策略
-- 问题: 原策略的 EXISTS 子查询在实际用户上下文中执行失败
-- 解决: 使用更直接的方法,避免子查询自引用
-- ============================================================================

-- 删除旧策略
DROP POLICY IF EXISTS "project_members_view_list" ON project_members;

-- 创建新策略: 检查当前用户在该项目的成员表中
-- 方法: 不使用自引用的 EXISTS,而是直接在 USING 条件中检查
CREATE POLICY "project_members_view_list"
  ON project_members FOR SELECT
  TO authenticated
  USING (
    -- 方法1: 检查是否存在当前用户在同一项目的成员记录
    -- 使用标准的 user_id 匹配,不需要类型转换
    user_id = auth.uid()
    OR
    -- 方法2: 如果当前行的 project_id 有任何成员是当前用户,则允许查看该项目的所有成员
    project_id IN (
      SELECT pm.project_id
      FROM project_members pm
      WHERE pm.user_id = auth.uid()
    )
  );

-- 验证策略
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  cmd,
  qual
FROM pg_policies
WHERE tablename = 'project_members'
AND policyname = 'project_members_view_list';

-- 说明:
-- 这个策略的逻辑是:
-- 1. 如果查询的记录的 user_id 是当前用户,允许查看(user_id = auth.uid())
-- 2. 如果查询的记录的 project_id 在当前用户参与的项目中,允许查看
--    (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid()))
--
-- 这样可以让项目成员查看该项目的所有其他成员
