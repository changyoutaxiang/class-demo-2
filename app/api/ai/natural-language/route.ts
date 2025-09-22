import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';
import { callAIModel, parseAIResponse } from '@/lib/ai/model-client';

interface NLCommand {
  type: 'create_task' | 'update_task' | 'query_status' | 'create_project' | 'general_help';
  confidence: number;
  params: Record<string, any>;
  explanation: string;
}

export async function POST(request: NextRequest) {
  try {
    const { message, projectId } = await request.json();

    if (!message) {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    // 获取项目上下文（如果提供了projectId）
    let projectContext = null;
    if (projectId) {
      projectContext = await getProjectContext(projectId);
    }

    // 解析自然语言命令
    const command = await parseNaturalLanguage(message, projectContext);

    // 执行命令
    const result = await executeCommand(command, projectId);

    return NextResponse.json({
      command,
      result,
      success: true
    });
  } catch (error) {
    console.error('Natural language processing error:', error);
    return NextResponse.json(
      { error: 'Failed to process natural language command' },
      { status: 500 }
    );
  }
}

async function getProjectContext(projectId: string) {
  try {
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select(`
        id,
        name,
        description,
        status,
        priority,
        project_group:project_groups(name)
      `)
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      return null;
    }

    const { data: tasks, error: tasksError } = await supabase
      .from('tasks')
      .select(`
        id,
        name,
        status,
        priority,
        owner,
        due_date
      `)
      .eq('project_id', projectId)
      .limit(10);

    return {
      project,
      tasks: tasks || []
    };
  } catch (error) {
    console.error('Error getting project context:', error);
    return null;
  }
}

async function parseNaturalLanguage(message: string, context: any): Promise<NLCommand> {

  const contextInfo = context ? `
当前项目背景：
- 项目名称：${context.project.name}
- 项目描述：${context.project.description || '无'}
- 项目状态：${context.project.status}
- 项目组：${context.project.project_group?.name || '未知'}

现有任务：
${context.tasks.map((task: any, index: number) =>
  `${index + 1}. ${task.name} - 状态：${task.status} - 负责人：${task.owner || '未分配'} - 截止：${task.due_date || '未设置'}`
).join('\n')}
` : '当前没有项目上下文信息。';

  const prompt = `你是一个项目管理助手，需要解析用户的自然语言指令并转换为结构化的命令。

${contextInfo}

用户消息："${message}"

请分析用户的意图，并返回以下JSON格式的响应：
{
  "type": "create_task|update_task|query_status|create_project|general_help",
  "confidence": 0.0-1.0,
  "params": {
    // 根据命令类型提取的参数
    // create_task: { "name": "任务名", "description": "描述", "priority": "high|medium|low", "owner": "负责人", "due_date": "YYYY-MM-DD" }
    // update_task: { "task_name": "任务名", "field": "status|priority|owner|due_date", "value": "新值" }
    // query_status: { "target": "project|task|all", "filter": "筛选条件" }
    // create_project: { "name": "项目名", "description": "描述", "priority": "high|medium|low" }
    // general_help: {}
  },
  "explanation": "解释这个命令的作用和提取的参数"
}

支持的任务状态：todo（待办）、in_progress（进行中）、done（已完成）、blocked（阻塞中）
支持的优先级：urgent（紧急）、high（高）、medium（中）、low（低）

示例：
- "创建一个名为'用户登录功能'的高优先级任务，负责人是张三，下周五截止" → create_task
- "将'数据库设计'任务的状态改为已完成" → update_task
- "查看当前项目的所有阻塞任务" → query_status
- "帮我创建一个新项目叫'移动端开发'" → create_project
- "如何使用这个系统？" → general_help

请分析用户的意图：`;

  try {
    const messages = [
      {
        role: 'system' as const,
        content: '你是一个项目管理助手，需要解析用户的自然语言指令并转换为结构化的命令。'
      },
      {
        role: 'user' as const,
        content: prompt
      }
    ];

    const content = await callAIModel(messages, {
      temperature: 0.1,
      max_tokens: 1000,
      modelType: 'flagship'
    });

    // 尝试解析JSON响应
    const parsedCommand = parseAIResponse(content);
    if (parsedCommand) {
      return parsedCommand;
    }

    // 如果无法解析，返回通用帮助
    return {
      type: 'general_help',
      confidence: 0.3,
      params: {},
      explanation: '抱歉，我无法理解您的指令，请尝试更明确的表达。'
    };
  } catch (error) {
    console.error('AI parsing error:', error);
    throw error;
  }
}

