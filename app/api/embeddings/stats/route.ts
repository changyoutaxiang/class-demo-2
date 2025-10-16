import { createClient } from '@/lib/supabase/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/embeddings/stats
 *
 * 获取 embedding 覆盖率统计
 *
 * Response:
 * {
 *   projects: { ... },
 *   tasks: { ... },
 *   notebooks: { ... }
 * }
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();

    // 认证检查
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 查询项目统计
    const { data: projectStats } = await supabase
      .from('project_embedding_stats')
      .select('*')
      .single();

    // 查询任务统计
    const { data: taskStats } = await supabase.from('task_embedding_stats').select('*').single();

    // 查询笔记本统计
    const { data: notebookStats } = await supabase
      .from('notebook_embedding_stats')
      .select('*')
      .single();

    return NextResponse.json({
      success: true,
      projects: projectStats || {},
      tasks: taskStats || {},
      notebooks: notebookStats || {},
    });
  } catch (error) {
    console.error('Get embedding stats error:', error);
    return NextResponse.json(
      { error: 'Failed to get embedding stats', details: (error as Error).message },
      { status: 500 }
    );
  }
}
