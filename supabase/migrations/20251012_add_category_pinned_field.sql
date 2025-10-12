-- Migration: 添加 Category 内迷你卡片固定功能
-- Purpose: 支持在每个项目组内独立固定最多4个项目显示在迷你卡片上
-- Note: 这与 is_featured（工作台重点项目）是两个独立的功能

-- 添加 is_category_pinned 字段
ALTER TABLE projects
ADD COLUMN IF NOT EXISTS is_category_pinned BOOLEAN DEFAULT false;

-- 添加索引以提升查询性能（按group_id和is_category_pinned组合查询）
CREATE INDEX IF NOT EXISTS idx_projects_group_pinned
ON projects(group_id, is_category_pinned)
WHERE is_category_pinned = true;

-- 添加注释说明字段用途
COMMENT ON COLUMN projects.is_category_pinned IS '是否固定在项目组迷你卡片中显示（每个组最多4个）。注意：这与 is_featured（工作台重点项目）是独立功能。';

-- 创建约束函数：确保每个项目组最多只有4个固定项目
CREATE OR REPLACE FUNCTION check_category_pinned_limit()
RETURNS TRIGGER AS $$
BEGIN
  -- 只在设置为 true 时检查
  IF NEW.is_category_pinned = true THEN
    -- 检查同一 group_id 下已固定的项目数量（不包括当前项目）
    IF (
      SELECT COUNT(*)
      FROM projects
      WHERE group_id = NEW.group_id
        AND is_category_pinned = true
        AND id != NEW.id  -- 排除当前正在更新的项目
        AND is_archived = false  -- 排除已归档的项目
    ) >= 4 THEN
      RAISE EXCEPTION '每个项目组最多只能固定4个项目到迷你卡片';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 创建触发器
DROP TRIGGER IF EXISTS trigger_check_category_pinned_limit ON projects;
CREATE TRIGGER trigger_check_category_pinned_limit
  BEFORE INSERT OR UPDATE OF is_category_pinned
  ON projects
  FOR EACH ROW
  EXECUTE FUNCTION check_category_pinned_limit();

-- 添加RLS策略（继承现有的用户隔离策略）
-- 用户可以查看自己有权限的项目的 is_category_pinned 状态
-- 用户可以更新自己创建的项目的 is_category_pinned 状态
