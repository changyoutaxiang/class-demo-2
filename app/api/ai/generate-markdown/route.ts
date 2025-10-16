import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createRouteHandlerClient } from '@/lib/supabase/server';
import { simplifiedGenerator } from '@/lib/ai/generation/simplified-generator';
import { ConversationMessage } from '@/types/ai-dialogue';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createRouteHandlerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { conversationHistory, conversationId } = body;

    if (!conversationHistory || !Array.isArray(conversationHistory)) {
      return NextResponse.json(
        { error: 'Invalid conversation history' },
        { status: 400 }
      );
    }

    const messages: ConversationMessage[] = conversationHistory;

    const structure = await simplifiedGenerator.generateStructure(messages);

    const markdown = await simplifiedGenerator.generateMarkdown(structure);

    const { error: saveError } = await supabase
      .from('ai_generation_logs')
      .insert({
        conversation_id: conversationId,
        user_id: user.id,
        user_input: messages.map(m => m.content).join('\n'),
        generated_structure: structure,
        execution_status: 'pending',
        model_used: 'google/gemini-2.5-flash-preview-09-2025',
        created_at: new Date().toISOString()
      });

    if (saveError) {
      console.error('Failed to save generation log:', saveError);
    }

    return NextResponse.json({
      success: true,
      markdown,
      structure
    });
  } catch (error: any) {
    console.error('Generate markdown error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to generate markdown',
        details: error.message
      },
      { status: 500 }
    );
  }
}