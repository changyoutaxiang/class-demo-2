import { OpenRouterClient } from '../openrouter-client';
import { ProjectMatcher } from './project-matcher';
import { TaskMatcher } from './task-matcher';
import {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ContentType,
  TaskData,
  ProjectData,
  NoteData,
  AutoResult,
  QuickAnalyzeRequest,
  SmartMatching,
} from '@/types/quick-create';

export type AnalyzeResult =
  | { type: 'task'; content: TaskData; smartMatching?: SmartMatching }
  | { type: 'project'; content: ProjectData; smartMatching?: SmartMatching }
  | { type: 'note'; content: NoteData; smartMatching?: SmartMatching }
  | { type: 'auto'; content: AutoResult; smartMatching?: SmartMatching };

export class QuickAnalyzer {
  private client: OpenRouterClient;
  private projectMatcher: ProjectMatcher;
  private taskMatcher: TaskMatcher;

  constructor(apiKey?: string) {
    this.client = new OpenRouterClient(apiKey);
    this.projectMatcher = new ProjectMatcher(apiKey);
    this.taskMatcher = new TaskMatcher(apiKey);
  }

  async analyze(request: QuickAnalyzeRequest, userId: string): Promise<AnalyzeResult> {
    const { text, type, context } = request;

    if (type === 'auto') {
      return await this.analyzeAuto(text, context, userId);
    }

    switch (type) {
      case 'task':
        return await this.analyzeTask(text, context, userId);
      case 'project':
        return await this.analyzeProject(text, context, userId);
      case 'note':
        return await this.analyzeNote(text, context, userId);
      default:
        throw new Error(`Unsupported content type: ${type}`);
    }
  }

  private async analyzeTask(
    text: string,
    context?: QuickAnalyzeRequest['context'],
    userId?: string
  ): Promise<AnalyzeResult> {
    const systemPrompt = this.getTaskSystemPrompt();
    const userPrompt = this.getTaskUserPrompt(text, context);

    const { result } = await this.client.analyzeWithRetry<TaskData>(systemPrompt, userPrompt, {
      temperature: 'quick_adjustment',
      maxTokens: 2000,
      parseJson: true,
      maxRetries: 2,
    });

    let smartMatching: SmartMatching | undefined;
    if (userId) {
      smartMatching = await this.projectMatcher.matchProject(text, userId, context);
    }

    return {
      type: 'task',
      content: result,
      smartMatching,
    };
  }

  private async analyzeProject(
    text: string,
    context?: QuickAnalyzeRequest['context'],
    userId?: string
  ): Promise<AnalyzeResult> {
    const systemPrompt = this.getProjectSystemPrompt();
    const userPrompt = this.getProjectUserPrompt(text, context);

    const { result } = await this.client.analyzeWithRetry<ProjectData>(systemPrompt, userPrompt, {
      temperature: 'quick_adjustment',
      maxTokens: 2000,
      parseJson: true,
      maxRetries: 2,
    });

    let smartMatching: SmartMatching | undefined;
    if (userId && context?.projectGroupId) {
      smartMatching = {
        projectGroupId: context.projectGroupId,
        projectGroupName: '',
        confidence: 0.7,
        reason: '在项目组页面创建项目',
      };
    }

    return {
      type: 'project',
      content: result,
      smartMatching,
    };
  }

  private async analyzeNote(
    text: string,
    context?: QuickAnalyzeRequest['context'],
    userId?: string
  ): Promise<AnalyzeResult> {
    const systemPrompt = this.getNoteSystemPrompt();
    const userPrompt = this.getNoteUserPrompt(text, context);

    const { result } = await this.client.analyzeWithRetry<NoteData>(systemPrompt, userPrompt, {
      temperature: 'quick_adjustment',
      maxTokens: 2000,
      parseJson: true,
      maxRetries: 2,
    });

    let smartMatching: SmartMatching | undefined;
    if (userId) {
      const taskMatch = await this.taskMatcher.matchTask(text, userId, context);

      if (taskMatch && taskMatch.confidence >= 0.5) {
        smartMatching = taskMatch;
      } else {
        const projectMatch = await this.projectMatcher.matchProject(text, userId, context);
        if (projectMatch) {
          smartMatching = projectMatch;
        }
      }
    }

    return {
      type: 'note',
      content: result,
      smartMatching,
    };
  }

