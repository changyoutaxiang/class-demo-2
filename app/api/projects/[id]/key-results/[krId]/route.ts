import { logger } from '@/lib/utils/logger';
import { createClient } from '@/lib/supabase/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { NextRequest, NextResponse } from 'next/server';
import { ProjectKeyResult } from '@/types';

/**
 * PATCH /api/projects/[id]/key-results/[krId]
 * 更新项目关键结果的达成状态
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; krId: string }> }
) {
  try {
    const supabase = await createClient();
    const params = await context.params;
    const { id: projectId, krId } = params;

    // 1. 验证用户身份
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      );
    }

    // 2. 解析请求体
    const body = await req.json();
    const { isAchieved } = body;

    if (typeof isAchieved !== 'boolean') {
      return NextResponse.json(
        { error: 'isAchieved 必须是布尔值' },
        { status: 400 }
      );
    }

    // 3. 获取项目数据（需要同时获取 user_id 和 created_by）
    const { data: project, error: fetchError } = await supabase
      .from('projects')
      .select('id, okr_key_results, user_id, created_by')
      .eq('id', projectId)
      .single();

    if (fetchError || !project) {
      return NextResponse.json(
        { error: '项目不存在' },
        { status: 404 }
      );
    }

    // 4. 验证项目权限（检查 user_id 或 created_by，二者满足其一即可）
    // 注意：旧数据可能 user_id 或 created_by 为 NULL，需要特殊处理
    const hasUserIdPermission = project.user_id && project.user_id === user.id;
    const hasCreatedByPermission = project.created_by && project.created_by === user.id;

    if (!hasUserIdPermission && !hasCreatedByPermission) {
      logger.error('权限验证失败:', {
        userId: user.id,
        projectUserId: project.user_id,
        projectCreatedBy: project.created_by
      });
      return NextResponse.json(
        { error: '无权限修改此项目' },
        { status: 403 }
      );
    }

    // 5. 更新关键结果的 isAchieved 状态
    const keyResults = (project.okr_key_results as ProjectKeyResult[]) || [];
    const updatedKeyResults = keyResults.map(kr =>
      kr.id === krId ? { ...kr, isAchieved } : kr
    );

    // 6. 保存到数据库
    const { error: updateError } = await supabase
      .from('projects')
      .update({
        okr_key_results: updatedKeyResults,
        updated_at: new Date().toISOString()
      })
      .eq('id', projectId);

    if (updateError) {
      logger.error('更新关键结果失败:', updateError);
      return NextResponse.json(
        { error: '更新失败，请重试' },
        { status: 500 }
      );
    }

    // 7. 返回成功响应
    return NextResponse.json({
      success: true,
      message: isAchieved ? '关键结果已标记为达成' : '关键结果状态已更新',
      data: {
        projectId,
        krId,
        isAchieved
      }
    });

  } catch (error) {
    logger.error('API错误:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}
