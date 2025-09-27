import { NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const supabase = await createRouteHandlerClient();

    const { data, error } = await supabase.rpc('exec_sql', {
      sql_query: `
        -- Add ai_conversation_id field to projects table
        ALTER TABLE projects
        ADD COLUMN IF NOT EXISTS ai_conversation_id UUID DEFAULT NULL;

        -- Add foreign key constraint
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'fk_projects_ai_conversation'
          ) THEN
            ALTER TABLE projects
            ADD CONSTRAINT fk_projects_ai_conversation
            FOREIGN KEY (ai_conversation_id)
            REFERENCES ai_conversations(id)
            ON DELETE SET NULL;
          END IF;
        END $$;

        -- Create index for performance
        CREATE INDEX IF NOT EXISTS idx_projects_ai_conversation_id
        ON projects(ai_conversation_id);
      `
    });

    if (error) {
      console.error('Migration error:', error);

      const supabaseAdmin = await createRouteHandlerClient();
      const alterResult = await supabaseAdmin
        .from('projects')
        .select('id, ai_conversation_id')
        .limit(1);

      if (alterResult.error?.message?.includes('ai_conversation_id')) {
        const { error: addColumnError } = await supabaseAdmin.rpc('run_sql', {
          query: 'ALTER TABLE projects ADD COLUMN IF NOT EXISTS ai_conversation_id UUID DEFAULT NULL'
        });

        if (addColumnError) {
          throw addColumnError;
        }
      } else {
        return NextResponse.json({
          success: true,
          message: '字段可能已经存在',
          error: error.message
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Migration executed successfully',
      data
    });
  } catch (error: any) {
    console.error('Failed to run migration:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message
      },
      { status: 500 }
    );
  }
}