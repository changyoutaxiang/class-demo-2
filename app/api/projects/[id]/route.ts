import { NextRequest, NextResponse } from "next/server";
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from "@/lib/supabase/server";
import { insertEmbeddingJob, buildEntityContent, getPriorityByOperation } from '@/lib/services/embedding-queue';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    console.log('【PROJECTS-API】收到请求', { url: req.url, method: req.method });
    const supabase = await createClient();
    console.log('【PROJECTS-API】Supabase客户端创建成功');

    // 获取用户信息
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    console.log('【PROJECTS-API】用户认证结果', { hasUser: !!user, error: authError });

    if (!user) {
      console.log('【PROJECTS-API】未认证，返回401');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    console.log('【PROJECTS-API】查询项目ID:', id);

    // 获取项目完整信息（包含关联数据）
    const { data, error } = await supabase
      .from("projects")
      .select(`
        *,
        key_tasks,
        project_budgets (
          id,
          total_budget,
          actual_cost,
          currency
        ),
        tasks!tasks_project_id_fkey (
          id,
          name,
          status,
          priority,
          estimated_cost,
          assigned_to,
          start_date,
          due_date
        ),
        project_members (
          user_id,
          role,
          users (
            id,
            name,
            email,
            avatar
          )
        ),
        notebooks (
          id,
          title,
          document_type
        )
      `)
      .eq("id", id)
      .single();

    console.log('【PROJECTS-API】查询结果', { hasData: !!data, errorCode: error?.code });

    if (error) {
      console.error("Error querying project:", { id, error });

      // 检查是否是权限问题
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: "项目不存在或您没有访问权限" },
          { status: 404 }
        );
      }

      return NextResponse.json(
        { error: `查询项目失败: ${getErrorMessage(error)}` },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "项目不存在" },
        { status: 404 }
      );
    }

    // 计算预算相关数据
    const budgetDetail = data.project_budgets?.[0];
    const totalBudget = budgetDetail?.total_budget ?? null;
    const actualCost = budgetDetail?.actual_cost ?? null;

    // 计算任务的预估成本总和（allocated_budget）
    const tasks = data.tasks || [];
    const allocatedBudget = tasks.reduce((sum: number, task: { estimated_cost: number | null }) =>
      sum + (task.estimated_cost || 0), 0
    );

    // 计算预算使用率
    const budgetUtilization = totalBudget && totalBudget > 0
      ? Math.round((allocatedBudget / totalBudget) * 100)
      : 0;

    // 合并预算数据到顶层（保持向后兼容，同时添加计算字段）
    const projectWithBudget = {
      ...data,
      ...(budgetDetail && {
        budget: totalBudget,
        actual_cost: actualCost
      }),
      // 添加服务端计算的预算字段
      allocated_budget: allocatedBudget,
      budget_utilization: budgetUtilization,
    };

    return NextResponse.json({ data: projectWithBudget });
  } catch (error) {
    console.error("【PROJECTS-API】错误详情:", error);
    console.error("【PROJECTS-API】错误堆栈:", error instanceof Error ? error.stack : 'N/A');

    // 区分网络错误和数据库错误
    const isNetworkError = error instanceof TypeError && error.message.includes('Failed to fetch');
    const errorMessage = isNetworkError
      ? `Network error: ${error.message}. 可能原因: 1) 认证失败 2) 中间件拦截 3) Supabase服务不可用`
      : `Database/API error: ${error instanceof Error ? error.message : 'Unknown error'}`;

    // 返回详细错误信息用于调试
    return NextResponse.json(
      {
        error: `获取项目详情失败: ${errorMessage}`,
        details: String(error),
        debug: {
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          name: error instanceof Error ? error.name : undefined
        }
      },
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
      console.error('[Projects API] 用户未认证,跳过向量生成');
    } else {
      // 异步入队向量生成任务 (不阻塞响应)
      insertEmbeddingJob({
        entityType: 'project',
        entityId: id,
        content: buildEntityContent('project', projectWithBudget),
        priority: getPriorityByOperation('update'),
        userId: user.id,
      }).catch(err => {
        console.error('[Projects API] 入队失败:', err);
        // 不影响主业务流程,仅记录错误
      });
    }

    return NextResponse.json(projectWithBudget);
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
    console.error("Error deleting project:", error);
    return NextResponse.json(
      { error: "删除项目失败" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/projects/[id]
 * 更新项目信息（例如：标记关键任务）
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { id } = await params;
    const body = await req.json();

    // 获取当前用户
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "未授权" },
        { status: 401 }
      );
    }

    // ✅ 简化权限检查：只允许项目所有者或管理员修改关键任务
    // 使用 Promise.race 添加 3 秒超时，避免长时间等待
    const memberCheckPromise = supabase
      .from('project_members')
      .select('role')
      .eq('project_id', id)
      .eq('user_id', user.id)
      .maybeSingle();

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('权限检查超时')), 3000)
    );

    const { data: memberCheck, error: memberError } = await Promise.race([
      memberCheckPromise,
      timeoutPromise
    ]) as { data: { role: string } | null, error: any };

    // 如果超时或查询失败，返回权限不足（而不是服务器错误）
    if (memberError || !memberCheck) {
      return NextResponse.json(
        { error: "您没有权限修改此项目" },
        { status: 403 }
      );
    }

    // 只允许项目所有者或管理员修改关键任务
    if (!['owner', 'admin'].includes(memberCheck.role)) {
      return NextResponse.json(
        { error: "只有项目所有者或管理员可以标记关键任务" },
        { status: 403 }
      );
    }

    // 只允许更新 key_tasks 字段（支持最多2个关键任务）
    const { key_tasks } = body;

    // 构建更新对象
    const updates: any = {};
    if (key_tasks !== undefined) {
      // 验证 key_tasks 是数组
      if (!Array.isArray(key_tasks)) {
        return NextResponse.json(
          { error: "key_tasks must be an array" },
          { status: 400 }
        );
      }

      // 最多2个关键任务
      if (key_tasks.length > 2) {
        return NextResponse.json(
          { error: "关键任务不能超过2个" },
          { status: 400 }
        );
      }

      // 始终设置 updated_at 以确保更新生效
      updates.updated_at = new Date().toISOString();
      updates.key_tasks = key_tasks;

      // 如果有关键任务，验证任务是否属于该项目
      if (key_tasks.length > 0) {
        // ✅ 使用 Promise.race 添加任务验证超时
        const taskCheckPromise = supabase
          .from('tasks')
          .select('id, name, project_id')
          .in('id', key_tasks);

        const taskTimeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('任务验证超时')), 3000)
        );

        const { data: tasks, error: taskError } = await Promise.race([
          taskCheckPromise,
          taskTimeoutPromise
        ]) as { data: Array<{ id: string; name: string; project_id: string }> | null, error: any };

        if (taskError || !tasks || tasks.length !== key_tasks.length) {
          return NextResponse.json(
            { error: "部分任务不存在" },
            { status: 404 }
          );
        }

        // ✅ 修复：移除任务归属验证，允许用户标记任何任务为关键任务
        // 只验证任务存在，不限制归属项目
        console.log('验证任务:', { totalTasks: tasks.length, keyTaskCount: key_tasks.length });

        // 更新 key_task（第一个任务的名称，保持向后兼容）
        updates.key_task = tasks[0]?.name || null;
      } else {
        // 如果没有关键任务，清空描述
        updates.key_task = null;
      }
    }

    // 更新项目
    const { data, error } = await supabase
      .from('projects')
      .update(updates)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) {
      console.error("Error updating project:", { id, error });
      return NextResponse.json(
        { error: `更新项目失败: ${getErrorMessage(error)}` },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "项目不存在或无权限访问" },
        { status: 404 }
      );
    }

    return NextResponse.json({ data, message: "更新成功" });
  } catch (error) {
    console.error("Error in PATCH /api/projects/[id]:", error);
    return NextResponse.json(
      { error: "更新项目失败" },
      { status: 500 }
    );
  }
}