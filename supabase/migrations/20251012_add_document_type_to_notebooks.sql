-- ========================================
-- 为 notebooks 表添加 document_type 字段
-- 创建日期: 2025-10-12
-- 目的：支持项目卡片的文档坑位功能（背景、进程、决策、价值）
-- ========================================

-- 为 notebooks 表添加 document_type 字段
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'notebooks' AND column_name = 'document_type'
    ) THEN
        ALTER TABLE notebooks ADD COLUMN document_type VARCHAR(20) CHECK (document_type IN ('background', 'process', 'decision', 'value'));
        RAISE NOTICE '✓ 添加了 document_type 字段到 notebooks 表';
    ELSE
        RAISE NOTICE '⊙ notebooks.document_type 字段已存在';
    END IF;
END $$;

-- 创建索引以提高查询性能（按 project_id + document_type 组合查询）
CREATE INDEX IF NOT EXISTS idx_notebooks_document_type ON notebooks(document_type);
CREATE INDEX IF NOT EXISTS idx_notebooks_project_document ON notebooks(project_id, document_type) WHERE project_id IS NOT NULL;

-- 说明：
-- 1. document_type 字段用于标记笔记的文档类型，支持项目卡片的4个文档坑位
-- 2. 允许 NULL 值，表示该笔记不作为项目文档展示
-- 3. 每个项目的每种文档类型建议只关联一个笔记（最新的笔记）
-- 4. 文档类型枚举值：
--    - 'background': 背景文档（项目背景、目标、愿景等）
--    - 'process': 进程文档（项目进展、里程碑、关键事件等）
--    - 'decision': 决策文档（重要决策记录、决策依据等）
--    - 'value': 价值文档（价值主张、收益分析、ROI等）
