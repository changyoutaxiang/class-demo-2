import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { calculateCriticalPath, explainCriticalPath } from '@/lib/utils/criticalPathAnalysis';

// GET - 获取项目的关键路径分析
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('project_id');
    const explain = searchParams.get('explain');

    // 如果请求说明信息
    if (explain === 'true') {
      return NextResponse.json(explainCriticalPath());
    }

    if (!projectId) {
      return NextResponse.json({ error: '缺少项目ID' }, { status: 400 });
    }

    // 获取项目的任务数据
    const { data: tasks, error: tasksError } = await supabase
      .from('tasks')
      .select(`
        id,
        title,
        duration,
        dependencies,
        project_id
      `)
      .eq('project_id', projectId)
      .eq('status', 'active'); // 只包含活跃任务

    if (tasksError) {
      console.error('获取任务数据失败:', tasksError);
      return NextResponse.json({ error: tasksError.message }, { status: 500 });
    }

    if (!tasks || tasks.length === 0) {
      return NextResponse.json({
        error: '项目中没有可用于分析的任务',
        suggestion: '请确保项目中有任务并设置了持续时间和依赖关系'
      }, { status: 404 });
    }

    // 转换任务数据格式
    const taskData = tasks.map(task => ({
      id: task.id,
      name: task.title,
      duration: task.duration || 1, // 默认持续时间1天
      predecessors: task.dependencies || [] // 前置任务ID数组
    }));

    // 验证数据完整性
    const validationErrors = validateTaskData(taskData);
    if (validationErrors.length > 0) {
      return NextResponse.json({
        error: '任务数据验证失败',
        details: validationErrors
      }, { status: 400 });
    }

    // 执行关键路径分析
    const analysis = calculateCriticalPath(taskData, projectId);

    // 保存分析结果到数据库（可选）
    try {
      await supabase
        .from('critical_path_analyses')
        .upsert({
          project_id: projectId,
          analysis_data: analysis,
          created_at: new Date().toISOString()
        });
    } catch (saveError) {
      console.warn('保存分析结果失败:', saveError);
      // 不影响主要功能，继续返回结果
    }

    return NextResponse.json(analysis);

  } catch (error) {
    console.error('关键路径分析错误:', error);
    return NextResponse.json({
      error: '分析失败',
      details: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}

// POST - 模拟分析不同方案的影响
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { projectId, scenarios } = body;

    if (!projectId || !scenarios) {
      return NextResponse.json({
        error: '缺少必要参数',
        required: ['projectId', 'scenarios']
      }, { status: 400 });
    }

    const supabase = await createClient();

    // 获取基础任务数据
    const { data: tasks, error: tasksError } = await supabase
      .from('tasks')
      .select(`
        id,
        title,
        duration,
        dependencies,
        project_id
      `)
      .eq('project_id', projectId);

    if (tasksError || !tasks) {
      return NextResponse.json({ error: '获取任务数据失败' }, { status: 500 });
    }

    const results = [];

    // 分析每个方案
    for (const scenario of scenarios) {
      const modifiedTasks = tasks.map(task => {
        const modification = scenario.taskModifications?.find((mod: any) => mod.taskId === task.id);
        return {
          id: task.id,
          name: task.title,
          duration: modification?.newDuration ?? task.duration ?? 1,
          predecessors: modification?.newDependencies ?? task.dependencies ?? []
        };
      });

      const analysis = calculateCriticalPath(modifiedTasks, projectId);

      results.push({
        scenarioName: scenario.name,
        scenarioDescription: scenario.description,
        analysis,
        comparison: {
          durationChange: analysis.project_duration - (tasks.reduce((sum, t) => sum + (t.duration || 1), 0)),
          criticalPathChange: analysis.critical_path.length,
          riskLevel: analysis.recommendations.length
        }
      });
    }

    return NextResponse.json({
      projectId,
      scenarios: results,
      analysisDate: new Date().toISOString()
    });

  } catch (error) {
    console.error('方案分析错误:', error);
    return NextResponse.json({ error: '方案分析失败' }, { status: 500 });
  }
}

/**
 * 验证任务数据的完整性和有效性
 */
function validateTaskData(tasks: any[]): string[] {
  const errors: string[] = [];
  const taskIds = new Set(tasks.map(t => t.id));

  tasks.forEach((task, index) => {
    // 检查必要字段
    if (!task.id) {
      errors.push(`任务 ${index + 1}: 缺少ID`);
    }
    if (!task.name) {
      errors.push(`任务 ${task.id}: 缺少名称`);
    }
    if (typeof task.duration !== 'number' || task.duration <= 0) {
      errors.push(`任务 ${task.id}: 持续时间必须是正数`);
    }

    // 检查依赖关系
    if (task.predecessors && Array.isArray(task.predecessors)) {
      task.predecessors.forEach((predId: string) => {
        if (!taskIds.has(predId)) {
          errors.push(`任务 ${task.id}: 前置任务 ${predId} 不存在`);
        }
        if (predId === task.id) {
          errors.push(`任务 ${task.id}: 不能依赖自己`);
        }
      });
    }
  });

  // 检查循环依赖
  const cycleCheck = detectCycles(tasks);
  if (cycleCheck.length > 0) {
    errors.push(`检测到循环依赖: ${cycleCheck.join(' -> ')}`);
  }

  return errors;
}

/**
 * 检测循环依赖
 */
function detectCycles(tasks: any[]): string[] {
  const graph = new Map<string, string[]>();
  tasks.forEach(task => {
    graph.set(task.id, task.predecessors || []);
  });

  const visiting = new Set<string>();
  const visited = new Set<string>();

  function dfs(nodeId: string, path: string[]): string[] {
    if (visiting.has(nodeId)) {
      // 找到循环
      const cycleStart = path.indexOf(nodeId);
      return path.slice(cycleStart).concat(nodeId);
    }

    if (visited.has(nodeId)) {
      return [];
    }

    visiting.add(nodeId);
    const predecessors = graph.get(nodeId) || [];

    for (const predId of predecessors) {
      const cycle = dfs(predId, [...path, nodeId]);
      if (cycle.length > 0) {
        return cycle;
      }
    }

    visiting.delete(nodeId);
    visited.add(nodeId);
    return [];
  }

  for (const taskId of graph.keys()) {
    if (!visited.has(taskId)) {
      const cycle = dfs(taskId, []);
      if (cycle.length > 0) {
        return cycle;
      }
    }
  }

  return [];
}