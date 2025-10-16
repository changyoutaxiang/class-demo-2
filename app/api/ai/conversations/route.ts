import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { withAuth } from '@/lib/middleware/with-auth';
import { ConversationService } from '@/lib/ai/conversation';

/**
 * GET /api/ai/conversations
 * 获取用户的对话列表
 */
export const GET = withAuth(async (req, { user }) => {
  try {
    const conversationService = new ConversationService();
    const conversations = await conversationService.getConversations(user.id);

    return NextResponse.json({ conversations });
  } catch (error: any) {
    console.error('获取对话列表失败:', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
});

/**
 * POST /api/ai/conversations
 * 创建新对话
 */
export const POST = withAuth(async (req, { user }) => {
  try {
    const body = await req.json();
    const { title = '新对话' } = body;

    const conversationService = new ConversationService();
    const conversation = await conversationService.createConversation(user.id, title);

    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error: any) {
    console.error('创建对话失败:', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
});
