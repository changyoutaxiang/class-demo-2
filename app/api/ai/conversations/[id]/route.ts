import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { ConversationService } from '@/lib/ai/conversation';

/**
 * GET /api/ai/conversations/[id]
 * 获取对话详情
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient(request);

    // 获取当前用户
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const { id } = await params;
    const conversationService = new ConversationService();
    const conversation = await conversationService.getConversation(id);

    // 检查权限（RLS 会处理，但这里也做一次检查）
    if (conversation.user_id !== user.id) {
      return NextResponse.json({ error: '无权访问' }, { status: 403 });
    }

    return NextResponse.json({ conversation });
  } catch (error: any) {
    logger.error('获取对话详情失败:', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}

/**
 * PATCH /api/ai/conversations/[id]
 * 更新对话（目前只支持更新标题）
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient(request);

    // 获取当前用户
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const body = await request.json();
    const { title } = body;

    if (!title) {
      return NextResponse.json({ error: '标题不能为空' }, { status: 400 });
    }

    const { id } = await params;
    const conversationService = new ConversationService();
    await conversationService.updateConversationTitle(id, title);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    logger.error('更新对话失败:', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}

/**
 * DELETE /api/ai/conversations/[id]
 * 删除对话
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient(request);

    // 获取当前用户
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const { id } = await params;
    const conversationService = new ConversationService();
    await conversationService.deleteConversation(id);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    logger.error('删除对话失败:', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
