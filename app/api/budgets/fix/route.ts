import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';

// POST - 修复现有预算记录的编号和名称
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. 获取所有预算记录（只选择基础字段）
    const { data: budgets, error: budgetsError } = await supabase
      .from('project_budgets')
      .select(`
        id,
        project_id,
        total_budget
      `)
      .order('created_at', { ascending: true });

    if (budgetsError) {
      console.error('获取预算列表失败:', budgetsError);
      return NextResponse.json({ error: budgetsError.message }, { status: 500 });
    }

    if (!budgets || budgets.length === 0) {
      return NextResponse.json({
        message: '没有需要修复的预算记录',
        fixed: 0
      });
    }

    // 2. 生成编号的辅助函数
    const generateBudgetId = (index: number) => {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const seq = String(index + 1).padStart(3, '0');
      return `BUD-${year}${month}-${seq}`;
    };

    // 3. 修复每条记录
    let fixedCount = 0;
    let budgetIndex = 0;
    const errors: any[] = [];

    for (const budget of budgets) {
      try {
        // 获取项目信息
        const { data: project } = await supabase
          .from('projects')
          .select('name')
          .eq('id', budget.project_id)
          .single();

        const updateData: any = {};

        // 生成编号
        updateData.budget_id = generateBudgetId(budgetIndex);
        budgetIndex++;

        // 设置名称
        if (project) {
          updateData.budget_name = project.name;
          updateData.description = `项目"${project.name}"的总体预算`;
        }

        // 确保 total_budget 有值
        const budgetValue = budget.total_budget || 0;
        if (budgetValue > 0) {
          updateData.total_budget = budgetValue;
        }

        // 更新记录
        const { error: updateError } = await supabase
          .from('project_budgets')
          .update(updateData)
          .eq('id', budget.id);

        if (updateError) {
          errors.push({
            budget_id: budget.id,
            error: updateError.message
          });
        } else {
          fixedCount++;
          console.log(`修复预算记录 - 项目: ${project?.name}, 编号: ${updateData.budget_id}`);
        }
      } catch (error) {
        errors.push({
          budget_id: budget.id,
          error: String(error)
        });
      }
    }

    // 4. 返回结果
    return NextResponse.json({
      message: '预算记录修复完成',
      total: budgets.length,
      fixed: fixedCount,
      skipped: budgets.length - fixedCount,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    console.error('修复预算记录错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}