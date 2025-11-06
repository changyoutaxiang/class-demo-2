-- 创建便利贴表 (sticky_notes)
-- 支持每个项目最多2张便利贴

CREATE TABLE IF NOT EXISTS sticky_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
    note_number INTEGER NOT NULL CHECK (note_number IN (1, 2)),
    content TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(project_id, note_number)
);

-- 创建索引提升查询性能
CREATE INDEX IF NOT EXISTS idx_sticky_notes_project_id ON sticky_notes(project_id);
CREATE INDEX IF NOT EXISTS idx_sticky_notes_project_note ON sticky_notes(project_id, note_number);

-- 添加更新时间戳触发器
CREATE OR REPLACE FUNCTION update_sticky_notes_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_sticky_notes_updated_at ON sticky_notes;
CREATE TRIGGER update_sticky_notes_updated_at
    BEFORE UPDATE ON sticky_notes
    FOR EACH ROW
    EXECUTE FUNCTION update_sticky_notes_updated_at();

-- 添加 RLS 策略
ALTER TABLE sticky_notes ENABLE ROW LEVEL SECURITY;

-- 用户只能访问自己创建的项目中的便利贴
CREATE POLICY "Users can view sticky notes for their own projects"
    ON sticky_notes
    FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE created_by = auth.uid()
        )
    );

CREATE POLICY "Users can insert sticky notes for their own projects"
    ON sticky_notes
    FOR INSERT
    WITH CHECK (
        project_id IN (
            SELECT id FROM projects WHERE created_by = auth.uid()
        )
    );

CREATE POLICY "Users can update sticky notes for their own projects"
    ON sticky_notes
    FOR UPDATE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE created_by = auth.uid()
        )
    );

CREATE POLICY "Users can delete sticky notes for their own projects"
    ON sticky_notes
    FOR DELETE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE created_by = auth.uid()
        )
    );
