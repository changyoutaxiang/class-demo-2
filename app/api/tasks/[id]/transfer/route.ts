import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * 任务转移 API
 * 将任务从一个项目转移到另一个项目
 * 自动级联转移所有子任务
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: taskId } = await params;

    // 验证任务ID是否有效
    if (!taskId || taskId === 'undefined' || taskId === 'null') {
      return NextResponse.json(
        { error: 'Invalid task ID' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const body = await req.json();
    const { target_project_id } = body;

    // 验证目标项目ID
    if (!target_project_id) {
      return NextResponse.json(
        { error: '请选择目标项目' },
        { status: 400 }
      );
    }

    // 1. 获取任务详情（包含当前项目信息和子任务）
    const { data: task, error: taskError } = await supabase
      .from("tasks")
      .select(`
        *,
        project:projects!inner(id, name, project_group_id, project_group:project_groups(id, name)),
        subtasks(id)
      `)
      .eq("id", taskId)
      .single();

    if (taskError || !task) {
      return NextResponse.json(
        { error: '任务不存在' },
        { status: 404 }
      );
    }

    const sourceProjectId = task.project_id;
    const subtasksCount = task.subtasks?.length || 0;

    // 2. 验证目标项目是否存在并获取项目组信息
    const { data: targetProject, error: targetError } = await supabase
      .from("projects")
      .select(`
        id,
        name,
        project_group_id,
        project_group:project_groups!inner(id, name)
      `)
      .eq("id", target_project_id)
      .single();

    if (targetError || !targetProject) {
      return NextResponse.json(
        { error: '目标项目不存在' },
        { status: 404 }
      );
    }

    // 类型断言：project_group 是单个对象而非数组
    const targetProjectGroup = targetProject.project_group as unknown as { id: string; name: string } | null;

    // 3. 检查是否转移到同一个项目
    if (sourceProjectId === target_project_id) {
      return NextResponse.json(
        { error: '任务已在该项目中' },
        { status: 400 }
      );
    }

    // 4. 执行任务转移（只需更新 project_id，子任务会自动跟随）
    const { data: updatedTask, error: updateError } = await supabase
      .from("tasks")
      .update({
        project_id: target_project_id,
        updated_at: new Date().toISOString()
      })
      .eq("id", taskId)
      .select()
      .single();

    if (updateError) {
      console.error('任务转移失败:', updateError);
      return NextResponse.json(
        { error: `转移失败: ${updateError.message}` },
        { status: 500 }
      );
    }

    // 5. 更新源项目进度
    await updateProjectProgress(supabase, sourceProjectId);

    // 6. 更新目标项目进度
    await updateProjectProgress(supabase, target_project_id);

    // 7. 返回转移结果
    const sourceProjectGroup = task.project.project_group as unknown as { id: string; name: string } | null;

    return NextResponse.json({
      success: true,
      task: updatedTask,
      affected_subtasks: subtasksCount,
      source_project: {
        id: task.project.id,
        name: task.project.name,
        group_name: sourceProjectGroup?.name || '未分组'
      },
      target_project: {
        id: targetProject.id,
        name: targetProject.name,
        group_name: targetProjectGroup?.name || '未分组'
      }
    });

  } catch (error) {
    console.error("任务转移失败:", error);
    return NextResponse.json(
      { error: "任务转移失败" },
      { status: 500 }
    );
  }
}

/**
 * 更新项目进度
 * 根据项目中所有任务的状态重新计算项目进度
 */
async function updateProjectProgress(supabase: any, projectId: string) {
  try {
    const { data: project } = await supabase
      .from("projects")
      .select("tasks(*)")
      .eq("id", projectId)
      .single();

    if (project) {
      const tasks = project.tasks || [];
      const completedTasks = tasks.filter((t: any) => t.status === "done").length;
      const progress = tasks.length > 0
        ? Math.round((completedTasks / tasks.length) * 100)
        : 0;

      await supabase
        .from("projects")
        .update({
          progress_percentage: progress,
          updated_at: new Date().toISOString()
        })
        .eq("id", projectId);
    }
  } catch (error) {
    console.error('更新项目进度失败:', error);
    // 不抛出错误，避免影响主流程
  }
}
