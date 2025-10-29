import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { ConversationService } from '@/lib/ai/conversation';

/**
 * GET /api/ai/conversations/[id]/messages
 * 获取对话历史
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
    const result = await conversationService.getConversationHistory(id);

    return NextResponse.json(result);
  } catch (error: any) {
    logger.error('获取消息历史失败:', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}

/**
 * POST /api/ai/conversations/[id]/messages
 * 发送消息并获取 AI 回复（支持流式响应）
 */
export async function POST(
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
    const { message, stream = false } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: '消息内容不能为空' }, { status: 400 });
    }

    const { id } = await params;
    const conversationService = new ConversationService();

    // 检查对话权限
    const conversation = await conversationService.getConversation(id);
    if (conversation.user_id !== user.id) {
      return NextResponse.json({ error: '无权访问' }, { status: 403 });
    }

    // 如果请求流式响应
    if (stream) {
      const responseStream = await conversationService.sendMessage(
        id,
        message,
        { stream: true }
      );

      // 转换为 Server-Sent Events 格式
      const encoder = new TextEncoder();
      const transformStream = new TransformStream({
        async transform(chunk, controller) {
          const text = new TextDecoder().decode(chunk);
          const lines = text.split('\n');

          for (const line of lines) {
            if (line.startsWith('data:')) {
              try {
                const data = JSON.parse(line.slice(5).trim());

                // OpenRouter 的流式响应格式
                if (data.choices?.[0]?.delta?.content) {
                  const content = data.choices[0].delta.content;
                  controller.enqueue(
                    encoder.encode(`data: ${JSON.stringify({ content })}\n\n`)
                  );
                }

                // 结束标记
                if (data.choices?.[0]?.finish_reason) {
                  controller.enqueue(encoder.encode('data: [DONE]\n\n'));
                  controller.terminate();
                }
              } catch (e) {
                // 忽略解析错误
              }
            }
          }
        },
      });

      (responseStream as ReadableStream).pipeThrough(transformStream);

      return new Response(transformStream.readable, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    }

    // 普通响应
    const response = await conversationService.sendMessage(id, message);

    return NextResponse.json({
      message: response,
      success: true,
    });
  } catch (error: any) {
    logger.error('发送消息失败:', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