  private async analyzeAuto(
    text: string,
    context?: QuickAnalyzeRequest['context'],
    userId?: string
  ): Promise<AnalyzeResult> {
    const systemPrompt = this.getAutoSystemPrompt();
    const userPrompt = this.getAutoUserPrompt(text, context);

    const { result } = await this.client.analyzeWithRetry<AutoResult>(systemPrompt, userPrompt, {
      temperature: 'understanding',
      maxTokens: 2000,
      parseJson: true,
      maxRetries: 2,
    });

    let smartMatching: SmartMatching | undefined;
    if (userId) {
      if (result.detectedType === 'note') {
        const taskMatch = await this.taskMatcher.matchTask(text, userId, context);

        if (taskMatch && taskMatch.confidence >= 0.5) {
          smartMatching = taskMatch;
        } else {
          const projectMatch = await this.projectMatcher.matchProject(text, userId, context);
          if (projectMatch) {
            smartMatching = projectMatch;
          }
        }
      } else if (result.detectedType === 'task') {
        smartMatching = await this.projectMatcher.matchProject(text, userId, context);
      }
    }

    return {
      type: 'auto',
      content: result,
      smartMatching,
    };
  }

  private getTaskSystemPrompt(): string {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    return `你是一个专业的任务分析助手。你的工作是将用户的自然语言输入转换为结构化的任务数据。

**当前日期**: ${todayStr}

任务状态(status):
- planning: 规划中,还在思考阶段
- todo: 待办,已确定要做但未开始
- in_progress: 进行中,正在执行
- done: 已完成
- blocked: 阻塞中,遇到问题无法继续
- pending: 搁置中,暂时不做

优先级(priority):
- low: 低优先级
- medium: 中等优先级(默认)
- high: 高优先级
- urgent: 紧急

时间解析规则:
- "今天"、"今日" → ${todayStr}T00:00:00.000Z
- "明天" → ${tomorrowStr}T00:00:00.000Z
- "下周一" → 下周一的日期,格式为 YYYY-MM-DDTHH:mm:ss.sssZ
- "3天后"、"一周后" → 从今天(${todayStr})开始计算的相对日期
- 具体日期如"2025-01-20"、"1月20日" → 该日期的午夜 00:00:00
- 没有提到时间 → null
- **重要**: 所有日期必须返回 ISO 8601 格式的 UTC 时间字符串

你需要:
1. 提取任务的标题(简洁明确)
2. 分析任务的详细描述
3. 判断任务的优先级
4. 推断任务的状态
5. 解析完成日期(如果有)
6. 如果上下文中有项目ID,可以推荐关联到该项目

必须返回JSON格式,schema如下:
{
  "title": "任务标题",
  "description": "任务描述",
  "status": "todo",
  "priority": "medium",
  "due_date": "2025-01-20T00:00:00.000Z" | null,
  "suggested_project": "可选的项目推荐" | null
}`;
  }

  private buildUserPrompt(
    text: string,
    context?: QuickAnalyzeRequest['context'],
    instruction?: string
  ): string {
    let prompt = `用户输入: ${text}`;

    if (context) {
      const contextParts: string[] = [];
      if (context.currentPage) {
        contextParts.push(`当前页面: ${context.currentPage}`);
      }
      if (context.projectId) {
        contextParts.push(`当前项目ID: ${context.projectId}`);
      }
      if (context.projectGroupId) {
        contextParts.push(`当前项目组ID: ${context.projectGroupId}`);
      }

      if (contextParts.length > 0) {
        prompt += `\n\n上下文信息:\n- ${contextParts.join('\n- ')}`;
      }
    }

    prompt += instruction || '\n\n请分析用户输入并返回JSON格式的数据。';
    return prompt;
  }

  private getTaskUserPrompt(text: string, context?: QuickAnalyzeRequest['context']): string {
    return this.buildUserPrompt(text, context, '\n\n请分析用户输入并返回JSON格式的任务数据。');
  }

