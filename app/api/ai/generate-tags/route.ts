import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { NotebookAssistant } from '@/lib/ai/notebook-assistant';

export async function POST(request: NextRequest) {
  try {
    const { content, title, notebookType } = await request.json();

    if (!content || content.trim().length < 20) {
      return NextResponse.json(
        { error: '内容太短，无法生成标签' },
        { status: 400 }
      );
    }

    // 调用 AI 生成标签
    const tags = await NotebookAssistant.generateTags(
      content,
      title,
      notebookType
    );

    return NextResponse.json({
      success: true,
      tags,
      count: tags.length,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Generate tags error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'AI生成标签失败',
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
