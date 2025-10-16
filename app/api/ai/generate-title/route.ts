import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { NotebookAssistant } from '@/lib/ai/notebook-assistant';

export async function POST(request: NextRequest) {
  try {
    const { content } = await request.json();

    if (!content || content.trim().length < 10) {
      return NextResponse.json(
        { error: '内容太短，无法生成标题' },
        { status: 400 }
      );
    }

    // 调用AI生成标题
    const title = await NotebookAssistant.generateTitle(content);

    return NextResponse.json({
      success: true,
      title,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Generate title error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'AI生成标题失败',
        success: false
      },
      { status: 500 }
    );
  }
}

// OPTIONS请求处理（CORS）
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}