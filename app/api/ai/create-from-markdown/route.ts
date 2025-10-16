import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createRouteHandlerClient } from '@/lib/supabase/server';
import { simplifiedGenerator } from '@/lib/ai/generation/simplified-generator';
import { simplifiedProjectCreator } from '@/lib/ai/generation/simplified-creator';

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
    const { markdown, conversationId, projectGroupId } = body;

    if (!markdown) {
      return NextResponse.json(
        { error: 'Markdown content is required' },
        { status: 400 }
      );
    }

    const structure = simplifiedGenerator.parseMarkdownToStructure(markdown);

    const result = await simplifiedProjectCreator.createProject(
      supabase,
      structure,
      user.id,
      conversationId,
      projectGroupId
    );

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      projectId: result.projectId,
      createdCounts: result.createdCounts
    });
  } catch (error: any) {
    console.error('Create from markdown error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to create project',
        details: error.message
      },
      { status: 500 }
    );
  }
}