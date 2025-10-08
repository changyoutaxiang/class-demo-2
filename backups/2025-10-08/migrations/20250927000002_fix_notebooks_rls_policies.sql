-- ========================================
-- 修复notebooks表的RLS策略冲突问题
-- 创建日期: 2025-09-27
-- 目的：删除严格的用户级别策略，保留宽松的允许所有人策略
-- ========================================

-- 问题说明：
-- 之前同时存在两类RLS策略：
-- 1. 宽松策略：allow_all_notebooks (qual=true, 允许所有人访问)
-- 2. 严格策略：用户可以查看自己的笔记 (qual=auth.uid()=user_id, 只能看自己的)
-- PostgreSQL会同时应用所有SELECT策略，导致严格策略阻止了所有访问

-- 删除严格的用户级别RLS策略
DROP POLICY IF EXISTS "用户可以查看自己的笔记" ON notebooks;
DROP POLICY IF EXISTS "用户可以创建自己的笔记" ON notebooks;
DROP POLICY IF EXISTS "用户可以更新自己的笔记" ON notebooks;
DROP POLICY IF EXISTS "用户可以删除自己的笔记" ON notebooks;

-- 验证：现在应该只剩下两个宽松策略
-- 1. Allow authenticated users full access to notebooks (ALL, qual=true)
-- 2. allow_all_notebooks (ALL, qual=true)

-- 说明：
-- 保留的策略允许所有认证用户完全访问notebooks表
-- 这对于个人项目管理系统是合适的，因为通常只有一个用户使用
-- 如果将来需要多用户隔离，需要确保所有笔记的user_id字段正确匹配当前用户