import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ScheduleAlert } from '@/types/professional';

// GET - 获取进度预警列表
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('project_id');
    const severity = searchParams.get('severity');
    const isActive = searchParams.get('active');

    let query = supabase
      .from('schedule_alerts')
      .select('*')
      .order('created_at', { ascending: false });

    if (projectId && projectId !== 'all') {
      query = query.eq('project_id', projectId);
    }

    if (severity && severity !== 'all') {
      query = query.eq('severity', severity);
    }

    if (isActive !== null) {
      query = query.eq('is_active', isActive === 'true');
    }

    const { data, error } = await query;

    if (error) {
      console.error('获取预警列表失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (error) {
    console.error('获取预警列表错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// POST - 创建进度预警或执行自动检查
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await request.json();

    // 如果是执行自动检查
    if (body.action === 'auto_check') {
      const projectId = body.project_id;

      if (!projectId) {
        return NextResponse.json({ error: '缺少项目ID' }, { status: 400 });
      }

      const alerts = await performAutomaticAlertCheck(supabase, projectId);
      return NextResponse.json({
        project_id: projectId,
        alerts_generated: alerts.length,
        alerts
      });
    }

    // 创建手动预警
    const { data, error } = await supabase
      .from('schedule_alerts')
      .insert([body])
      .select()
      .single();

    if (error) {
      console.error('创建预警失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('创建预警错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// PUT - 更新预警状态
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const action = searchParams.get('action');

    if (!id) {
      return NextResponse.json({ error: '缺少预警ID' }, { status: 400 });
    }

    let updateData: any = {};

    if (action === 'resolve') {
      updateData = {
        is_active: false,
        resolved_at: new Date().toISOString()
      };
    } else {
      const body = await request.json();
      updateData = body;
    }

    const { data, error } = await supabase
      .from('schedule_alerts')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('更新预警失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('更新预警错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// DELETE - 删除预警
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少预警ID' }, { status: 400 });
    }

    const { error } = await supabase
      .from('schedule_alerts')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('删除预警失败:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除预警错误:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

/**
 * 执行自动预警检查
 */
async function performAutomaticAlertCheck(supabase: any, projectId: string): Promise<ScheduleAlert[]> {
  const alerts: Partial<ScheduleAlert>[] = [];

  try {
    // 1. 检查任务延期风险
    const { data: overdueTasks } = await supabase
      .from('tasks')
      .select('id, title, due_date, status, progress')
      .eq('project_id', projectId)
      .lt('due_date', new Date().toISOString())
      .neq('status', 'completed');

    if (overdueTasks && overdueTasks.length > 0) {
      alerts.push({
        project_id: projectId,
        rule_type: 'delay_risk',
        severity: 'high',
        trigger_condition: '任务超过截止日期',
        current_value: overdueTasks.length,
        threshold_value: 0,
        message: `发现${overdueTasks.length}个逾期任务`,
        recommended_actions: [
          '立即评估逾期任务的影响',
          '调整资源分配',
          '更新项目计划',
          '通知相关干系人'
        ],
        is_active: true
      });
    }

    // 2. 检查里程碑风险
    const { data: milestones } = await supabase
      .from('tasks')
      .select('id, title, due_date, status, is_milestone')
      .eq('project_id', projectId)
      .eq('is_milestone', true)
      .neq('status', 'completed');

    if (milestones && milestones.length > 0) {
      const atRiskMilestones = milestones.filter(m => {
        const dueDate = new Date(m.due_date);
        const now = new Date();
        const daysToDeadline = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return daysToDeadline <= 7 && daysToDeadline > 0; // 7天内的里程碑
      });

      if (atRiskMilestones.length > 0) {
        alerts.push({
          project_id: projectId,
          rule_type: 'milestone_risk',
          severity: 'medium',
          trigger_condition: '里程碑即将到期',
          current_value: atRiskMilestones.length,
          threshold_value: 7,
          message: `${atRiskMilestones.length}个里程碑将在7天内到期`,
          recommended_actions: [
            '检查里程碑完成状态',
            '加速关键任务执行',
            '准备里程碑汇报',
            '评估后续计划影响'
          ],
          is_active: true
        });
      }
    }

    // 3. 检查资源冲突
    const { data: allocations } = await supabase
      .from('resource_allocations')
      .select(`
        *,
        resource:resources(name, availability_hours)
      `)
      .eq('project_id', projectId);

    if (allocations) {
      const resourceUtilization = new Map<string, number>();

      allocations.forEach((allocation: any) => {
        const current = resourceUtilization.get(allocation.resource_id) || 0;
        resourceUtilization.set(allocation.resource_id, current + allocation.allocated_hours);
      });

      const overallocatedResources = Array.from(resourceUtilization.entries()).filter(([resourceId, hours]) => {
        const allocation = allocations.find((a: any) => a.resource_id === resourceId);
        if (!allocation?.resource) return false;

        const monthlyAvailable = allocation.resource.availability_hours * 22; // 月工作时间
        return hours > monthlyAvailable;
      });

      if (overallocatedResources.length > 0) {
        alerts.push({
          project_id: projectId,
          rule_type: 'resource_conflict',
          severity: 'high',
          trigger_condition: '资源超分配',
          current_value: overallocatedResources.length,
          threshold_value: 0,
          message: `发现${overallocatedResources.length}个资源超分配`,
          recommended_actions: [
            '重新平衡资源分配',
            '寻找替代资源',
            '调整任务优先级',
            '考虑延期非关键任务'
          ],
          is_active: true
        });
      }
    }

    // 4. 保存生成的预警
    const alertsToSave = alerts.map(alert => ({
      ...alert,
      created_at: new Date().toISOString()
    }));

    if (alertsToSave.length > 0) {
      const { data: savedAlerts } = await supabase
        .from('schedule_alerts')
        .insert(alertsToSave)
        .select();

      return savedAlerts || [];
    }

    return [];
  } catch (error) {
    console.error('自动预警检查错误:', error);
    return [];
  }
}