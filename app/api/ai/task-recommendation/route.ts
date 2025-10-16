import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isProjectWithTasks } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { callAIModel, parseAIResponse } from '@/lib/ai/model-client';
import { Tables } from '@/lib/supabase/database.types';

// 定义项目查询结果类型
type ProjectWithTasksData = Tables<'projects'> & {
  project_groups?: { name: string } | null;
  tasks?: Tables<'tasks'>[];
};

interface TaskRecommendation {
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  estimatedHours: number;
  reason: string;
  suggestedOwner?: string;
  suggestedDueDate?: string;
  dependencies?: string[];
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { projectId } = await request.json();

    if (!projectId) {
      return NextResponse.json({ error: '缺少项目ID' }, { status: 400 });
    }

    // 获取项目信息和现有任务
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select(`
        *,
        tasks(
          *,
          subtasks(*)
        )
      `)
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: '项目不存在' }, { status: 404 });
    }

    // 分析项目并生成推荐
    const recommendations = await generateTaskRecommendations(project);

    return NextResponse.json({
      success: true,
      recommendations
    });

  } catch (error) {
    console.error('Task recommendation error:', error);
    return NextResponse.json(
      { error: '生成任务推荐失败' },
      { status: 500 }
    );
  }
}

async function generateTaskRecommendations(project: ProjectWithTasksData): Promise<TaskRecommendation[]> {
  const prompt = `
作为一名专业的项目管理专家，请根据以下项目信息生成智能任务推荐。

项目信息：
- 名称：${project.name}
- 描述：${project.description}
- 目标：${project.goals}
- 状态：${project.status}
- 优先级：${project.priority}
- 开始日期：${project.start_date}
- 预计结束日期：${project.estimated_end_date}

现有任务数量：${project.tasks?.length || 0}
已完成任务：${project.tasks?.filter((t: any) => t.status === 'done').length || 0}
进行中任务：${project.tasks?.filter((t: any) => t.status === 'in_progress').length || 0}

现有任务清单：
${project.tasks?.map((task: any) => `- ${task.name} (${task.status})`).join('\n') || '无'}

请根据项目的当前状态和进展，推荐3-5个应该添加的新任务。考虑以下因素：
1. 项目目标的实现路径
2. 关键里程碑和交付物
3. 风险管理和质量保证
4. 团队协作和沟通需求
5. 常见的遗漏任务

请以JSON格式返回推荐的任务列表：
{
  "recommendations": [
    {
      "title": "任务标题",
      "description": "任务详细描述",
      "priority": "任务优先级(low/medium/high/urgent)",
      "estimatedHours": 预估工时(数字),
      "reason": "推荐理由",
      "suggestedOwner": "建议负责人（可选）",
      "suggestedDueDate": "建议完成日期（可选，ISO格式）",
      "dependencies": ["依赖的现有任务名称（可选）"]
    }
  ]
}

只返回JSON，不要其他说明文字。
`;

  const messages = [
    {
      role: 'system' as const,
      content: '你是一个专业的项目管理AI助手，精通项目管理最佳实践，能够根据项目情况提供精准的任务建议。'
    },
    {
      role: 'user' as const,
      content: prompt
    }
  ];

  try {
    const response = await callAIModel(messages, {
      temperature: 0.7,
      max_tokens: 2000,
      modelType: 'reasoning'
    });

    const parsed = parseAIResponse(response.content);
    if (parsed && parsed.recommendations) {
      return parsed.recommendations;
    }

    // 返回默认推荐
    return getDefaultRecommendations(project);
  } catch (error) {
    console.error('AI recommendation error:', error);
    return getDefaultRecommendations(project);
  }
}

function getDefaultRecommendations(project: ProjectWithTasksData): TaskRecommendation[] {
  const recommendations: TaskRecommendation[] = [];

  // 根据项目状态提供默认推荐
  if (project.status === 'planning') {
    recommendations.push({
      title: '制定详细项目计划',
      description: '创建详细的项目执行计划，包括时间线、资源分配和关键里程碑',
      priority: 'high',
      estimatedHours: 8,
      reason: '项目处于规划阶段，需要明确的执行计划'
    });

    recommendations.push({
      title: '进行需求分析',
      description: '深入分析项目需求，确保所有利益相关者的需求都被考虑',
      priority: 'high',
      estimatedHours: 12,
      reason: '需求分析是项目成功的基础'
    });
  }

  if (project.status === 'in_progress') {
    recommendations.push({
      title: '定期进度回顾',
      description: '组织每周进度回顾会议，跟踪项目进展和解决问题',
      priority: 'medium',
      estimatedHours: 2,
      reason: '保持项目进度透明，及时发现和解决问题'
    });

    recommendations.push({
      title: '风险评估与管理',
      description: '识别项目潜在风险，制定风险缓解计划',
      priority: 'medium',
      estimatedHours: 4,
      reason: '主动管理风险，避免项目延期或超支'
    });
  }

  // 通用推荐
  if (!project.tasks?.some((t: any) => t.name.includes('文档'))) {
    recommendations.push({
      title: '编写项目文档',
      description: '创建和维护项目相关文档，包括技术文档和用户手册',
      priority: 'low',
      estimatedHours: 6,
      reason: '文档是项目交付的重要组成部分'
    });
  }

  if (!project.tasks?.some((t: any) => t.name.includes('测试'))) {
    recommendations.push({
      title: '制定测试计划',
      description: '创建全面的测试计划，确保项目质量',
      priority: 'medium',
      estimatedHours: 8,
      reason: '测试是保证项目质量的关键环节'
    });
  }

  return recommendations;
}