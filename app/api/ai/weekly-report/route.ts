import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseClient } from '@/lib/supabase/client';
import { callAIModel, parseAIResponse } from '@/lib/ai/model-client';

const supabase = createSupabaseClient();

interface WeeklyReportSection {
  title: string;
  content: string[];
  metrics?: {
    label: string;
    value: string | number;
    trend?: 'up' | 'down' | 'stable';
  }[];
}

interface WeeklyReport {
  reportTitle: string;
  reportPeriod: {
    startDate: string;
    endDate: string;
  };
  executive_summary: string;
  sections: WeeklyReportSection[];
  key_achievements: string[];
  challenges: string[];
  next_week_priorities: string[];
  recommendations: string[];
  overall_status: 'on_track' | 'at_risk' | 'delayed' | 'ahead_of_schedule';
}

export async function POST(request: NextRequest) {
  try {
    const { startDate, endDate, projectGroupId } = await request.json();

    // 设置默认日期范围（最近一周）
    const end = endDate ? new Date(endDate) : new Date();
    const start = startDate ? new Date(startDate) : new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);

    // 构建查询
    let query = supabase
      .from('projects')
      .select(`
        *,
        project_groups(name),
        tasks(
          *,
          subtasks(*),
          time_entries(*)
        )
      `);

    if (projectGroupId) {
      query = query.eq('project_group_id', projectGroupId);
    }

    const { data: projects, error } = await query;

    if (error) {
      throw error;
    }

    // 生成周报
    const weeklyReport = await generateWeeklyReport(projects || [], start, end);

    return NextResponse.json({
      success: true,
      report: weeklyReport
    });

  } catch (error) {
    console.error('Weekly report error:', error);
    return NextResponse.json(
      { error: '生成周报失败' },
      { status: 500 }
    );
  }
}

async function generateWeeklyReport(
  projects: any[],
  startDate: Date,
  endDate: Date
): Promise<WeeklyReport> {
  // 计算本周统计数据
  const weekStats = calculateWeekStats(projects, startDate, endDate);

  const prompt = `
作为一名专业的项目经理，请根据以下项目数据生成一份详细的周报。

报告时间范围：${startDate.toLocaleDateString('zh-CN')} 至 ${endDate.toLocaleDateString('zh-CN')}

项目总数：${projects.length}
活跃项目：${weekStats.activeProjects}

本周统计数据：
- 新创建任务：${weekStats.tasksCreated}
- 完成任务：${weekStats.tasksCompleted}
- 进行中任务：${weekStats.tasksInProgress}
- 阻塞任务：${weekStats.tasksBlocked}
- 总工时：${weekStats.totalHours}小时

项目详情：
${projects.map(project => {
  const projectTasks = project.tasks || [];
  const completedThisWeek = projectTasks.filter((t: any) =>
    t.status === 'done' &&
    t.updated_at >= startDate.toISOString() &&
    t.updated_at <= endDate.toISOString()
  ).length;

  const createdThisWeek = projectTasks.filter((t: any) =>
    t.created_at >= startDate.toISOString() &&
    t.created_at <= endDate.toISOString()
  ).length;

  return `
项目：${project.name}
- 状态：${project.status}
- 优先级：${project.priority}
- 本周新增任务：${createdThisWeek}
- 本周完成任务：${completedThisWeek}
- 总任务数：${projectTasks.length}
- 当前进度：${project.progress_percentage || 0}%
`;
}).join('\n---\n')}

请生成一份专业的周报，包含以下内容：
1. 执行摘要：概括本周的整体进展
2. 关键成就：本周完成的重要任务和里程碑
3. 面临的挑战：遇到的问题和阻碍
4. 下周重点：下周需要关注的任务
5. 建议和改进：对项目管理的建议

请以JSON格式返回周报：
{
  "reportTitle": "周报标题",
  "reportPeriod": {
    "startDate": "开始日期",
    "endDate": "结束日期"
  },
  "executive_summary": "执行摘要（200字左右）",
  "sections": [
    {
      "title": "章节标题",
      "content": ["段落1", "段落2"],
      "metrics": [
        {
          "label": "指标名称",
          "value": "指标值",
          "trend": "趋势(up/down/stable)"
        }
      ]
    }
  ],
  "key_achievements": ["成就1", "成就2"],
  "challenges": ["挑战1", "挑战2"],
  "next_week_priorities": ["优先事项1", "优先事项2"],
  "recommendations": ["建议1", "建议2"],
  "overall_status": "整体状态(on_track/at_risk/delayed/ahead_of_schedule)"
}

只返回JSON，不要其他说明文字。
`;

  const messages = [
    {
      role: 'system' as const,
      content: '你是一个专业的项目管理专家，擅长撰写清晰、专业、有洞察力的项目周报。'
    },
    {
      role: 'user' as const,
      content: prompt
    }
  ];

  try {
    const content = await callAIModel(messages, {
      temperature: 0.6,
      max_tokens: 3000,
      modelType: 'reasoning'
    });

    const parsed = parseAIResponse(content);
    if (parsed && parsed.reportTitle) {
      return parsed as WeeklyReport;
    }

    // 返回基于模板的周报
    return generateTemplateReport(projects, weekStats, startDate, endDate);
  } catch (error) {
    console.error('AI weekly report error:', error);
    return generateTemplateReport(projects, weekStats, startDate, endDate);
  }
}

