import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { ConversationService } from '@/lib/ai/conversation';

/**
 * GET /api/ai/conversations/[id]/contexts
 * 获取对话的上下文列表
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
    const contexts = await conversationService.getConversationContexts(id);

    // 获取上下文的详细信息（项目名称或任务名称）
    const enrichedContexts = await Promise.all(
      contexts.map(async (ctx) => {
        try {
          if (ctx.context_type === 'project') {
            const { data: project } = await supabase
              .from('projects')
              .select('id, name, status, priority')
              .eq('id', ctx.context_id)
              .single();

            return {
              ...ctx,
              details: project || null,
            };
          } else if (ctx.context_type === 'task') {
            const { data: task } = await supabase
              .from('tasks')
              .select('id, name, status, priority, project:projects(id, name)')
              .eq('id', ctx.context_id)
              .single();

            return {
              ...ctx,
              details: task || null,
            };
          }
          return ctx;
        } catch (error) {
          logger.error('获取上下文详情失败:', error);
          return ctx;
        }
      })
    );

    return NextResponse.json({ contexts: enrichedContexts });
  } catch (error: any) {
    logger.error('获取上下文列表失败:', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}

/**
 * POST /api/ai/conversations/[id]/contexts
 * 添加上下文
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
    const { contextType, contextId } = body;

    // 验证参数
    if (!contextType || !contextId) {
      return NextResponse.json(
        { error: '上下文类型和 ID 不能为空' },
        { status: 400 }
      );
    }

    if (!['project', 'task'].includes(contextType)) {
      return NextResponse.json(
        { error: '无效的上下文类型' },
        { status: 400 }
      );
    }

    const { id } = await params;
    const conversationService = new ConversationService();

    // 检查对话权限
    const conversation = await conversationService.getConversation(id);
    if (conversation.user_id !== user.id) {
      return NextResponse.json({ error: '无权访问' }, { status: 403 });
    }

    // 验证上下文是否存在
    if (contextType === 'project') {
      const { data: project } = await supabase
        .from('projects')
        .select('id')
        .eq('id', contextId)
        .single();

      if (!project) {
        return NextResponse.json({ error: '项目不存在' }, { status: 404 });
      }
    } else if (contextType === 'task') {
      const { data: task } = await supabase
        .from('tasks')
        .select('id')
        .eq('id', contextId)
        .single();

      if (!task) {
        return NextResponse.json({ error: '任务不存在' }, { status: 404 });
      }
    }

    const context = await conversationService.addContext(
      id,
      contextType,
      contextId
    );

    return NextResponse.json({ context }, { status: 201 });
  } catch (error: any) {
    logger.error('添加上下文失败:', error);

    // 处理唯一约束违反（重复添加）
    if (error.message.includes('unique')) {
      return NextResponse.json(
        { error: '该上下文已经添加过了' },
        { status: 409 }
      );
    }

    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
