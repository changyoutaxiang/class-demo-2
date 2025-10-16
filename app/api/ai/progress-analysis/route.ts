import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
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
  const supabase = await createClient();

  try {
    // 用户身份验证
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (!user || authError) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { projectId } = await request.json();

    if (!projectId) {
      return NextResponse.json(
        { error: 'Project ID is required' },
        { status: 400 }
      );
    }

    // 获取项目数据
    const projectData = await fetchProjectData(projectId, supabase);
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

async function fetchProjectData(projectId: string, supabase: Awaited<ReturnType<typeof createClient>>): Promise<ProjectProgressData | null> {
  try {
    // 获取当前用户ID（用于权限验证）
    const { data: { user } } = await supabase.auth.getUser();

    // 获取项目基本信息（只查询用户自己的项目）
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
      .eq('created_by', user?.id || '')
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

  const completionRate = data.statistics.completionRate * 100;
  const blockedRate = data.statistics.inProgressTasks > 0
    ? (data.statistics.blockedTasks / (data.statistics.blockedTasks + data.statistics.inProgressTasks)) * 100
    : 0;
  const overdueRate = data.statistics.totalTasks > 0
    ? (data.statistics.overdueTasks / data.statistics.totalTasks) * 100
    : 0;

  const prompt = `你是资深项目管理分析师和风险评估专家，擅长项目健康度诊断和风险预测。

## 分析框架

### 1. 进度健康度评估
**完成率**: ${completionRate.toFixed(1)}%
- >90%: 优秀 / 70-90%: 良好 / 50-70%: 需改进 / <50%: 警惕

**阻塞率**: ${blockedRate.toFixed(1)}%
- <5%: 健康 / 5-10%: 低风险 / 10-15%: 中风险 / >15%: 高风险

**逾期率**: ${overdueRate.toFixed(1)}%
- <5%: 健康 / 5-15%: 需关注 / >15%: 严重

**工时效率**: ${(data.statistics.timeEfficiency * 100).toFixed(1)}%
- 0.8-1.2: 合理 / >1.2: 高估 / <0.8: 低估

### 2. 风险识别 (RAID框架)
- **R**isks: 进度、质量、资源、技术风险
- **A**ssumptions: 前提假设的验证
- **I**ssues: 当前阻碍和问题
- **D**ependencies: 外部依赖风险

### 3. 预测模型
基于当前进度和历史数据，预测:
- 完成日期
- 按时交付概率
- 可能延期天数

## 项目数据

【${data.project.name}】
- 状态:${data.project.status} | 优先级:${data.project.priority} | 进度:${data.project.progress_percentage}%
- 开始:${data.project.start_date || '未设置'} | 预计完成:${data.project.estimated_end_date || '未设置'}

**任务统计**:
- 总数:${data.statistics.totalTasks} | 完成:${data.statistics.completedTasks} | 进行中:${data.statistics.inProgressTasks}
- 阻塞:${data.statistics.blockedTasks} | 逾期:${data.statistics.overdueTasks}
- 完成率:${completionRate.toFixed(1)}% | 阻塞率:${blockedRate.toFixed(1)}% | 逾期率:${overdueRate.toFixed(1)}%
- 预估工时:${data.statistics.totalEstimatedHours}h | 实际:${data.statistics.totalActualHours}h | 效率:${(data.statistics.timeEfficiency * 100).toFixed(1)}%

**任务详情**:
${data.tasks.slice(0, 15).map(task =>
  `${task.name}[${task.status}] 优先级:${task.priority} 预估:${task.estimated_hours}h 实际:${task.actual_hours}h 完成:${task.due_date || '无'}`
).join('\n')}

## JSON Schema

\`\`\`json
{
  "overallRisk": "基于上述指标判断: low/medium/high/critical",
  "riskFactors": [
    {
      "type": "进度延迟/资源不足/质量问题/外部依赖",
      "severity": "low/medium/high",
      "description": "具体描述（不泛泛而谈）",
      "impact": "对项目的具体影响（量化）"
    }
  ],
  "recommendations": [
    "具体可执行的改进建议 - 预期效果: XX",
    "优先级排序的建议"
  ],
  "predictions": {
    "expectedCompletionDate": "基于当前进度预测的完成日期",
    "probabilityOfOnTimeCompletion": "0-1之间的概率",
    "estimatedDelayDays": "预计延期天数（可能为0或负数）"
  },
  "insights": {
    "strengths": ["项目优势（基于数据）"],
    "concerns": ["需要关注的问题（具体）"],
    "suggestions": ["改进建议（可执行）"]
  }
}
\`\`\`

请基于数据进行专业分析，只返回JSON，不要其他说明。`;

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

    const response = await callAIModel(messages, {
      temperature: 0.3,
      max_tokens: 2000,
      modelType: 'reasoning'
    });

    // 尝试解析JSON响应
    const parsedAnalysis = parseAIResponse(response.content);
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