function calculateWeekStats(projects: any[], startDate: Date, endDate: Date) {
  let tasksCreated = 0;
  let tasksCompleted = 0;
  let tasksInProgress = 0;
  let tasksBlocked = 0;
  let totalHours = 0;
  let activeProjects = 0;

  projects.forEach(project => {
    if (project.status === 'in_progress') {
      activeProjects++;
    }

    const tasks = project.tasks || [];
    tasks.forEach((task: any) => {
      // 检查任务创建时间
      if (task.created_at >= startDate.toISOString() && task.created_at <= endDate.toISOString()) {
        tasksCreated++;
      }

      // 检查任务完成时间
      if (task.status === 'done' &&
          task.updated_at >= startDate.toISOString() &&
          task.updated_at <= endDate.toISOString()) {
        tasksCompleted++;
      }

      // 统计当前状态
      if (task.status === 'in_progress') tasksInProgress++;
      if (task.status === 'blocked') tasksBlocked++;

      // 统计工时
      if (task.actual_hours) {
        totalHours += task.actual_hours;
      }

      // 统计时间记录
      const timeEntries = task.time_entries || [];
      timeEntries.forEach((entry: any) => {
        if (entry.date >= startDate.toISOString() && entry.date <= endDate.toISOString()) {
          totalHours += entry.hours || 0;
        }
      });
    });
  });

  return {
    activeProjects,
    tasksCreated,
    tasksCompleted,
    tasksInProgress,
    tasksBlocked,
    totalHours
  };
}

function generateTemplateReport(
  projects: any[],
  stats: any,
  startDate: Date,
  endDate: Date
): WeeklyReport {
  const completionRate = stats.tasksCreated > 0
    ? Math.round((stats.tasksCompleted / stats.tasksCreated) * 100)
    : 0;

  let overallStatus: WeeklyReport['overall_status'] = 'on_track';
  if (stats.tasksBlocked > stats.tasksCompleted) {
    overallStatus = 'at_risk';
  } else if (completionRate < 50) {
    overallStatus = 'delayed';
  } else if (completionRate > 90) {
    overallStatus = 'ahead_of_schedule';
  }

  // 生成关键成就
  const keyAchievements: string[] = [];
  if (stats.tasksCompleted > 0) {
    keyAchievements.push(`完成了${stats.tasksCompleted}个任务`);
  }
  if (stats.totalHours > 40) {
    keyAchievements.push(`团队投入了${stats.totalHours}小时的工作`);
  }
  if (completionRate > 80) {
    keyAchievements.push(`任务完成率达到${completionRate}%`);
  }

  // 生成挑战
  const challenges: string[] = [];
  if (stats.tasksBlocked > 0) {
    challenges.push(`有${stats.tasksBlocked}个任务处于阻塞状态`);
  }
  if (completionRate < 60) {
    challenges.push('任务完成率低于预期');
  }
  if (stats.tasksCreated > stats.tasksCompleted * 2) {
    challenges.push('新增任务过多，可能存在范围蔓延');
  }

  return {
    reportTitle: `项目周报 - ${startDate.toLocaleDateString('zh-CN')} 至 ${endDate.toLocaleDateString('zh-CN')}`,
    reportPeriod: {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString()
    },
    executive_summary: `本周共有${stats.activeProjects}个活跃项目，团队完成了${stats.tasksCompleted}个任务，新增${stats.tasksCreated}个任务。整体完成率为${completionRate}%，项目状态${overallStatus === 'on_track' ? '正常' : overallStatus === 'at_risk' ? '存在风险' : overallStatus === 'delayed' ? '延期' : '超前'}。`,
    sections: [
      {
        title: '项目进展概览',
        content: [
          `本周活跃项目数量：${stats.activeProjects}`,
          `新创建任务：${stats.tasksCreated}个`,
          `已完成任务：${stats.tasksCompleted}个`,
          `进行中任务：${stats.tasksInProgress}个`,
          `阻塞任务：${stats.tasksBlocked}个`
        ],
        metrics: [
          {
            label: '任务完成率',
            value: `${completionRate}%`,
            trend: completionRate > 70 ? 'up' : completionRate < 50 ? 'down' : 'stable'
          },
          {
            label: '总工时',
            value: `${stats.totalHours}小时`,
            trend: 'stable'
          },
          {
            label: '阻塞率',
            value: `${stats.tasksCreated > 0 ? Math.round((stats.tasksBlocked / (stats.tasksInProgress + stats.tasksBlocked)) * 100) : 0}%`,
            trend: stats.tasksBlocked > 2 ? 'down' : 'stable'
          }
        ]
      },
      {
        title: '项目详情',
        content: projects.map(p => `${p.name}：${p.status === 'in_progress' ? '进行中' : p.status}，进度${p.progress_percentage || 0}%`)
      }
    ],
    key_achievements: keyAchievements.length > 0 ? keyAchievements : ['本周稳步推进各项任务'],
    challenges: challenges.length > 0 ? challenges : ['暂无明显阻碍'],
    next_week_priorities: [
      '解决当前阻塞的任务',
      '推进高优先级项目',
      '完成本周未完成的任务',
      '进行项目进度评审'
    ],
    recommendations: [
      stats.tasksBlocked > 0 ? '优先解决阻塞问题，恢复项目流程' : '',
      completionRate < 70 ? '提高任务完成效率，考虑调整资源分配' : '',
      stats.tasksCreated > stats.tasksCompleted * 1.5 ? '控制新任务的创建，避免范围蔓延' : '',
      '定期进行团队沟通，确保信息同步'
    ].filter(r => r !== ''),
    overall_status: overallStatus
  };
}