import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createRouteHandlerClient } from '@/lib/supabase/server';
import { OpenRouterClient } from '@/lib/ai/openrouter-client';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createRouteHandlerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { projectId, projectName } = await request.json();

    if (!projectId) {
      return NextResponse.json({ error: 'Project ID is required' }, { status: 400 });
    }

    // 获取项目数据
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // 获取任务数据
    const { data: tasks, error: tasksError } = await supabase
      .from('tasks')
      .select('*')
      .eq('project_id', projectId);

    if (tasksError) {
      return NextResponse.json({ error: 'Failed to fetch tasks' }, { status: 500 });
    }

    // 计算基础统计
    const totalTasks = tasks?.length || 0;
    const completedTasks = tasks?.filter(t => t.status === 'done').length || 0;  // 修正：使用'done'而不是'completed'
    const blockedTasks = tasks?.filter(t => t.status === 'blocked').length || 0;
    // 正确的进度计算：只排除规划中(planning)的任务
    const activeTasks = tasks?.filter(t => t.status !== 'planning').length || 0;
    const progressPercentage = activeTasks > 0 ? Math.round((completedTasks / activeTasks) * 100) : 0;

    // 计算逾期任务
    const now = new Date();
    const overdueTasks = tasks?.filter(t => {
      if (t.status === 'done') return false;  // 修正：使用'done'而不是'completed'
      if (!t.due_date) return false;
      return new Date(t.due_date) < now;
    }).length || 0;

    // 构建AI分析提示
    const analysisPrompt = `
作为项目管理AI助手，请分析以下项目的进度情况：

**项目信息:**
- 名称: ${projectName}
- 状态: ${project.status}
- 优先级: ${project.priority}
- 开始日期: ${project.start_date || '未设置'}
- 预计结束日期: ${project.estimated_end_date || '未设置'}
- 进度: ${progressPercentage}%

**任务统计:**
- 总任务数: ${totalTasks}
- 已完成: ${completedTasks}
- 阻塞中: ${blockedTasks}
- 逾期: ${overdueTasks}

**任务详情:**
${tasks?.map(t => `- ${t.name} (${t.status}, 优先级: ${t.priority})`).join('\n') || '无任务'}

请返回JSON格式的分析结果：
{
  "overallHealth": "excellent|good|warning|critical",
  "estimatedCompletion": "预计完成时间描述",
  "insights": [
    {
      "type": "success|warning|error|info",
      "title": "洞察标题",
      "description": "详细描述"
    }
  ],
  "recommendations": [
    "具体建议1",
    "具体建议2"
  ],
  "risks": [
    {
      "level": "high|medium|low",
      "description": "风险描述",
      "impact": "影响说明"
    }
  ]
}

分析要点:
1. 评估整体健康状况 (excellent: >80%完成且无阻塞, good: 60-80%, warning: 40-60%, critical: <40%或有严重阻塞)
2. 识别关键风险和阻塞点
3. 提供3-5条具体可执行的建议
4. 预测项目完成时间
5. 分析任务优先级分布是否合理
`;

    // 调用AI进行分析
    const client = new OpenRouterClient();
    const { result } = await client.analyzeWithRetry<any>(
      '你是一个专业的项目管理分析师，擅长识别项目风险和提供改进建议。',
      analysisPrompt,
      {
        temperature: 'quality_analysis', // 修复:使用正确的温度模式枚举值
        parseJson: true,
        maxRetries: 2,
      }
    );

    // 合并AI分析结果和基础统计
    const analysis = {
      overallHealth: result.overallHealth || 'good',
      progressPercentage,
      completedTasks,
      totalTasks,
      blockedTasks,
      overdueTasks,
      estimatedCompletion: result.estimatedCompletion || '基于当前进度预估',
      insights: result.insights || [],
      recommendations: result.recommendations || [],
      risks: result.risks || [],
    };

    return NextResponse.json({
      success: true,
      analysis,
    });
  } catch (error: any) {
    console.error('Progress analysis error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to analyze progress',
        details: error.message,
      },
      { status: 500 }
    );
  }
}