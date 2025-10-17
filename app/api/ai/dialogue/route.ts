import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { dialogueOrchestrator } from '@/lib/ai/dialogue';
import { AIDialogueRequest } from '@/types/ai-dialogue';
import { withAuth } from '@/lib/middleware/with-auth';
import { ExtendedAIConversationInsert, ExtendedAIMessageInsert, formatQualityScore } from '@/lib/supabase/database-extensions';

export const POST = withAuth(async (request, { user, supabase }) => {
  try {

    const body: AIDialogueRequest = await request.json();

    if (!body.userMessage || body.userMessage.trim().length === 0) {
      return NextResponse.json(
        { error: 'User message is required' },
        { status: 400 }
      );
    }

    let fullConversationHistory = body.conversationHistory || [];

    if (body.conversationId) {
      // 从 ai_messages 表获取对话历史
      const { data: messages } = await supabase
        .from('ai_messages')
        .select('role, content')
        .eq('conversation_id', body.conversationId)
        .order('created_at', { ascending: true });

      if (messages && messages.length > 0) {
        fullConversationHistory = messages.map((msg: any) => ({
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
          timestamp: new Date().toISOString() // 添加必需的 timestamp 字段
        }));
      }
    }

    const requestWithFullHistory = {
      ...body,
      conversationHistory: fullConversationHistory,
    };

    const response = await dialogueOrchestrator.processMessage(requestWithFullHistory);

    if (response.conversationId && !body.conversationId) {
      const messages = [
        {
          role: 'user',
          content: body.userMessage,
          timestamp: new Date().toISOString(),
        },
        {
          role: 'assistant',
          content: response.assistantMessage,
          timestamp: new Date().toISOString(),
        },
      ];

      // 保存对话,包含 total_tokens_used
      const conversationData: ExtendedAIConversationInsert = {
        id: response.conversationId,
        user_id: user.id,
        title: body.userMessage.slice(0, 50),
        total_tokens_used: response.usage?.totalTokens ?? 0,
        metadata: {
          conversation_type: 'project_creation',
          status: 'active',
          quality_score: formatQualityScore(response.quality),
          usage: response.usage,
        },
      };
      const { error: dbError } = await supabase.from('ai_conversations').insert(conversationData as any);

      if (dbError) {
        console.error('Failed to save conversation:', dbError);
      }

      // 保存消息到 ai_messages 表,包含 token_count 和 model_used
      const messageData: ExtendedAIMessageInsert[] = messages.map((msg, index) => ({
        conversation_id: response.conversationId,
        role: msg.role as 'user' | 'assistant',
        content: msg.content,
        // assistant 消息包含 token 信息
        token_count: index === 1 ? (response.usage?.totalTokens ?? 0) : 0,
        model_used: index === 1 ? (response.modelUsed ?? null) : null,
        metadata: index === 1 ? { usage: response.usage } : null,
      }));
      await supabase.from('ai_messages').insert(messageData as any);
    } else if (response.conversationId) {
      // 更新对话元数据和累计 tokens
      const { data: currentConv } = await supabase
        .from('ai_conversations')
        .select('metadata, total_tokens_used')
        .eq('id', response.conversationId)
        .single();

      const currentMetadata = (currentConv as any)?.metadata as ExtendedAIConversationInsert['metadata'] ?? {};

      const updatedMetadata: ExtendedAIConversationInsert['metadata'] = {
        ...currentMetadata,
        quality_score: formatQualityScore(response.quality),
        usage: response.usage,
      };

      // 累加 total_tokens_used
      const currentTokens = (currentConv as any)?.total_tokens_used ?? 0;
      const newTotalTokens = currentTokens + (response.usage?.totalTokens ?? 0);

      const { error: dbError } = await supabase
        .from('ai_conversations')
        .update({
          metadata: updatedMetadata as any,
          total_tokens_used: newTotalTokens,
        })
        .eq('id', response.conversationId)
        .eq('user_id', user.id);

      if (dbError) {
        console.error('Failed to update conversation:', {
          conversationId: response.conversationId,
          userId: user.id,
          error: dbError,
          usage: response.usage,
          timestamp: new Date().toISOString(),
        });
      }

      // 保存新消息,包含 token 和 model 信息
      const newMessages: ExtendedAIMessageInsert[] = [
        {
          conversation_id: response.conversationId,
          role: 'user',
          content: body.userMessage,
        },
        {
          conversation_id: response.conversationId,
          role: 'assistant',
          content: response.assistantMessage,
          token_count: response.usage?.totalTokens ?? 0,
          model_used: response.modelUsed ?? null,
          metadata: { usage: response.usage },
        },
      ];
      await supabase.from('ai_messages').insert(newMessages as any);
    }

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('Dialogue API error:', error);
    return NextResponse.json(
      {
        error: 'Failed to process dialogue',
        details: error.message,
      },
      { status: 500 }
    );
  }
});

export const GET = withAuth(async (request, { user, supabase }) => {
  try {

    const url = new URL(request.url);
    const conversationId = url.searchParams.get('conversationId');

    if (!conversationId) {
      const { data, error } = await supabase
        .from('ai_conversations')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) {
        throw error;
      }

      return NextResponse.json({ conversations: data || [] });
    }

    const { data, error } = await supabase
      .from('ai_conversations')
      .select('*')
      .eq('id', conversationId)
      .eq('user_id', user.id)
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({ conversation: data });
  } catch (error: any) {
    console.error('Get conversation error:', error);
    return NextResponse.json(
      {
        error: 'Failed to get conversation',
        details: error.message,
      },
      { status: 500 }
    );
  }
});