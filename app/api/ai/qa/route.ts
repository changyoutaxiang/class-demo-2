import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// POST - AI问答
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      question,
      session_id,
      context_sources = [],
      scope_level,
      project_group_id,
      project_id,
      task_id
    } = await request.json();

    if (!question?.trim()) {
      return NextResponse.json(
        { error: '问题不能为空' },
        { status: 400 }
      );
    }

    const startTime = Date.now();

    // 如果没有提供session_id，使用默认会话
    const finalSessionId = session_id || '00000000-0000-0000-0000-000000000001';

    // 第一步：从知识库搜索相关内容
    let relevantKnowledge: any[] = [];

    try {
      // 简单的关键词匹配搜索（后期可以升级为向量搜索）
      const searchTerms = question
        .toLowerCase()
        .split(/[\s\p{P}]+/u)
        .filter(term => term.length > 1)
        .slice(0, 5); // 取前5个关键词

      if (searchTerms.length > 0) {
        // 构建搜索条件
        let query = supabase
          .from('knowledge_base')
          .select('*')
          .limit(10);

        // 使用text search或者ilike进行模糊匹配
        const searchCondition = searchTerms
          .map(term => `content.ilike.%${term}%`)
          .join(',');

        // 根据层级过滤搜索范围
        if (scope_level && scope_level !== 'all') {
          const sourceIds: string[] = [];

          if (scope_level === 'task' && task_id) {
            sourceIds.push(task_id);
            query = query.eq('source_type', 'task').in('source_id', sourceIds);
          } else if (scope_level === 'project' && project_id) {
            // 获取项目相关的所有数据
            sourceIds.push(project_id);

            // 获取项目下的任务
            const { data: projectTasks } = await supabase
              .from('tasks')
              .select('id')
              .eq('project_id', project_id);

            if (projectTasks) {
              sourceIds.push(...projectTasks.map(t => t.id));
            }

            query = query.in('source_id', sourceIds);
          } else if (scope_level === 'project_group' && project_group_id) {
            // 获取项目组下的所有项目
            const { data: groupProjects } = await supabase
              .from('projects')
              .select('id')
              .eq('project_group_id', project_group_id);

            if (groupProjects) {
              sourceIds.push(...groupProjects.map(p => p.id));

              // 获取这些项目下的所有任务
              const { data: groupTasks } = await supabase
                .from('tasks')
                .select('id')
                .in('project_id', groupProjects.map(p => p.id));

              if (groupTasks) {
                sourceIds.push(...groupTasks.map(t => t.id));
              }

              query = query.in('source_id', sourceIds);
            }
          }
        }

        const { data: searchResults, error: searchError } = await query
          .or(searchCondition);

        if (!searchError && searchResults) {
          relevantKnowledge = searchResults;
        }
      }
    } catch (searchError) {
      console.error('知识库搜索失败:', searchError);
    }

    // 第二步：构建AI提示词
    let contextText = '';
    const usedSources: any[] = [];

    if (relevantKnowledge.length > 0) {
      contextText = '参考以下项目信息：\n\n';
      relevantKnowledge.forEach((item, index) => {
        contextText += `${index + 1}. 【${item.source_type}】${item.title}\n`;
        contextText += `   ${item.content}\n\n`;

        usedSources.push({
          id: item.id,
          source_type: item.source_type,
          source_id: item.source_id,
          title: item.title
        });
      });
    }

    // 第三步：调用AI API
    const systemPrompt = `你是一个专业的项目管理助手。请基于提供的项目信息回答用户问题。

回答要求：
1. 优先使用提供的项目信息进行回答
2. 如果信息不足，给出合理的项目管理建议
3. 回答要专业、准确、有针对性
4. 如果涉及具体数据，要明确标明来源
5. 保持简洁明了，突出重点

${contextText}`;

    const userMessage = `用户问题：${question}

请基于上述项目信息回答问题。如果相关信息不足，请给出专业的项目管理建议。`;

    let aiResponse = '';
    let tokenUsage = { input: 0, output: 0, total: 0 };

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'anthropic/claude-3.5-sonnet',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage }
          ],
          max_tokens: 2000,
          temperature: 0.7
        })
      });

      if (!response.ok) {
        throw new Error(`AI API请求失败: ${response.statusText}`);
      }

      const aiResult = await response.json();

      if (aiResult.choices && aiResult.choices[0]) {
        aiResponse = aiResult.choices[0].message.content;
      } else {
        throw new Error('AI响应格式异常');
      }

      // 记录token使用情况
      if (aiResult.usage) {
        tokenUsage = {
          input: aiResult.usage.prompt_tokens || 0,
          output: aiResult.usage.completion_tokens || 0,
          total: aiResult.usage.total_tokens || 0
        };
      }

    } catch (aiError) {
      console.error('AI API调用失败:', aiError);
      aiResponse = '抱歉，AI服务暂时不可用。请稍后再试。';
    }

    const endTime = Date.now();
    const processingTime = endTime - startTime;

    // 第四步：保存对话记录
    const { data: conversation, error: saveError } = await supabase
      .from('qa_conversations')
      .insert({
        session_id: finalSessionId,
        user_question: question,
        ai_response: aiResponse,
        context_sources: usedSources,
        processing_time: processingTime,
        token_usage: tokenUsage
      })
      .select()
      .single();

    if (saveError) {
      console.error('保存对话记录失败:', saveError);
    }

    return NextResponse.json({
      response: aiResponse,
      sources: usedSources,
      processing_time: processingTime,
      conversation_id: conversation?.id,
      session_id: finalSessionId
    });

  } catch (error) {
    console.error('AI问答错误:', error);
    return NextResponse.json(
      { error: '问答服务异常' },
      { status: 500 }
    );
  }
}

// GET - 获取对话历史
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('session_id');
    const limit = parseInt(searchParams.get('limit') || '20');

    let query = supabase
      .from('qa_conversations')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (sessionId) {
      query = query.eq('session_id', sessionId);
    }

    const { data: conversations, error } = await query;

    if (error) {
      throw error;
    }

    return NextResponse.json(conversations || []);

  } catch (error) {
    console.error('获取对话历史失败:', error);
    return NextResponse.json(
      { error: '获取对话历史失败' },
      { status: 500 }
    );
  }
}

// PUT - 评价回答质量
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { conversation_id, rating } = await request.json();

    if (!conversation_id || !rating || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: '参数错误' },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from('qa_conversations')
      .update({ response_rating: rating })
      .eq('id', conversation_id);

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('评价回答失败:', error);
    return NextResponse.json(
      { error: '评价回答失败' },
      { status: 500 }
    );
  }
}