  private getProjectSystemPrompt(): string {
    return `你是一个专业的项目分析助手。你的工作是将用户的自然语言输入转换为结构化的项目数据。

优先级(priority):
- 低: 低优先级
- 中: 中等优先级(默认)
- 高: 高优先级
- 紧急: 紧急优先级

状态(status):
- 规划中: 项目正在规划阶段(默认)
- 进行中: 项目正在执行
- 已暂停: 项目暂时停止
- 已完成: 项目已完成
- 已取消: 项目已取消

你需要:
1. 提取项目的名称(简洁明确，不超过100字符)
2. 分析项目的详细描述(不超过500字符)
3. 判断项目的优先级(返回中文)
4. 推断项目的状态(默认"规划中")

必须返回JSON格式,schema如下:
{
  "name": "项目名称",
  "description": "项目描述",
  "priority": "中",
  "status": "规划中"
}`;
  }

  private getProjectUserPrompt(text: string, context?: QuickAnalyzeRequest['context']): string {
    return this.buildUserPrompt(text, context, '\n\n请分析用户输入并返回JSON格式的项目数据。');
  }

  private getNoteSystemPrompt(): string {
    return `你是一个专业的笔记分析助手。你的工作是将用户的自然语言输入转换为结构化的笔记数据。

你需要:
1. 提取笔记的标题(如果用户提供,否则自动生成简洁标题)
2. 整理笔记的内容(保持用户的原意,可以适当格式化)
3. 提取关键词作为标签(3-5个)
4. 判断是否需要标记为收藏(根据用户的语气和重要性)

标签提取规则:
- 提取关键主题词
- 每个标签2-4个字
- 标签数量控制在3-5个
- 避免过于宽泛的标签

必须返回JSON格式,schema如下:
{
  "title": "笔记标题",
  "content": "笔记内容",
  "tags": ["标签1", "标签2", "标签3"],
  "is_favorite": false
}`;
  }

  private getNoteUserPrompt(text: string, context?: QuickAnalyzeRequest['context']): string {
    return this.buildUserPrompt(text, context, '\n\n请分析用户输入并返回JSON格式的笔记数据。');
  }

  private getAutoSystemPrompt(): string {
    return `你是一个智能内容类型识别助手。你需要判断用户输入的内容最可能是任务、项目还是笔记,并提取相应的结构化数据。

内容类型判断规则:

**任务(task)**:
- 包含明确的动作词: "做"、"完成"、"处理"、"修复"、"实现"等
- 有具体的可执行目标
- 可能包含时间限制
- 通常是单一的、可在短期内完成的工作项
- 例如: "明天完成报告"、"修复登录bug"、"给客户发邮件"

**项目(project)**:
- 包含多个步骤或阶段
- 是较大规模的工作集合
- 时间跨度较长
- 可能包含多个子任务
- 例如: "开发用户管理系统"、"筹备年会活动"、"学习React框架"

**笔记(note)**:
- 记录信息、想法、知识点
- 没有明确的行动要求
- 更像是存档或备忘
- 可能包含大段文字
- 例如: "今天的会议要点"、"React Hooks学习笔记"、"项目需求整理"

置信度(confidence):
- 0.9-1.0: 非常确定
- 0.7-0.89: 比较确定
- 0.5-0.69: 一般确定
- <0.5: 不太确定(此时应选择最可能的类型)

你需要返回JSON格式,包含:
1. detectedType: 识别出的类型 (task/project/note)
2. confidence: 置信度 (0-1之间的数字)
3. reason: 判断理由 (简短说明为什么是这个类型)
4. data: 对应类型的结构化数据

Schema示例:

对于task:
{
  "detectedType": "task",
  "confidence": 0.9,
  "reason": "包含明确的动作词'完成'和时间限制'明天'",
  "data": {
    "title": "任务标题",
    "description": "任务描述",
    "status": "todo",
    "priority": "medium",
    "due_date": "2025-01-20T00:00:00.000Z" | null,
    "suggested_project": null
  }
}

对于project:
{
  "detectedType": "project",
  "confidence": 0.85,
  "reason": "描述了一个包含多个步骤的较大工作项",
  "data": {
    "name": "项目名称",
    "description": "项目描述",
    "priority": "中",
    "status": "规划中"
  }
}

对于note:
{
  "detectedType": "note",
  "confidence": 0.8,
  "reason": "是信息记录而非行动项",
  "data": {
    "title": "笔记标题",
    "content": "笔记内容",
    "tags": ["标签1", "标签2"],
    "is_favorite": false
  }
}`;
  }

  private getAutoUserPrompt(text: string, context?: QuickAnalyzeRequest['context']): string {
    return this.buildUserPrompt(text, context, '\n\n请识别内容类型并返回JSON格式的数据。');
  }
}