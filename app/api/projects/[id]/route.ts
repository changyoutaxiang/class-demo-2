import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from "next/server";
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from "@/lib/supabase/server";
import { insertEmbeddingJob, buildEntityContent, getPriorityByOperation } from '@/lib/services/embedding-queue';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { id } = await params;
    // 获取项目基础信息
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      return NextResponse.json(
        { error: getErrorMessage(error) },
        { status: 404 }
      );
    }

    // 获取项目预算信息
    const { data: budgetData } = await supabase
      .from("project_budgets")
      .select("total_budget, actual_cost")
      .eq("project_id", id)
      .single();

    // 合并预算数据到项目数据
    const projectWithBudget = {
      ...data,
      ...(budgetData && {
        budget: budgetData.total_budget,
        actual_cost: budgetData.actual_cost
      })
    };

    return NextResponse.json({ data: projectWithBudget });
  } catch (error) {
    logger.error("Error fetching project:", error);
    return NextResponse.json(
      { error: "获取项目详情失败" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const body = await req.json();
    const { id } = await params;

    // 分离预算数据和项目数据，显式排除 description 字段
    const { budget, actual_cost, description, ...projectData } = body;

    // 清理不需要的字段
    delete projectData.id;
    delete projectData.created_at;
    delete projectData.tasks;
    delete projectData.tags;
    delete projectData.attachments;

    projectData.updated_at = new Date().toISOString();

    // 更新项目基本信息
    const { error } = await supabase
      .from("projects")
      .update(projectData)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: getErrorMessage(error) },
        { status: 500 }
      );
    }

    // 如果有预算数据，更新或创建 project_budgets 记录
    if (budget !== undefined || actual_cost !== undefined) {
      // 先检查是否已存在预算记录
      const { data: existingBudget } = await supabase
        .from("project_budgets")
        .select("id")
        .eq("project_id", id)
        .single();

      const budgetData = {
        project_id: id,
        ...(budget !== undefined && { total_budget: parseFloat(budget) || 0 }),
        ...(actual_cost !== undefined && { actual_cost: parseFloat(actual_cost) || 0 }),
        updated_at: new Date().toISOString()
      };

      if (existingBudget) {
        // 更新现有记录
        await supabase
          .from("project_budgets")
          .update(budgetData)
          .eq("project_id", id);
      } else {
        // 创建新记录
        await supabase
          .from("project_budgets")
          .insert(budgetData);
      }
    }

    // ✅ 修复：重新查询项目数据，包含更新后的预算信息
    const { data: updatedProject } = await supabase
      .from("projects")
      .select(`
        *,
        project_budgets(
          id,
          total_budget,
          currency,
          actual_cost
        )
      `)
      .eq("id", id)
      .single();

    // 合并预算数据到项目数据
    const budgetDetail = updatedProject?.project_budgets?.[0];
    const projectWithBudget = {
      ...updatedProject,
      ...(budgetDetail && {
        budget: budgetDetail.total_budget,
        actual_cost: budgetDetail.actual_cost,
        budget_detail: budgetDetail
      })
    };

    // 获取当前用户
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      logger.error('[Projects API] 用户未认证,跳过向量生成');
    } else {
      // 异步入队向量生成任务 (不阻塞响应)
      insertEmbeddingJob({
        entityType: 'project',
        entityId: id,
        content: buildEntityContent('project', projectWithBudget),
        priority: getPriorityByOperation('update'),
        userId: user.id,
      }).catch(err => {
        logger.error('[Projects API] 入队失败:', err);
        // 不影响主业务流程,仅记录错误
      });
    }

    return NextResponse.json(projectWithBudget);
  } catch (error) {
    logger.error("Error updating project:", error);
    return NextResponse.json(
      { error: "更新项目失败" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { id } = await params;
    const { data: tasks } = await supabase
      .from("tasks")
      .select("id")
      .eq("project_id", id);

    if (tasks && tasks.length > 0) {
      return NextResponse.json(
        { error: "请先删除项目下的所有任务" },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("projects")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { error: getErrorMessage(error) },
        { status: 500 }
      );
    }

    return NextResponse.json({ message: "项目删除成功" });
  } catch (error) {
    logger.error("Error deleting project:", error);
    return NextResponse.json(
      { error: "删除项目失败" },
      { status: 500 }
    );
  }
}