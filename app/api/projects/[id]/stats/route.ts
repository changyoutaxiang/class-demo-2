import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from "next/server";
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { supabase } from "@/lib/supabase/client";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select(`
        *,
        tasks(
          *,
          subtasks(*),
          time_entries(*)
        )
      `)
      .eq("id", id)
      .single();

    if (projectError) {
      return NextResponse.json(
        { error: projectError.message },
        { status: 404 }
      );
    }

    const tasks = (project as any).tasks || [];
    const allSubtasks = tasks.flatMap((t: any) => t.subtasks || []);
    const allTimeEntries = tasks.flatMap((t: any) => t.time_entries || []);

    const statusDistribution = {
      planning: tasks.filter((t: any) => t.status === "规划中").length,
      todo: tasks.filter((t: any) => t.status === "待办").length,
      inProgress: tasks.filter((t: any) => t.status === "进行中").length,
      completed: tasks.filter((t: any) => t.status === "已完成").length,
      blocked: tasks.filter((t: any) => t.status === "阻塞中").length,
      onHold: tasks.filter((t: any) => t.status === "搁置中").length,
    };

    const priorityDistribution = {
      urgent: tasks.filter((t: any) => t.priority === "紧急").length,
      high: tasks.filter((t: any) => t.priority === "高").length,
      medium: tasks.filter((t: any) => t.priority === "中").length,
      low: tasks.filter((t: any) => t.priority === "低").length,
    };

    const totalMinutes = allTimeEntries.reduce((sum: number, entry: any) =>
      sum + (entry.duration_minutes || 0), 0
    );

    const timeStats = {
      totalHours: Math.round(totalMinutes / 60 * 10) / 10,
      totalDays: Math.round(totalMinutes / 480 * 10) / 10,
      averagePerTask: tasks.length ? Math.round(totalMinutes / tasks.length) : 0,
      thisWeek: allTimeEntries
        .filter((e: any) => {
          const entryDate = new Date(e.created_at);
          const weekAgo = new Date();
          weekAgo.setDate(weekAgo.getDate() - 7);
          return entryDate >= weekAgo;
        })
        .reduce((sum: number, entry: any) => sum + (entry.duration_minutes || 0), 0),
      thisMonth: allTimeEntries
        .filter((e: any) => {
          const entryDate = new Date(e.created_at);
          const monthAgo = new Date();
          monthAgo.setMonth(monthAgo.getMonth() - 1);
          return entryDate >= monthAgo;
        })
        .reduce((sum: number, entry: any) => sum + (entry.duration_minutes || 0), 0),
    };

    const velocityData = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(date);
      dayEnd.setHours(23, 59, 59, 999);

      const dayTasks = tasks.filter((t: any) => {
        const taskDate = new Date(t.updated_at || t.created_at);
        return taskDate >= dayStart && taskDate <= dayEnd && t.status === "已完成";
      });

      velocityData.push({
        date: date.toISOString().split('T')[0],
        completed: dayTasks.length,
      });
    }

    const burndown = {
      totalTasks: tasks.length,
      completedTasks: statusDistribution.completed,
      remainingTasks: tasks.length - statusDistribution.completed,
      plannedEndDate: (project as any).end_date,
      estimatedEndDate: calculateEstimatedEndDate(
        tasks.length - statusDistribution.completed,
        velocityData
      ),
    };

    const risks = identifyRisks(project, tasks, timeStats);

    const stats = {
      overview: {
        totalTasks: tasks.length,
        totalSubtasks: allSubtasks.length,
        completionRate: tasks.length
          ? Math.round((statusDistribution.completed / tasks.length) * 100)
          : 0,
        onTrack: isProjectOnTrack(project, statusDistribution),
      },
      statusDistribution,
      priorityDistribution,
      timeTracking: timeStats,
      velocity: velocityData,
      burndown,
      risks,
      lastUpdated: new Date().toISOString(),
    };

    return NextResponse.json(stats);
  } catch (error) {
    logger.error("Error fetching project stats:", error);
    return NextResponse.json(
      { error: "获取项目统计失败" },
      { status: 500 }
    );
  }
}

function calculateEstimatedEndDate(remainingTasks: number, velocityData: any[]): string | null {
  const recentVelocity = velocityData.slice(-3);
  const avgVelocity = recentVelocity.reduce((sum, day) => sum + day.completed, 0) / 3;

  if (avgVelocity === 0) return null;

  const daysToComplete = Math.ceil(remainingTasks / avgVelocity);
  const estimatedDate = new Date();
  estimatedDate.setDate(estimatedDate.getDate() + daysToComplete);

  return estimatedDate.toISOString().split('T')[0];
}

function isProjectOnTrack(project: any, statusDistribution: any): boolean {
  if (!project.end_date) return true;

  const now = new Date();
  const start = new Date(project.start_date || project.created_at);
  const end = new Date(project.end_date);

  const totalDuration = end.getTime() - start.getTime();
  const elapsed = now.getTime() - start.getTime();
  const timeProgress = elapsed / totalDuration;

  const total = Object.values(statusDistribution).reduce((sum: number, count: any) => sum + count, 0);
  const taskProgress = total > 0 ? statusDistribution.completed / total : 0;

  return taskProgress >= timeProgress * 0.8;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function identifyRisks(project: any, tasks: any[], timeStats: any): any[] {
  const risks = [];

  if (project.end_date) {
    const daysRemaining = Math.ceil(
      (new Date(project.end_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    );

    if (daysRemaining < 7 && tasks.filter((t: any) => t.status !== "已完成").length > 5) {
      risks.push({
        level: "high",
        type: "deadline",
        message: "项目完成日期临近，但仍有大量未完成任务",
        suggestion: "考虑调整优先级或延期部分任务"
      });
    }
  }

  const blockedTasks = tasks.filter((t: any) => t.status === "阻塞中");
  if (blockedTasks.length > tasks.length * 0.2) {
    risks.push({
      level: "medium",
      type: "blocked",
      message: `${blockedTasks.length}个任务被阻塞，占比超过20%`,
      suggestion: "优先解决阻塞问题，释放任务进度"
    });
  }

  const urgentIncomplete = tasks.filter(
    (t: any) => t.priority === "紧急" && t.status !== "已完成"
  );
  if (urgentIncomplete.length > 3) {
    risks.push({
      level: "high",
      type: "priority",
      message: `${urgentIncomplete.length}个紧急任务未完成`,
      suggestion: "立即处理紧急任务，避免影响项目进度"
    });
  }

  return risks;
}