async function executeCommand(command: NLCommand, projectId?: string): Promise<any> {
  switch (command.type) {
    case 'create_task':
      return await createTask(command.params, projectId);

    case 'update_task':
      return await updateTask(command.params, projectId);

    case 'query_status':
      return await queryStatus(command.params, projectId);

    case 'create_project':
      return await createProject(command.params);

    case 'general_help':
      return {
        message: '我可以帮助您：\n1. 创建任务：例如"创建一个高优先级的登录功能任务"\n2. 更新任务：例如"将XX任务标记为已完成"\n3. 查询状态：例如"显示所有阻塞的任务"\n4. 创建项目：例如"创建一个新项目叫XX"\n\n请尝试用自然语言描述您想要执行的操作。'
      };

    default:
      return { error: '不支持的命令类型' };
  }
}

async function createTask(params: any, projectId?: string) {
  if (!projectId) {
    return { error: '需要在项目上下文中创建任务' };
  }

  try {
    const { data, error } = await supabase
      .from('tasks')
      .insert({
        project_id: projectId,
        name: params.name,
        description: params.description || '',
        status: 'todo',
        priority: params.priority || 'medium',
        owner: params.owner || null,
        due_date: params.due_date || null,
        estimated_hours: 0,
        actual_hours: 0
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      message: `任务"${params.name}"创建成功！`,
      task: data
    };
  } catch (error) {
    console.error('Error creating task:', error);
    return { error: '创建任务失败' };
  }
}

async function updateTask(params: any, projectId?: string) {
  try {
    // 首先查找任务
    let query = supabase
      .from('tasks')
      .select('id, name')
      .ilike('name', `%${params.task_name}%`);

    if (projectId) {
      query = query.eq('project_id', projectId);
    }

    const { data: tasks, error: searchError } = await query.limit(5);

    if (searchError || !tasks || tasks.length === 0) {
      return { error: `未找到名称包含"${params.task_name}"的任务` };
    }

    const task = tasks[0]; // 取第一个匹配的任务

    // 更新任务
    const updateData: any = {};
    updateData[params.field] = params.value;

    const { data, error } = await supabase
      .from('tasks')
      .update(updateData)
      .eq('id', task.id)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      message: `任务"${task.name}"的${params.field}已更新为"${params.value}"`,
      task: data
    };
  } catch (error) {
    console.error('Error updating task:', error);
    return { error: '更新任务失败' };
  }
}

async function queryStatus(params: any, projectId?: string) {
  try {
    let query = supabase
      .from('tasks')
      .select(`
        id,
        name,
        status,
        priority,
        owner,
        due_date,
        project:projects(name)
      `);

    if (projectId) {
      query = query.eq('project_id', projectId);
    }

    // 应用筛选条件
    if (params.filter) {
      // 确保filter是字符串
      const filterStr = typeof params.filter === 'string' ? params.filter : String(params.filter);

      if (filterStr.includes('阻塞') || filterStr.includes('blocked')) {
        query = query.eq('status', 'blocked');
      } else if (filterStr.includes('完成') || filterStr.includes('done')) {
        query = query.eq('status', 'done');
      } else if (filterStr.includes('进行中') || filterStr.includes('in_progress')) {
        query = query.eq('status', 'in_progress');
      } else if (filterStr.includes('待办') || filterStr.includes('todo')) {
        query = query.eq('status', 'todo');
      }
    }

    const { data: tasks, error } = await query.limit(20);

    if (error) throw error;

    return {
      success: true,
      tasks: tasks || [],
      message: `找到${tasks?.length || 0}个匹配的任务`
    };
  } catch (error) {
    console.error('Error querying status:', error);
    return { error: '查询状态失败' };
  }
}

async function createProject(params: any) {
  try {
    // 这里简化处理，实际应该让用户选择项目组
    const { data: defaultGroup } = await supabase
      .from('project_groups')
      .select('id')
      .limit(1)
      .single();

    if (!defaultGroup) {
      return { error: '未找到可用的项目组' };
    }

    const { data, error } = await supabase
      .from('projects')
      .insert({
        project_group_id: defaultGroup.id,
        name: params.name,
        description: params.description || '',
        status: 'planning',
        priority: params.priority || 'medium',
        progress_percentage: 0
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      message: `项目"${params.name}"创建成功！`,
      project: data
    };
  } catch (error) {
    console.error('Error creating project:', error);
    return { error: '创建项目失败' };
  }
}