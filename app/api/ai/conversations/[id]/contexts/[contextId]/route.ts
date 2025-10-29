import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { ConversationService } from '@/lib/ai/conversation';

/**
 * DELETE /api/ai/conversations/[id]/contexts/[contextId]
 * 删除上下文
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; contextId: string }> }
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

    const { id, contextId } = await params;
    const conversationService = new ConversationService();

    // 检查对话权限
    const conversation = await conversationService.getConversation(id);
    if (conversation.user_id !== user.id) {
      return NextResponse.json({ error: '无权访问' }, { status: 403 });
    }

    // 删除上下文
    await conversationService.removeContext(contextId);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    logger.error('删除上下文失败:', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
