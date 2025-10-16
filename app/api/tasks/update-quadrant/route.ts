/**
 * API: 更新任务的象限
 *
 * 功能:
 * - 根据目标象限更新任务的 priority 和 manual_urgency
 * - 自动设置对应的紧急性和重要性
 */

import { createClient } from '@/lib/supabase/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { NextRequest, NextResponse } from 'next/server';
import type { Quadrant } from '@/types/workspace';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { taskId, quadrant } = await request.json();

    if (!taskId || !quadrant) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 根据象限设置优先级和紧急性
    const updates = getQuadrantSettings(quadrant as Quadrant);

    // 更新任务
    const { error } = await supabase
      .from('tasks')
      .update(updates)
      .eq('id', taskId);

    if (error) {
      console.error('更新任务失败:', error);
      return NextResponse.json(
        { error: '更新任务失败' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API错误:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}

/**
 * 根据象限获取任务设置
 */
function getQuadrantSettings(quadrant: Quadrant) {
  switch (quadrant) {
    case 'do-first':
      // 重要且紧急
      return {
        priority: 'urgent',
        manual_urgency: true,
      };

    case 'schedule':
      // 重要不紧急
      return {
        priority: 'high',
        manual_urgency: false,
      };

    case 'delegate':
      // 不重要但紧急
      return {
        priority: 'medium',
        manual_urgency: true,
      };

    case 'eliminate':
      // 不重要不紧急
      return {
        priority: 'low',
        manual_urgency: false,
      };

    default:
      return {
        priority: 'medium',
        manual_urgency: null,
      };
  }
}
