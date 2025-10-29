import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { callAIModel, parseAIResponse } from '@/lib/ai/model-client';
import { getErrorMessage, isProjectWithTasks } from '@/lib/utils/type-guards';
import { Tables } from '@/lib/supabase/database.types';

// 定义项目查询结果类型
type ProjectWithTasksData = Tables<'projects'> & {
  project_groups?: { name: string } | null;
  tasks?: Array<
    Tables<'tasks'> & {
      subtasks?: Array<
        Tables<'subtasks'> & {
          subtask_dependencies?: Tables<'subtask_dependencies'>[];
        }
      >;
    }
  >;
};

interface RiskAlert {
  riskType: 'timeline' | 'resource' | 'quality' | 'scope' | 'dependency' | 'communication';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  impact: string;
  likelihood: number; // 0-100
  mitigation: string[];
  affectedTasks?: string[];
  estimatedDelayDays?: number;
  recommendedAction: string;
}

interface RiskAnalysis {
  overallRiskLevel: 'low' | 'medium' | 'high' | 'critical';
  riskScore: number; // 0-100
  alerts: RiskAlert[];
  summary: string;
  immediateActions: string[];
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { projectId } = await request.json();

    if (!projectId) {
      return NextResponse.json({ error: '缺少项目ID' }, { status: 400 });
    }

    // 获取项目完整信息
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select(`
        *,
        project_groups(name),
        tasks(
          *,
          subtasks(
            *,
            subtask_dependencies(*)
          )
        )
      `)
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: '项目不存在' }, { status: 404 });
    }

    // 生成风险分析
    const riskAnalysis = await analyzeProjectRisks(project);

    return NextResponse.json({
      success: true,
      analysis: riskAnalysis
    });

  } catch (error) {
    logger.error('Risk alert error:', getErrorMessage(error));
    return NextResponse.json(
      { error: '风险分析失败' },
      { status: 500 }
    );
  }
}

async function analyzeProjectRisks(projectData: unknown): Promise<RiskAnalysis> {
  // 验证项目数据类型
  if (!isProjectWithTasks(projectData)) {
    throw new Error('Invalid project data structure');
  }

  const project = projectData as ProjectWithTasksData;

  // 计算项目统计数据
  const totalTasks = project.tasks?.length || 0;
  const completedTasks = project.tasks?.filter(t => t.status === 'done').length || 0;
  const blockedTasks = project.tasks?.filter(t => t.status === 'blocked').length || 0;
  const overdueTasks = project.tasks?.filter(t =>
    t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done'
  ).length || 0;

  const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
  const blockageRate = totalTasks > 0 ? (blockedTasks / totalTasks) * 100 : 0;

  const prompt = `
作为一名资深的项目风险管理专家，请对以下项目进行全面的风险评估和预警。

项目信息：
- 名称：${project.name}
- 描述：${project.description}
- 目标：${project.goals}
- 状态：${project.status}
- 优先级：${project.priority}
- 开始日期：${project.start_date}
- 预计结束日期：${project.estimated_end_date}
- 实际完成日期：${project.actual_end_date || '未完成'}

项目统计：
- 总任务数：${totalTasks}
- 已完成：${completedTasks} (${completionRate.toFixed(1)}%)
- 阻塞中：${blockedTasks} (${blockageRate.toFixed(1)}%)
- 逾期任务：${overdueTasks}

任务详情：
${project.tasks?.map((task: any) =>
  `- ${task.name}
    状态：${task.status}
    优先级：${task.priority}
    完成日期：${task.due_date || '无'}
    预估工时：${task.estimated_hours || 0}小时
    实际工时：${task.actual_hours || 0}小时`
).join('\n\n') || '无任务'}

请识别项目中的所有潜在风险，并提供详细的风险评估。考虑以下风险维度：
1. 时间线风险：项目是否能按时完成
2. 资源风险：资源分配是否合理
3. 质量风险：是否存在质量隐患
4. 范围风险：需求变更和范围蔓延
5. 依赖风险：任务依赖关系问题
6. 沟通风险：团队协作和信息同步

请以JSON格式返回风险分析结果：
{
  "overallRiskLevel": "整体风险等级(low/medium/high/critical)",
  "riskScore": 风险评分(0-100),
  "alerts": [
    {
      "riskType": "风险类型(timeline/resource/quality/scope/dependency/communication)",
      "severity": "严重程度(low/medium/high/critical)",
      "title": "风险标题",
      "description": "风险详细描述",
      "impact": "潜在影响",
      "likelihood": 发生概率(0-100),
      "mitigation": ["缓解措施1", "缓解措施2"],
      "affectedTasks": ["受影响的任务名称"],
      "estimatedDelayDays": 预计延误天数(可选),
      "recommendedAction": "建议的立即行动"
    }
  ],
  "summary": "风险评估总结",
  "immediateActions": ["需要立即采取的行动1", "需要立即采取的行动2"]
}

只返回JSON，不要其他说明文字。
`;

  const messages = [
    {
      role: 'system' as const,
      content: '你是一个专业的项目风险管理专家，精通风险识别、评估和缓解策略，能够提供准确的风险预警和建议。'
    },
    {
      role: 'user' as const,
      content: prompt
    }
  ];

  try {
    const response = await callAIModel(messages, {
      temperature: 0.3,
      max_tokens: 3000,
      modelType: 'reasoning'
    });

    const parsed = parseAIResponse(response.content);
    if (parsed && parsed.overallRiskLevel) {
      return parsed as RiskAnalysis;
    }

    // 返回基于规则的风险分析
    return generateRuleBasedRiskAnalysis(project, {
      totalTasks,
      completedTasks,
      blockedTasks,
      overdueTasks,
      completionRate,
      blockageRate
    });
  } catch (error) {
    logger.error('AI risk analysis error:', error);
    return generateRuleBasedRiskAnalysis(project, {
      totalTasks,
      completedTasks,
      blockedTasks,
      overdueTasks,
      completionRate,
      blockageRate
    });
  }
}

