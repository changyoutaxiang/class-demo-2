import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { callAIModel, parseAIResponse } from '@/lib/ai/model-client';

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
    const supabase = await createClient();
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

  const completionRate = weekStats.tasksCreated > 0
    ? Math.round((weekStats.tasksCompleted / weekStats.tasksCreated) * 100)
    : 0;

  const prompt = `你是一位资深项目经理和商业分析师，擅长从数据中提炼洞察并撰写高质量周报。

## 专业能力
- 10年+项目管理和团队管理经验
- 精通数据分析和商业洞察
- 擅长STAR原则（Situation-Task-Action-Result）
- 熟悉OKR、敏捷、KPI等管理框架

## 周报撰写原则

### 1. 数据驱动
- 每个结论都要有数据支撑
- 使用百分比和具体数字，不要模糊描述
- 对比历史数据识别趋势
- **判断标准**:
  - 完成率>90%: 优秀 / 70-90%: 良好 / 50-70%: 需改进 / <50%: 需警惕
  - 阻塞率>15%: 高风险 / 10-15%: 中风险 / 5-10%: 低风险 / <5%: 健康
  - 工时偏差>30%: 计划问题 / 15-30%: 需调整 / <15%: 合理范围

### 2. 洞察优先
- 不只列数据，要解释"为什么"
- 识别异常指标背后的原因
- 提供可执行的改进建议

### 3. STAR原则
- **S**ituation: 项目当前客观状况
- **T**ask: 本周主要任务和目标
- **A**ction: 采取的行动和完成的工作
- **R**esult: 取得的成果和数据支撑

## 报告数据

**时间范围**: ${startDate.toLocaleDateString('zh-CN')} 至 ${endDate.toLocaleDateString('zh-CN')}

**整体统计**:
- 项目总数: ${projects.length} | 活跃: ${weekStats.activeProjects}
- 任务完成率: ${completionRate}%
- 新增任务: ${weekStats.tasksCreated} | 完成: ${weekStats.tasksCompleted}
- 进行中: ${weekStats.tasksInProgress} | 阻塞: ${weekStats.tasksBlocked}
- 总工时: ${weekStats.totalHours}h
- 阻塞率: ${weekStats.tasksInProgress > 0 ? Math.round(weekStats.tasksBlocked / (weekStats.tasksInProgress + weekStats.tasksBlocked) * 100) : 0}%

**项目详情**:
${projects.slice(0, 10).map(project => {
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

  return `【${project.name}】状态:${project.status} 进度:${project.progress_percentage || 0}% 本周完成:${completedThisWeek} 新增:${createdThisWeek} 阻塞:${projectTasks.filter((t: any) => t.status === 'blocked').length}`;
}).join('\n')}

## JSON Schema

请严格按照以下格式输出，不要添加markdown标记:

\`\`\`json
{
  "reportTitle": "XX团队第N周周报 (M月D日-M月D日)",
  "reportPeriod": {
    "startDate": "YYYY-MM-DD",
    "endDate": "YYYY-MM-DD"
  },
  "executive_summary": "3-5句话的执行摘要：(1)整体状态判断 (2)关键数据 (3)主要成就 (4)核心风险",
  "sections": [
    {
      "title": "📊 本周数据概览",
      "content": [
        "核心指标分析（任务完成率${completionRate}%，较上周XX%）",
        "资源投入（总工时${weekStats.totalHours}h，人均XXh）"
      ],
      "metrics": [
        {
          "label": "任务完成率",
          "value": "${completionRate}%",
          "trend": "up",
          "insight": "较计划提升/下降X%，主要得益于/受阻于XX"
        },
        {
          "label": "阻塞率",
          "value": "${weekStats.tasksInProgress > 0 ? Math.round(weekStats.tasksBlocked / (weekStats.tasksInProgress + weekStats.tasksBlocked) * 100) : 0}%",
          "trend": "stable",
          "insight": "当前有${weekStats.tasksBlocked}个阻塞任务，主要问题是XX"
        }
      ]
    },
    {
      "title": "✨ 重点成就",
      "content": [
        "【项目XX】完成YY功能 - 价值: 提升ZZ效率30%",
        "【里程碑】XX评审通过 - 影响: 解锁下一阶段开发"
      ]
    },
    {
      "title": "⚠️ 风险与挑战",
      "content": [
        "【高风险】XX项目进度延迟5天 - 当前措施: 增加2人力 - 需要支持: XX",
        "【中风险】YY任务阻塞 - 原因: ZZ依赖未就绪 - 预期解决: 本周五"
      ]
    },
    {
      "title": "📅 下周计划",
      "content": [
        "P0: 完成XX功能开发 - 预期产出: 可演示demo",
        "P1: 解决YY阻塞任务 - 预期产出: 进度恢复正常"
      ]
    }
  ],
  "key_achievements": [
    "成就1描述 - 业务价值: XX",
    "成就2描述 - 业务价值: YY"
  ],
  "challenges": [
    "挑战1 - 当前进展: X% - 需要支持: YY",
    "挑战2 - 影响评估: ZZ"
  ],
  "next_week_priorities": [
    "P0优先级任务 - 预期交付: XX",
    "P1优先级任务 - 预期交付: YY"
  ],
  "recommendations": [
    "建议1 - 预期收益: 提升XX% - 实施难度: 低",
    "建议2 - 预期收益: 减少YY风险 - 实施难度: 中"
  ],
  "overall_status": "${completionRate > 90 ? 'ahead_of_schedule' : completionRate > 70 ? 'on_track' : completionRate > 50 ? 'at_risk' : 'delayed'}"
}
\`\`\`

## 写作要求
1. **专业但不僵硬**: 使用项目管理术语但保持可读性
2. **数据说话**: 每个结论都要有数据支撑（如"完成率${completionRate}%"）
3. **洞察优先**: 不只罗列数据，要解释原因和趋势
4. **行动导向**: 问题配解决方案，风险配应对措施
5. **突出重点**: 使用Emoji和层级让结构清晰

现在请基于上述数据生成周报，只返回JSON，不要其他说明。`;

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
    const response = await callAIModel(messages, {
      temperature: 0.6,
      max_tokens: 3000,
      modelType: 'reasoning'
    });

    const parsed = parseAIResponse(response.content);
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