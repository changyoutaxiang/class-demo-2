import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { callAIModel, parseAIResponse } from '@/lib/ai/model-client';
import { withAuth } from '@/lib/middleware/with-auth';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

interface NLCommand {
  type: 'create_task' | 'update_task' | 'query_status' | 'create_project' | 'general_help';
  confidence: number;
  params: Record<string, any>;
  explanation: string;
}

export const POST = withAuth(async (request, { user, supabase }) => {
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
      projectContext = await getProjectContext(projectId, supabase);
    }

    // 解析自然语言命令
    const command = await parseNaturalLanguage(message, projectContext, supabase);

    // 执行命令（user.id 已自动注入）
    const result = await executeCommand(command, projectId, supabase, user.id);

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
});

async function getProjectContext(projectId: string, supabase: SupabaseClient<Database>) {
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

async function parseNaturalLanguage(message: string, context: any, supabase: SupabaseClient<Database>): Promise<NLCommand> {

  const contextInfo = context ? `
当前项目背景：
- 项目名称：${context.project.name}
- 项目描述：${context.project.description || '无'}
- 项目状态：${context.project.status}
- 项目组：${context.project.project_group?.name || '未知'}

现有任务：
${context.tasks.map((task: any, index: number) =>
  `${index + 1}. ${task.name} - 状态：${task.status} - 负责人：${task.owner || '未分配'} - 完成日期：${task.due_date || '未设置'}`
).join('\n')}
` : '当前没有项目上下文信息。';

  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const tomorrowStr = new Date(today.getTime() + 86400000).toISOString().split('T')[0];

  const prompt = `你是智能项目管理命令解析器，精准理解自然语言指令。

## 解析流程

### 1. 意图识别 (基于动词)
- "创建/新建/添加" → create_task 或 create_project
- "更新/修改/改为/设置" → update_task
- "查看/显示/有哪些/列出" → query_status
- "怎么/如何/帮助" → general_help

### 2. 实体提取
**任务名**: "创建XX"、"XX任务"、"XX这个任务"
**负责人**: "负责人是X"、"X负责"、"分配给X"
**时间**:
- 今天=${todayStr}, 明天=${tomorrowStr}
- "下周X"=本周X+7天, "X天后"=今天+X
**优先级**: "紧急/urgent"→urgent, "高/重要"→high, "中/一般"→medium, "低"→low
**状态**: "完成/done"→done, "进行中"→in_progress, "待办"→todo, "阻塞"→blocked

### 3. Confidence评分
- 0.9-1.0: 所有必要信息完整
- 0.7-0.9: 意图明确，缺少可选参数
- 0.5-0.7: 意图较模糊
- <0.5: 不太清晰

### 4. 输出格式
\`\`\`json
{
  "type": "命令类型",
  "confidence": 0.85,
  "params": {...},
  "explanation": "解释"
}
\`\`\`

## 示例

**示例1: 创建任务**
输入: "创建任务'登录功能',高优先级,张三负责,明天完成"
输出:
\`\`\`json
{
  "type": "create_task",
  "confidence": 0.95,
  "params": {
    "name": "登录功能",
    "priority": "high",
    "owner": "张三",
    "due_date": "${tomorrowStr}"
  },
  "explanation": "创建高优先级任务'登录功能',负责人张三,明天截止"
}
\`\`\`

**示例2: 更新状态**
输入: "把数据库设计标为完成"
输出:
\`\`\`json
{
  "type": "update_task",
  "confidence": 0.9,
  "params": {
    "task_name": "数据库设计",
    "field": "status",
    "value": "done"
  },
  "explanation": "将任务'数据库设计'状态更新为已完成"
}
\`\`\`

**示例3: 查询**
输入: "显示所有阻塞的任务"
输出:
\`\`\`json
{
  "type": "query_status",
  "confidence": 0.95,
  "params": {
    "target": "task",
    "filter": "阻塞"
  },
  "explanation": "查询所有阻塞状态的任务"
}
\`\`\`

${contextInfo}

用户输入: "${message}"

请解析，只返回JSON，不要其他说明。`;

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

    const response = await callAIModel(messages, {
      temperature: 0.1,
      max_tokens: 1000,
      modelType: 'flagship'
    });

    // 尝试解析JSON响应
    const parsedCommand = parseAIResponse(response.content);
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

async function executeCommand(command: NLCommand, projectId: string | undefined, supabase: SupabaseClient<Database>, userId: string): Promise<any> {
  switch (command.type) {
    case 'create_task':
      return await createTask(command.params, projectId, supabase, userId);

    case 'update_task':
      return await updateTask(command.params, projectId, supabase);

    case 'query_status':
      return await queryStatus(command.params, projectId, supabase);

    case 'create_project':
      return await createProject(command.params, supabase, userId);

    case 'general_help':
      return {
        message: '我可以帮助您：\n1. 创建任务：例如"创建一个高优先级的登录功能任务"\n2. 更新任务：例如"将XX任务标记为已完成"\n3. 查询状态：例如"显示所有阻塞的任务"\n4. 创建项目：例如"创建一个新项目叫XX"\n\n请尝试用自然语言描述您想要执行的操作。'
      };

    default:
      return { error: '不支持的命令类型' };
  }
}

async function createTask(params: any, projectId: string | undefined, supabase: SupabaseClient<Database>, userId: string) {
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
        assigned_to: params.assigned_to || params.owner || null, // 使用 assigned_to UUID,兼容旧的 owner 参数
        due_date: params.due_date || null,
        estimated_hours: 0,
        actual_hours: 0,
        user_id: userId, // P0 修复：添加 user_id
        created_by: userId, // 添加 created_by
      } as any) // 临时保留：待 P1 类型定义完成后移除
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

async function updateTask(params: any, projectId: string | undefined, supabase: SupabaseClient<Database>) {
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

    const task: any = tasks[0]; // 取第一个匹配的任务

    // 更新任务
    const updateData: any = {};
    updateData[params.field] = params.value;

    const { data, error } = await (supabase
      .from('tasks') as any) // 临时保留：动态字段更新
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

async function queryStatus(params: any, projectId: string | undefined, supabase: SupabaseClient<Database>) {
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

async function createProject(params: any, supabase: SupabaseClient<Database>, userId: string) {
  try {
    // P0 修复：只查询用户自己的项目组
    const { data: defaultGroup } = await supabase
      .from('project_groups')
      .select('id')
      .eq('created_by', userId)
      .limit(1)
      .single();

    if (!defaultGroup) {
      return { error: '未找到可用的项目组' };
    }

    const { data, error } = await supabase
      .from('projects')
      .insert({
        project_group_id: (defaultGroup as any).id,
        name: params.name,
        description: params.description || '',
        status: 'planning',
        priority: params.priority || 'medium',
        progress_percentage: 0,
        user_id: userId, // P0 修复：添加 user_id
      } as any)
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