function generateRuleBasedRiskAnalysis(
  project: ProjectWithTasksData,
  stats: {
    totalTasks: number;
    completedTasks: number;
    blockedTasks: number;
    overdueTasks: number;
    completionRate: number;
    blockageRate: number;
  }
): RiskAnalysis {
  const alerts: RiskAlert[] = [];
  let riskScore = 0;

  // 检查时间线风险
  if (project.estimated_end_date) {
    const daysUntilDeadline = Math.floor(
      (new Date(project.estimated_end_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    );

    if (daysUntilDeadline < 0 && project.status !== 'completed') {
      alerts.push({
        riskType: 'timeline',
        severity: 'critical',
        title: '项目已逾期',
        description: `项目已超过预计完成日期${Math.abs(daysUntilDeadline)}天`,
        impact: '影响项目信誉和后续计划',
        likelihood: 100,
        mitigation: ['重新评估项目范围', '增加资源投入', '调整交付计划'],
        recommendedAction: '立即与利益相关者沟通并制定恢复计划'
      });
      riskScore += 30;
    } else if (daysUntilDeadline < 7) {
      alerts.push({
        riskType: 'timeline',
        severity: 'high',
        title: '项目临近完成日期',
        description: `距离项目完成日期仅剩${daysUntilDeadline}天`,
        impact: '可能无法按时完成所有任务',
        likelihood: 80,
        mitigation: ['优先处理关键任务', '推迟非关键功能', '加班赶工'],
        recommendedAction: '立即审查并调整任务优先级'
      });
      riskScore += 20;
    }
  }

  // 检查阻塞风险
  if (stats.blockageRate > 20) {
    alerts.push({
      riskType: 'dependency',
      severity: stats.blockageRate > 30 ? 'high' : 'medium',
      title: '高阻塞率风险',
      description: `${stats.blockageRate.toFixed(1)}%的任务处于阻塞状态`,
      impact: '严重影响项目进度',
      likelihood: 100,
      mitigation: ['识别并解决阻塞原因', '重新分配资源', '调整任务依赖'],
      affectedTasks: project.tasks?.filter(t => t.status === 'blocked').map(t => t.name),
      recommendedAction: '立即召开会议解决阻塞问题'
    });
    riskScore += stats.blockageRate;
  }

  // 检查进度风险
  if (stats.completionRate < 30 && project.status === 'in_progress') {
    alerts.push({
      riskType: 'timeline',
      severity: 'medium',
      title: '进度缓慢',
      description: '项目完成率低于预期',
      impact: '可能无法按时完成项目',
      likelihood: 70,
      mitigation: ['增加人力投入', '简化任务', '提高工作效率'],
      recommendedAction: '审查项目计划并调整资源分配'
    });
    riskScore += 15;
  }

  // 检查逾期任务
  if (stats.overdueTasks > 0) {
    alerts.push({
      riskType: 'timeline',
      severity: stats.overdueTasks > 3 ? 'high' : 'medium',
      title: '存在逾期任务',
      description: `${stats.overdueTasks}个任务已超过完成日期`,
      impact: '影响项目整体进度',
      likelihood: 100,
      mitigation: ['立即处理逾期任务', '重新安排任务时间', '增加支持'],
      recommendedAction: '优先完成逾期任务'
    });
    riskScore += stats.overdueTasks * 5;
  }

  // 计算整体风险等级
  let overallRiskLevel: 'low' | 'medium' | 'high' | 'critical';
  if (riskScore >= 70) {
    overallRiskLevel = 'critical';
  } else if (riskScore >= 50) {
    overallRiskLevel = 'high';
  } else if (riskScore >= 30) {
    overallRiskLevel = 'medium';
  } else {
    overallRiskLevel = 'low';
  }

  // 生成立即行动建议
  const immediateActions: string[] = [];
  if (alerts.some(a => a.severity === 'critical')) {
    immediateActions.push('召开紧急会议评估项目状态');
  }
  if (stats.blockedTasks > 0) {
    immediateActions.push('解决所有阻塞问题');
  }
  if (stats.overdueTasks > 0) {
    immediateActions.push('处理逾期任务');
  }

  return {
    overallRiskLevel,
    riskScore: Math.min(100, riskScore),
    alerts,
    summary: `项目存在${alerts.length}个风险点，整体风险等级为${overallRiskLevel}，建议立即采取行动缓解风险。`,
    immediateActions
  };
}