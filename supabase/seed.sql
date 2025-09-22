-- 插入5个固定的项目组数据
-- PRD 2.2.1 定义的项目组（固定5个）

-- 先检查是否已存在，避免重复插入
DO $$
BEGIN
    -- AI训战营
    IF NOT EXISTS (SELECT 1 FROM project_groups WHERE name = 'AI训战营') THEN
        INSERT INTO project_groups (name, description, display_order)
        VALUES ('AI训战营', 'AI相关培训和实战项目', 1);
    END IF;

    -- 团队建设
    IF NOT EXISTS (SELECT 1 FROM project_groups WHERE name = '团队建设') THEN
        INSERT INTO project_groups (name, description, display_order)
        VALUES ('团队建设', '团队管理和组织建设相关项目', 2);
    END IF;

    -- FSD原子场景
    IF NOT EXISTS (SELECT 1 FROM project_groups WHERE name = 'FSD原子场景') THEN
        INSERT INTO project_groups (name, description, display_order)
        VALUES ('FSD原子场景', 'FSD原子场景相关技术项目', 3);
    END IF;

    -- FSD基建
    IF NOT EXISTS (SELECT 1 FROM project_groups WHERE name = 'FSD基建') THEN
        INSERT INTO project_groups (name, description, display_order)
        VALUES ('FSD基建', 'FSD基础设施建设项目', 4);
    END IF;

    -- 日常项目
    IF NOT EXISTS (SELECT 1 FROM project_groups WHERE name = '日常项目') THEN
        INSERT INTO project_groups (name, description, display_order)
        VALUES ('日常项目', '日常工作和其他项目', 5);
    END IF;
END $$;