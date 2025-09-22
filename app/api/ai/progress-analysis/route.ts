import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';
import { callAIModel, parseAIResponse } from '@/lib/ai/model-client';

interface ProjectProgressData {
  project: {
    id: string;
    name: string;
    description?: string;
    start_date?: string;
    estimated_end_date?: string;
    status: string;
    priority: string;
    progress_percentage: number;
  };
  tasks: Array<{
    id: string;
    name: string;
    status: string;
    priority: string;
    estimated_hours: number;
    actual_hours: number;
    start_date?: string;
    due_date?: string;
  }>;
  statistics: {
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    blockedTasks: number;
    overdueTasks: number;
    totalEstimatedHours: number;
    totalActualHours: number;
    completionRate: number;
    timeEfficiency: number;
  };
}

interface ProgressAnalysis {
  overallRisk: 'low' | 'medium' | 'high' | 'critical';
  riskFactors: Array<{
    type: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
    impact: string;
  }>;
  recommendations: string[];
  predictions: {
    expectedCompletionDate?: string;
    probabilityOfOnTimeCompletion: number;
    estimatedDelayDays?: number;
  };
  insights: {
    strengths: string[];
    concerns: string[];
    suggestions: string[];
  };
}

export async function POST(request: NextRequest) {
  try {
    const { projectId } = await request.json();

    if (!projectId) {
      return NextResponse.json(
        { error: 'Project ID is required' },
        { status: 400 }
      );
    }

    // 获取项目数据
    const projectData = await fetchProjectData(projectId);
    if (!projectData) {
      return NextResponse.json(
        { error: 'Project not found' },
        { status: 404 }
      );
    }

    // 调用AI分析
    const analysis = await analyzeProjectProgress(projectData);

    return NextResponse.json({ analysis });
  } catch (error) {
    console.error('Progress analysis error:', error);
    return NextResponse.json(
      { error: 'Failed to analyze project progress' },
      { status: 500 }
    );
  }
}

async function fetchProjectData(projectId: string): Promise<ProjectProgressData | null> {
  try {
    // 获取项目基本信息
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select(`
        id,
        name,
        description,
        start_date,
        estimated_end_date,
        status,
        priority,
        progress_percentage
      `)
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      throw new Error('Project not found');
    }

    // 获取项目任务
    const { data: tasks, error: tasksError } = await supabase
      .from('tasks')
      .select(`
        id,
        name,
        status,
        priority,
        estimated_hours,
        actual_hours,
        start_date,
        due_date
      `)
      .eq('project_id', projectId);

    if (tasksError) {
      throw new Error('Failed to fetch tasks');
    }

    const taskList = tasks || [];

    // 计算统计数据
    const statistics = calculateStatistics(taskList);

    return {
      project,
      tasks: taskList,
      statistics
    };
  } catch (error) {
    console.error('Error fetching project data:', error);
    return null;
  }
}

function calculateStatistics(tasks: any[]) {
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.status === 'done').length;
  const inProgressTasks = tasks.filter(t => t.status === 'in_progress').length;
  const blockedTasks = tasks.filter(t => t.status === 'blocked').length;

  const today = new Date();
  const overdueTasks = tasks.filter(t =>
    t.due_date &&
    new Date(t.due_date) < today &&
    t.status !== 'done'
  ).length;

  const totalEstimatedHours = tasks.reduce((sum, t) => sum + (t.estimated_hours || 0), 0);
  const totalActualHours = tasks.reduce((sum, t) => sum + (t.actual_hours || 0), 0);

  const completionRate = totalTasks > 0 ? completedTasks / totalTasks : 0;
  const timeEfficiency = totalActualHours > 0 ? totalEstimatedHours / totalActualHours : 0;

  return {
    totalTasks,
    completedTasks,
    inProgressTasks,
    blockedTasks,
    overdueTasks,
    totalEstimatedHours,
    totalActualHours,
    completionRate,
    timeEfficiency
  };
}

async function analyzeProjectProgress(data: ProjectProgressData): Promise<ProgressAnalysis> {

  const prompt = `作为一名专业的项目管理分析师，请分析以下项目数据并提供深入的进度分析：

项目信息：
- 项目名称：${data.project.name}
- 描述：${data.project.description || '无'}
- 状态：${data.project.status}
- 优先级：${data.project.priority}
- 进度百分比：${data.project.progress_percentage}%
- 开始日期：${data.project.start_date || '未设置'}
- 预计结束日期：${data.project.estimated_end_date || '未设置'}

任务统计：
- 总任务数：${data.statistics.totalTasks}
- 已完成：${data.statistics.completedTasks}
- 进行中：${data.statistics.inProgressTasks}
- 阻塞中：${data.statistics.blockedTasks}
- 逾期任务：${data.statistics.overdueTasks}
- 完成率：${(data.statistics.completionRate * 100).toFixed(1)}%
- 预估总工时：${data.statistics.totalEstimatedHours}小时
- 实际工时：${data.statistics.totalActualHours}小时
- 时间效率：${(data.statistics.timeEfficiency * 100).toFixed(1)}%

任务详情：
${data.tasks.map(task => `
- ${task.name}：${task.status}，优先级${task.priority}，预估${task.estimated_hours}h，实际${task.actual_hours}h，截止日期${task.due_date || '未设置'}`).join('')}

请提供以下JSON格式的分析结果：
{
  "overallRisk": "low|medium|high|critical",
  "riskFactors": [
    {
      "type": "风险类型(如：进度延迟、资源不足、质量问题等)",
      "severity": "low|medium|high",
      "description": "具体描述",
      "impact": "对项目的影响"
    }
  ],
  "recommendations": [
    "具体的改进建议1",
    "具体的改进建议2"
  ],
  "predictions": {
    "expectedCompletionDate": "预计完成日期(YYYY-MM-DD格式，可选)",
    "probabilityOfOnTimeCompletion": 0.85,
    "estimatedDelayDays": 5
  },
  "insights": {
    "strengths": ["项目优势1", "项目优势2"],
    "concerns": ["关注点1", "关注点2"],
    "suggestions": ["改进建议1", "改进建议2"]
  }
}

请基于数据进行深入分析，提供实用的洞察和建议。`;

  try {
    const messages = [
      {
        role: 'system' as const,
        content: '你是一名专业的项目管理分析师，擅长分析项目进度和识别风险。'
      },
      {
        role: 'user' as const,
        content: prompt
      }
    ];

    const content = await callAIModel(messages, {
      temperature: 0.3,
      max_tokens: 2000,
      modelType: 'reasoning'
    });

    // 尝试解析JSON响应
    const parsedAnalysis = parseAIResponse(content);
    if (parsedAnalysis) {
      return parsedAnalysis;
    }

    // 如果无法解析JSON，返回默认分析
    return {
      overallRisk: 'medium' as const,
      riskFactors: [
        {
          type: '分析解析错误',
          severity: 'medium' as const,
          description: 'AI分析结果解析失败，建议手动检查项目状态',
          impact: '无法提供详细的自动分析'
        }
      ],
      recommendations: [
        '请检查项目的关键任务状态',
        '确保资源分配合理',
        '定期跟进项目进度'
      ],
      predictions: {
        probabilityOfOnTimeCompletion: 0.5
      },
      insights: {
        strengths: ['项目已启动'],
        concerns: ['AI分析结果解析失败'],
        suggestions: ['建议手动review项目状态']
      }
    };
  } catch (error) {
    console.error('AI analysis error:', error);
    throw error;
  }
}