import { NextRequest, NextResponse } from 'next/server';
import { dialogueOrchestrator } from '@/lib/ai/dialogue';
import { AIDialogueRequest } from '@/types/ai-dialogue';
import { createRouteHandlerClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createRouteHandlerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body: AIDialogueRequest = await request.json();

    if (!body.userMessage || body.userMessage.trim().length === 0) {
      return NextResponse.json(
        { error: 'User message is required' },
        { status: 400 }
      );
    }

    let fullConversationHistory = body.conversationHistory || [];

    if (body.conversationId) {
      const { data: existingConv } = await supabase
        .from('ai_conversations')
        .select('messages')
        .eq('id', body.conversationId)
        .eq('user_id', user.id)
        .single();

      if (existingConv?.messages) {
        fullConversationHistory = existingConv.messages;
      }
    }

    const requestWithFullHistory = {
      ...body,
      conversationHistory: fullConversationHistory,
    };

    const response = await dialogueOrchestrator.processMessage(requestWithFullHistory);

    if (response.conversationId && !body.conversationId) {
      const { error: dbError } = await supabase.from('ai_conversations').insert({
        id: response.conversationId,
        user_id: user.id,
        conversation_type: 'project_creation',
        status: 'active',
        messages: [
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
        ],
        quality_score: response.quality,
      });

      if (dbError) {
        console.error('Failed to save conversation:', dbError);
      }
    } else if (response.conversationId) {
      const allMessages = [
        ...(body.conversationHistory || []),
        {
          role: 'user' as const,
          content: body.userMessage,
          timestamp: new Date().toISOString(),
        },
        {
          role: 'assistant' as const,
          content: response.assistantMessage,
          timestamp: new Date().toISOString(),
        },
      ];

      const messages = allMessages.slice(-20);

      const { error: dbError } = await supabase
        .from('ai_conversations')
        .update({
          messages,
          quality_score: response.quality,
          updated_at: new Date().toISOString(),
        })
        .eq('id', response.conversationId)
        .eq('user_id', user.id);

      if (dbError) {
        console.error('Failed to update conversation:', dbError);
      }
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
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createRouteHandlerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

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
}