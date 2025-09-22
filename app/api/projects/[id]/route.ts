import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase/client";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { data, error } = await supabase
      .from("projects")
      .select(`
        *,
        tasks(
          *,
          subtasks(
            *,
            dependencies:subtask_dependencies!subtask_id(
              *,
              depends_on:subtask_dependencies!dependency_id(*)
            )
          )
        ),
        tags(*),
        attachments(*)
      `)
      .eq("id", params.id)
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 404 }
      );
    }

    const taskStats = {
      total: data.tasks?.length || 0,
      completed: data.tasks?.filter((t: any) => t.status === "已完成").length || 0,
      inProgress: data.tasks?.filter((t: any) => t.status === "进行中").length || 0,
      blocked: data.tasks?.filter((t: any) => t.status === "阻塞中").length || 0,
    };

    const enrichedProject = {
      ...data,
      progress: taskStats.total
        ? Math.round((taskStats.completed / taskStats.total) * 100)
        : 0,
      taskStats,
      timeline: {
        start: data.start_date,
        end: data.end_date,
        duration: data.start_date && data.end_date
          ? Math.ceil((new Date(data.end_date).getTime() - new Date(data.start_date).getTime()) / (1000 * 60 * 60 * 24))
          : null,
        daysRemaining: data.end_date
          ? Math.ceil((new Date(data.end_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
          : null
      }
    };

    return NextResponse.json(enrichedProject);
  } catch (error) {
    console.error("Error fetching project:", error);
    return NextResponse.json(
      { error: "获取项目详情失败" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const updateData = { ...body };
    delete updateData.id;
    delete updateData.created_at;
    delete updateData.tasks;
    delete updateData.tags;
    delete updateData.attachments;

    updateData.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from("projects")
      .update(updateData)
      .eq("id", params.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Error updating project:", error);
    return NextResponse.json(
      { error: "更新项目失败" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { data: tasks } = await supabase
      .from("tasks")
      .select("id")
      .eq("project_id", params.id);

    if (tasks && tasks.length > 0) {
      return NextResponse.json(
        { error: "请先删除项目下的所有任务" },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("projects")
      .delete()
      .eq("id", params.id);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ message: "项目删除成功" });
  } catch (error) {
    console.error("Error deleting project:", error);
    return NextResponse.json(
      { error: "删除项目失败" },
      { status: 500 }
    );
  }
}