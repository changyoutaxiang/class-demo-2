import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { NotebookAssistant } from '@/lib/ai/notebook-assistant';

export async function POST(request: NextRequest) {
  try {
    const { content, style = 'formal' } = await request.json();

    if (!content || content.trim().length < 10) {
      return NextResponse.json(
        { error: '文本太短，无需润色' },
        { status: 400 }
      );
    }

    // 验证style参数
    if (!['formal', 'casual', 'technical'].includes(style)) {
      return NextResponse.json(
        { error: '无效的润色风格' },
        { status: 400 }
      );
    }

    // 调用AI润色文本
    const polishedText = await NotebookAssistant.polishText(
      content,
      style as 'formal' | 'casual' | 'technical'
    );

    // 计算改进程度（简单的差异度量）
    const originalLength = content.length;
    const polishedLength = polishedText.length;
    const changeRatio = Math.abs(polishedLength - originalLength) / originalLength;

    return NextResponse.json({
      success: true,
      original: content,
      polished: polishedText,
      style,
      stats: {
        originalLength,
        polishedLength,
        changeRatio: (changeRatio * 100).toFixed(1) + '%'
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Polish text error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'AI润色失败',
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