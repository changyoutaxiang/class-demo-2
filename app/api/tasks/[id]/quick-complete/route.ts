import { logger } from '@/lib/utils/logger';
import { createClient } from '@/lib/supabase/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { NextRequest, NextResponse } from 'next/server';

/**
 * PATCH /api/tasks/[id]/quick-complete
 * 快速完成任务（适用于艾森豪威尔矩阵）
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;
    const { id: taskId } = params;

    // 1. 验证任务 ID
    if (!taskId || taskId === 'undefined' || taskId === 'null') {
      return NextResponse.json(
        { error: '无效的任务 ID' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // 2. 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      );
    }

    // 3. 获取任务数据（验证权限）
    const { data: task, error: fetchError } = await supabase
      .from('tasks')
      .select('id, status, user_id, created_by')
      .eq('id', taskId)
      .single();

    if (fetchError || !task) {
      return NextResponse.json(
        { error: '任务不存在' },
        { status: 404 }
      );
    }

    // 4. 验证任务权限（检查 user_id 或 created_by）
    if (task.user_id !== user.id && task.created_by !== user.id) {
      return NextResponse.json(
        { error: '无权限操作此任务' },
        { status: 403 }
      );
    }

    // 5. 检查任务是否已经是完成状态
    if (task.status === 'done' || task.status === '已完成') {
      return NextResponse.json(
        {
          success: true,
          message: '任务已经是完成状态',
          data: { taskId, status: task.status }
        }
      );
    }

    // 6. 更新任务状态为完成
    const { error: updateError } = await supabase
      .from('tasks')
      .update({
        status: 'done',
        updated_at: new Date().toISOString()
      })
      .eq('id', taskId);

    if (updateError) {
      logger.error('快速完成任务失败:', updateError);
      return NextResponse.json(
        { error: '更新任务失败，请重试' },
        { status: 500 }
      );
    }

    // 7. 返回成功响应
    return NextResponse.json({
      success: true,
      message: '任务已完成',
      data: {
        taskId,
        status: 'done',
        completedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    logger.error('API 错误:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}
