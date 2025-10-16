import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { callAIModel, parseAIResponse } from '@/lib/ai/model-client';

interface ReportData {
  projectGroups: Array<{
    id: string;
    name: string;
    projects: Array<{
      id: string;
      name: string;
      status: string;
      priority: string;
      progress_percentage: number;
      tasks: Array<{
        id: string;
        name: string;
        status: string;
        priority: string;
        estimated_hours: number;
        actual_hours: number;
        due_date?: string;
      }>;
    }>;
  }>;
  dateRange: {
    startDate: string;
    endDate: string;
  };
  reportType: 'weekly' | 'monthly' | 'quarterly';
}

interface GeneratedReport {
  title: string;
  summary: {
    totalProjects: number;
    completedProjects: number;
    totalTasks: number;
    completedTasks: number;
    totalHours: number;
    efficiency: number;
  };
  highlights: string[];
  concerns: string[];
  recommendations: string[];
  projectDetails: Array<{
    projectName: string;
    status: string;
    progress: number;
    achievements: string[];
    challenges: string[];
    nextSteps: string[];
  }>;
  insights: {
    productivity: string;
    trends: string[];
    forecasts: string[];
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

    const { reportType, startDate, endDate, projectGroupIds } = await request.json();

    if (!reportType || !startDate || !endDate) {
      return NextResponse.json(
        { error: 'Report type, start date, and end date are required' },
        { status: 400 }
      );
    }

    // 获取报告数据
    const reportData = await fetchReportData(startDate, endDate, projectGroupIds, supabase);
    if (!reportData) {
      return NextResponse.json(
        { error: 'Failed to fetch report data' },
        { status: 500 }
      );
    }

    // 生成AI报告
    const report = await generateReport(reportData, reportType);

    return NextResponse.json({ report });
  } catch (error) {
    console.error('Report generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate report' },
      { status: 500 }
    );
  }
}

