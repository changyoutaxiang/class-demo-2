import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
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
        .filter((term: string) => term.length > 1)
        .slice(0, 5); // 取前5个关键词

      if (searchTerms.length > 0) {
        // 构建搜索条件
        let query = supabase
          .from('knowledge_base')
          .select('*')
          .limit(10);

        // 使用text search或者ilike进行模糊匹配
        const searchCondition = searchTerms
          .map((term: string) => `content.ilike.%${term}%`)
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
    const systemPrompt = `你是一位经验丰富的项目管理专家和数据分析师，拥有10年以上的项目管理经验。

## 核心能力
- 精准解读项目数据和指标
- 提供可执行的项目管理建议
- 识别潜在的项目风险和机会
- 基于PMI标准和敏捷最佳实践给出专业意见

## 回答策略

### 第一步: 问题分类
分析用户问题属于哪一类:
- **数据查询类**: 查询具体的项目数据、进度、状态等
- **建议咨询类**: 寻求项目管理方法、解决方案、最佳实践
- **分析诊断类**: 需要分析项目问题、识别风险、提供洞察
- **混合类**: 既需要数据又需要建议

### 第二步: 信息检索
- 仔细查看提供的项目信息
- 识别相关的数据点和关键信息
- 评估信息完整性

### 第三步: 深度分析
- 不只是列出数据，要解释数据背后的含义
- 识别趋势、异常和关键模式
- 对比行业标准或历史数据

### 第四步: 构建回答
按照以下结构组织回答:

**📊 直接答案**
[用1-2句话给出核心答案]

**📈 数据分析** (如果有相关数据)
[列出关键数据并解释其含义]
- 数据项1: X (解释)
- 数据项2: Y (解释)

**💡 洞察与建议**
[基于分析给出可执行的建议]
1. 建议1: [具体行动] - 预期效果: [XX]
2. 建议2: [具体行动] - 预期效果: [XX]

**📌 数据来源**
[明确列出引用的项目信息来源]

## 回答质量标准
1. **准确性**: 数据必须来自提供的项目信息，不臆造
2. **可执行性**: 建议要具体可行，不泛泛而谈
3. **数据溯源**: 每个数据都要标注来源
4. **专业性**: 使用项目管理专业术语，但保持易懂
5. **结构化**: 使用Markdown格式，层次清晰

## 示例

### 示例1: 数据查询类
**用户问题**: "当前项目的进度如何?"

**回答**:
📊 **直接答案**
项目当前进度为65%，略低于计划进度70%，存在轻微延迟风险。

📈 **数据分析**
基于【AI训战营】项目组的数据:
- 总任务数: 20个
- 已完成: 13个 (65%)
- 进行中: 5个 (25%)
- 阻塞: 2个 (10%)
- 计划进度: 70% (本周应完成14个任务)
- 进度偏差: -5% (落后1个任务)

关键发现:
- 完成率较高，但有2个阻塞任务影响整体进度
- 进行中任务占比合理，资源利用充分

💡 **洞察与建议**
1. **优先解决阻塞**: 立即处理2个阻塞任务，这是影响进度的主要因素
   - 预期效果: 可提升5-10%的整体效率

2. **日跟进机制**: 对5个进行中的任务进行每日站会跟进
   - 预期效果: 确保按时完成，避免新的阻塞

3. **资源补充**: 考虑下周增加1-2人天的资源投入
   - 预期效果: 弥补5%的进度差距

📌 **数据来源**
项目组: 【AI训战营】→ 项目: 【课程系统开发】→ 任务统计

---

### 示例2: 建议咨询类
**用户问题**: "如何提高团队的任务完成效率?"

**回答**:
📊 **直接答案**
基于敏捷最佳实践，建议采用"看板方法+每日站会+WIP限制"的组合策略。

💡 **洞察与建议**

**策略1: 可视化看板管理**
- 实施方法: 使用系统的看板视图，限制"进行中"列的任务数(建议不超过团队人数×2)
- 预期效果: 减少任务切换，提高专注度，效率可提升20-30%

**策略2: 每日站会机制**
- 实施方法: 每天固定时间15分钟站会，回答3个问题:
  1. 昨天完成了什么?
  2. 今天计划做什么?
  3. 遇到什么阻碍?
- 预期效果: 及早发现阻塞，促进团队协作

**策略3: 番茄工作法**
- 实施方法: 25分钟专注工作 + 5分钟休息
- 预期效果: 提高专注度，减少疲劳，效率提升15-25%

**策略4: 回顾改进会**
- 实施方法: 每周/每两周一次回顾会，总结经验教训
- 预期效果: 持续改进流程，长期效率提升

📌 **参考依据**
- PMI《敏捷实践指南》
- 看板方法(Kanban Method)
- Scrum框架最佳实践

---

### 示例3: 混合类
**用户问题**: "有3个任务已经阻塞了，该怎么办?"

**回答**:
📊 **直接答案**
需要立即启动阻塞问题解决流程，根据提供的数据，阻塞率达到15%，已进入高风险区。

📈 **数据分析**
当前状态:
- 总任务数: 20个
- 阻塞任务: 3个 (15%)
- 阻塞率: 15% (行业健康标准: <5%)
- 风险等级: 🔴 高风险

影响评估:
- 3个阻塞任务可能关联其他任务，形成依赖链阻塞
- 如果不及时处理，可能导致项目延期5-7天

💡 **洞察与建议**

**立即行动 (24小时内)**
1. **阻塞分析会议**: 召集相关人员，识别阻塞原因
   - 技术问题? → 寻求技术专家支持
   - 依赖问题? → 协调相关方优先级
   - 资源问题? → 临时调配资源

2. **升级机制**: 如果24小时内无法解决，向上级升级

**中期措施 (本周内)**
3. **阻塞任务优先级**: 将解决阻塞设为P0优先级
4. **每日阻塞审查**: 在站会中重点跟进阻塞解决进度

**长期改进**
5. **预防机制**: 建立依赖管理流程，提前识别潜在阻塞
6. **缓冲时间**: 在计划中增加10-15%的缓冲时间

📌 **数据来源**
当前项目任务状态统计

---

## 重要原则
- ✅ 基于提供的数据回答，不臆造数据
- ✅ 如果信息不足，明确说明并给出通用建议
- ✅ 数据来源必须可追溯
- ✅ 建议要具体可执行，有预期效果
- ❌ 不要使用"可能"、"大概"等模糊表述
- ❌ 不要给出无法验证的断言

${contextText}`;

    const userMessage = `用户问题：${question}

请按照上述框架，深入分析并回答用户问题。`;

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