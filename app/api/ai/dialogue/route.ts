import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { dialogueOrchestrator } from '@/lib/ai/dialogue';
import { AIDialogueRequest } from '@/types/ai-dialogue';
import { withAuth } from '@/lib/middleware/with-auth';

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

      const { error: dbError } = await supabase.from('ai_conversations').insert({
        id: response.conversationId,
        user_id: user.id,
        title: body.userMessage.slice(0, 50),
        metadata: {
          conversation_type: 'project_creation',
          status: 'active',
          quality_score: response.quality ? {
            // ConversationQuality 类型只有: clarity, depth, readiness, health, confidence
            clarity: response.quality.clarity || 0,
            depth: response.quality.depth || 0,
            readiness: response.quality.readiness || 0,
            health: response.quality.health || 0,
            confidence: response.quality.confidence || 0
          } : null
        } as any
      } as any);

      if (dbError) {
        console.error('Failed to save conversation:', dbError);
      }

      // 保存消息到 ai_messages 表
      await supabase.from('ai_messages').insert(
        messages.map(msg => ({
          conversation_id: response.conversationId,
          role: msg.role,
          content: msg.content
        })) as any
      );
    } else if (response.conversationId) {
      // 更新对话元数据
      const { data: currentConv } = await supabase
        .from('ai_conversations')
        .select('metadata')
        .eq('id', response.conversationId)
        .single();

      const updatedMetadata = {
        ...((currentConv as any)?.metadata as Record<string, any> || {}),
        quality_score: response.quality ? {
          // ConversationQuality 类型只有: clarity, depth, readiness, health, confidence
          clarity: response.quality.clarity || 0,
          depth: response.quality.depth || 0,
          readiness: response.quality.readiness || 0,
          health: response.quality.health || 0,
          confidence: response.quality.confidence || 0
        } : null
      } as any;

      const { error: dbError } = await (supabase
        .from('ai_conversations') as any)
        .update({
          metadata: updatedMetadata
        })
        .eq('id', response.conversationId)
        .eq('user_id', user.id);

      if (dbError) {
        console.error('Failed to update conversation:', dbError);
      }

      // 保存新消息
      await supabase.from('ai_messages').insert([
        {
          conversation_id: response.conversationId,
          role: 'user',
          content: body.userMessage
        },
        {
          conversation_id: response.conversationId,
          role: 'assistant',
          content: response.assistantMessage
        }
      ] as any);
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