async function fetchReportData(
  startDate: string,
  endDate: string,
  projectGroupIds: string[] | undefined,
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<ReportData | null> {
  try {
    // 获取项目组数据
    let projectGroupsQuery = supabase
      .from('project_groups')
      .select(`
        id,
        name,
        projects(
          id,
          name,
          status,
          priority,
          progress_percentage,
          created_at,
          updated_at
        )
      `);

    if (projectGroupIds && projectGroupIds.length > 0) {
      projectGroupsQuery = projectGroupsQuery.in('id', projectGroupIds);
    }

    const { data: projectGroups, error: groupsError } = await projectGroupsQuery;

    if (groupsError || !projectGroups) {
      throw new Error('Failed to fetch project groups');
    }

    // 为每个项目获取任务数据
    const enhancedProjectGroups = await Promise.all(
      projectGroups.map(async (group) => {
        const enhancedProjects = await Promise.all(
          (group.projects || []).map(async (project) => {
            let tasksQuery = supabase
              .from('tasks')
              .select(`
                id,
                name,
                status,
                priority,
                estimated_hours,
                actual_hours,
                due_date,
                created_at,
                updated_at
              `)
              .eq('project_id', project.id);

            // 添加日期过滤
            tasksQuery = tasksQuery
              .gte('updated_at', startDate)
              .lte('updated_at', endDate);

            const { data: tasks } = await tasksQuery;

            return {
              ...project,
              status: project.status || 'unknown',
              priority: project.priority || 'medium',
              progress_percentage: project.progress_percentage || 0,
              tasks: (tasks || []).map(task => ({
                ...task,
                status: task.status || 'todo',
                priority: task.priority || 'medium',
                estimated_hours: task.estimated_hours || 0,
                actual_hours: task.actual_hours || 0,
                due_date: task.due_date || undefined
              }))
            };
          })
        );

        return {
          ...group,
          projects: enhancedProjects
        };
      })
    );

    return {
      projectGroups: enhancedProjectGroups,
      dateRange: { startDate, endDate },
      reportType: 'weekly' // 默认值，实际从参数传入
    };
  } catch (error) {
    console.error('Error fetching report data:', error);
    return null;
  }
}

async function generateReport(data: ReportData, reportType: string): Promise<GeneratedReport> {

  // 计算统计数据
  const stats = calculateStatistics(data);

  const prompt = `作为一名专业的项目管理报告专家，请基于以下数据生成一份详细的${reportType === 'weekly' ? '周' : reportType === 'monthly' ? '月' : '季度'}报告：

报告期间：${data.dateRange.startDate} 至 ${data.dateRange.endDate}

整体统计：
- 总项目数：${stats.totalProjects}
- 完成项目数：${stats.completedProjects}
- 总任务数：${stats.totalTasks}
- 完成任务数：${stats.completedTasks}
- 总工时：${stats.totalHours}小时
- 完成率：${(stats.completionRate * 100).toFixed(1)}%

项目组详情：
${data.projectGroups.map(group => `
项目组：${group.name}
${group.projects.map(project => `
  项目：${project.name}
  - 状态：${project.status}
  - 优先级：${project.priority}
  - 进度：${project.progress_percentage}%
  - 任务数：${project.tasks.length}
  - 完成任务：${project.tasks.filter(t => t.status === 'done').length}
  - 总工时：${project.tasks.reduce((sum, t) => sum + (t.actual_hours || 0), 0)}小时
  ${project.tasks.length > 0 ? `
  主要任务：
  ${project.tasks.slice(0, 5).map(task => `    - ${task.name}：${task.status} (${task.actual_hours || 0}h)`).join('\n')}` : ''}
`).join('')}
`).join('')}

请生成以下JSON格式的报告：
{
  "title": "项目管理${reportType === 'weekly' ? '周' : reportType === 'monthly' ? '月' : '季度'}报告",
  "summary": {
    "totalProjects": ${stats.totalProjects},
    "completedProjects": ${stats.completedProjects},
    "totalTasks": ${stats.totalTasks},
    "completedTasks": ${stats.completedTasks},
    "totalHours": ${stats.totalHours},
    "efficiency": ${(stats.efficiency * 100).toFixed(1)}
  },
  "highlights": [
    "本期重要成就1",
    "本期重要成就2",
    "本期重要成就3"
  ],
  "concerns": [
    "需要关注的问题1",
    "需要关注的问题2"
  ],
  "recommendations": [
    "改进建议1",
    "改进建议2",
    "改进建议3"
  ],
  "projectDetails": [
    {
      "projectName": "项目名称",
      "status": "项目状态",
      "progress": 85,
      "achievements": ["成就1", "成就2"],
      "challenges": ["挑战1", "挑战2"],
      "nextSteps": ["下一步1", "下一步2"]
    }
  ],
  "insights": {
    "productivity": "生产力分析总结",
    "trends": ["趋势1", "趋势2"],
    "forecasts": ["预测1", "预测2"]
  }
}

请基于实际数据进行深入分析，提供有价值的洞察和建议。重点关注项目进展、团队效率、风险识别和改进机会。`;

  try {
    const messages = [
      {
        role: 'system' as const,
        content: '你是一名专业的项目管理报告专家，擅长生成详细的项目报告和洞察。'
      },
      {
        role: 'user' as const,
        content: prompt
      }
    ];

    const response = await callAIModel(messages, {
      temperature: 0.3,
      max_tokens: 3000,
      modelType: 'flagship'
    });

    // 尝试解析JSON响应
    const parsedReport = parseAIResponse(response.content);
    if (parsedReport) {
      return parsedReport;
    }

    // 如果无法解析JSON，返回默认报告
    return {
      title: `项目管理${reportType === 'weekly' ? '周' : reportType === 'monthly' ? '月' : '季度'}报告`,
      summary: {
        totalProjects: stats.totalProjects,
        completedProjects: stats.completedProjects,
        totalTasks: stats.totalTasks,
        completedTasks: stats.completedTasks,
        totalHours: stats.totalHours,
        efficiency: stats.efficiency * 100
      },
      highlights: [
        '报告生成成功',
        `共追踪${stats.totalProjects}个项目`,
        `完成${stats.completedTasks}个任务`
      ],
      concerns: [
        'AI报告解析失败，显示基础统计数据'
      ],
      recommendations: [
        '检查项目进度',
        '优化工作流程',
        '提高团队协作效率'
      ],
      projectDetails: data.projectGroups.flatMap(group =>
        group.projects.slice(0, 3).map(project => ({
          projectName: project.name,
          status: project.status,
          progress: project.progress_percentage,
          achievements: [`项目进度达到${project.progress_percentage}%`],
          challenges: project.progress_percentage < 50 ? ['进度偏慢'] : [],
          nextSteps: ['继续推进任务执行']
        }))
      ),
      insights: {
        productivity: `本期总工时${stats.totalHours}小时，平均效率${(stats.efficiency * 100).toFixed(1)}%`,
        trends: [`完成率${(stats.completionRate * 100).toFixed(1)}%`],
        forecasts: ['预计下期继续稳步推进']
      }
    };
  } catch (error) {
    console.error('AI report generation error:', error);
    throw error;
  }
}

function calculateStatistics(data: ReportData) {
  const allProjects = data.projectGroups.flatMap(group => group.projects);
  const allTasks = allProjects.flatMap(project => project.tasks);

  const totalProjects = allProjects.length;
  const completedProjects = allProjects.filter(p => p.status === 'completed').length;
  const totalTasks = allTasks.length;
  const completedTasks = allTasks.filter(t => t.status === 'done').length;
  const totalHours = allTasks.reduce((sum, t) => sum + (t.actual_hours || 0), 0);
  const totalEstimatedHours = allTasks.reduce((sum, t) => sum + (t.estimated_hours || 0), 0);

  const completionRate = totalTasks > 0 ? completedTasks / totalTasks : 0;
  const efficiency = totalEstimatedHours > 0 ? totalEstimatedHours / Math.max(totalHours, 1) : 0;

  return {
    totalProjects,
    completedProjects,
    totalTasks,
    completedTasks,
    totalHours,
    completionRate,
    efficiency
  };
}