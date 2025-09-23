import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// POST - 同步项目预算到成本管理模块
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. 获取所有有预算的项目
    // 尝试获取所有项目，包括planned_budget和budget字段
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select('*');

    if (projectsError) {
      console.error('获取项目列表失败:', projectsError);
      return NextResponse.json({ error: projectsError.message }, { status: 500 });
    }

    if (!projects || projects.length === 0) {
      return NextResponse.json({
        message: '没有需要同步的项目预算',
        synced: 0
      });
    }

    // 调试日志 - 查看实际的项目数据和所有可能的预算字段
    console.log('项目数据示例:', projects[0] ? {
      name: projects[0].name,
      budget: projects[0].budget,
      planned_budget: projects[0].planned_budget,
      actual_budget: projects[0].actual_budget,
      actual_cost: projects[0].actual_cost,
      所有字段: Object.keys(projects[0])
    } : '无项目');

    // 过滤出有预算的项目（检查多个可能的字段）
    const projectsWithBudget = projects.filter(p => {
      const budgetValue = p.planned_budget || p.budget || 0;
      return budgetValue > 0;
    });

    // 2. 获取已存在的预算记录
    const { data: existingBudgets, error: budgetsError } = await supabase
      .from('project_budgets')
      .select('project_id');

    if (budgetsError) {
      console.error('获取预算列表失败:', budgetsError);
      return NextResponse.json({ error: budgetsError.message }, { status: 500 });
    }

    const existingProjectIds = new Set(existingBudgets?.map(b => b.project_id) || []);
    let syncedCount = 0;
    let updatedCount = 0;
    const errors: any[] = [];

    // 如果没有有预算的项目，返回
    if (projectsWithBudget.length === 0) {
      return NextResponse.json({
        message: '没有需要同步的项目预算',
        synced: 0,
        checked: projects.length
      });
    }

    // 3. 同步每个项目的预算
    for (const project of projectsWithBudget) {
      try {
        if (existingProjectIds.has(project.id)) {
          // 如果预算记录已存在，更新计划价值
          // 支持多个可能的字段名：planned_budget 或 budget
          const rawBudget = project.planned_budget || project.budget || 0;
          const budgetValue = typeof rawBudget === 'string'
            ? parseFloat(rawBudget)
            : rawBudget;

          const rawActualCost = project.actual_budget || project.actual_cost || 0;
          const actualCostValue = typeof rawActualCost === 'string'
            ? parseFloat(rawActualCost)
            : rawActualCost;

          console.log(`更新成本管理 - 项目: ${project.name}, 计划价值(项目预算): ¥${budgetValue}, 实际成本: ¥${actualCostValue}`);

          const { error: updateError } = await supabase
            .from('project_budgets')
            .update({
              planned_value: budgetValue,
              actual_cost: actualCostValue,
              budget_name: `${project.name}`,
              description: `项目"${project.name}"的总体预算（计划价值）`,
              updated_at: new Date().toISOString()
            })
            .eq('project_id', project.id);

          if (updateError) {
            errors.push({ project: project.name, error: updateError.message });
          } else {
            updatedCount++;
          }
        } else {
          // 创建新的预算记录
          const budgetNumber = syncedCount + 1;
          const budgetId = `B${String(budgetNumber).padStart(3, '0')}`;

          // 支持多个可能的字段名：planned_budget 或 budget
          const rawBudget = project.planned_budget || project.budget || 0;
          const budgetValue = typeof rawBudget === 'string'
            ? parseFloat(rawBudget)
            : rawBudget;

          const rawActualCost = project.actual_budget || project.actual_cost || 0;
          const actualCostValue = typeof rawActualCost === 'string'
            ? parseFloat(rawActualCost)
            : rawActualCost;

          console.log(`创建成本记录 - 项目: ${project.name}, 计划价值(项目预算): ¥${budgetValue}, 实际成本: ¥${actualCostValue}`);

          const { error: insertError } = await supabase
            .from('project_budgets')
            .insert({
              project_id: project.id,
              budget_id: budgetId,
              budget_name: `${project.name}`,
              description: `项目"${project.name}"的总体预算（计划价值）`,
              category: 'development', // 默认类别
              planned_value: budgetValue,
              actual_cost: actualCostValue,
              earned_value: 0,
              status: 'active',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            });

          if (insertError) {
            errors.push({ project: project.name, error: insertError.message });
          } else {
            syncedCount++;
          }
        }
      } catch (error) {
        errors.push({ project: project.name, error: String(error) });
      }
    }

    // 4. 返回同步结果
    return NextResponse.json({
      message: '预算同步完成',
      synced: syncedCount,
      updated: updatedCount,
      total: projectsWithBudget.length,
      totalProjects: projects.length,
      errors: errors.length > 0 ? errors : undefined,
      debug: {
        firstProject: projects[0] ? {
          name: projects[0].name,
          keys: Object.keys(projects[0])
        } : null
      }
    });
  } catch (error) {
    console.error('同步预算错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// GET - 获取同步状态
export async function GET() {
  try {
    const supabase = await createClient();

    // 获取有预算的项目数量
    const { data: projectsWithBudget, error: projectsError } = await supabase
      .from('projects')
      .select('id, name, budget')
      .not('budget', 'is', null)
      .gt('budget', 0);

    if (projectsError) {
      throw projectsError;
    }

    // 获取已同步的预算记录数量
    const { data: budgets, error: budgetsError } = await supabase
      .from('project_budgets')
      .select('project_id');

    if (budgetsError) {
      throw budgetsError;
    }

    const syncedProjectIds = new Set(budgets?.map(b => b.project_id) || []);
    const unsyncedProjects = projectsWithBudget?.filter(p => !syncedProjectIds.has(p.id)) || [];

    return NextResponse.json({
      totalProjects: projectsWithBudget?.length || 0,
      syncedProjects: budgets?.length || 0,
      unsyncedProjects: unsyncedProjects.length,
      unsyncedList: unsyncedProjects.map(p => ({
        id: p.id,
        name: p.name,
        budget: p.budget
      }))
    });
  } catch (error) {
    console.error('获取同步状态错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}