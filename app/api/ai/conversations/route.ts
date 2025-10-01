import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ConversationService } from '@/lib/ai/conversation';

/**
 * GET /api/ai/conversations
 * 获取用户的对话列表
 */
export async function GET(request: NextRequest) {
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

    const conversationService = new ConversationService();
    const conversations = await conversationService.getConversations(user.id);

    return NextResponse.json({ conversations });
  } catch (error: any) {
    console.error('获取对话列表失败:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * POST /api/ai/conversations
 * 创建新对话
 */
export async function POST(request: NextRequest) {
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
    const { title = '新对话' } = body;

    const conversationService = new ConversationService();
    const conversation = await conversationService.createConversation(user.id, title);

    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error: any) {
    console.error('创建对话失败:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
