import { OpenRouterClient } from '../openrouter-client';
import { ConversationMessage, ConversationQuality, ProjectIntent, AIGeneratedStructure } from '@/types/ai-dialogue';
import { AI_CONFIG } from '../config';

function sanitizeString(input: string, maxLength?: number): string {
  let sanitized = input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();

  if (maxLength && sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  return sanitized;
}

function containsDangerousChars(str: string): boolean {
  return /\x00|[\u0000-\u001F\u007F-\u009F]/.test(str);
}

const SYSTEM_PROMPT = `你是一个专业的项目管理专家，擅长将自然语言的项目想法转化为结构化的项目计划。

你的任务是根据用户与AI助手的对话历史，生成一个完整的项目结构，包括：
1. 项目基本信息（名称、描述、优先级、时间范围）
2. 3-10个主要任务（每个任务包含名称、描述、优先级、预估工时）
3. 每个任务下3-5个子任务（包含标题、描述、预估工时、优先级）

**结构化输出要求**：
- 项目名称：简洁明确，10-30字
- 项目描述：详细说明项目目标和价值，50-200字
- 任务数量：3-10个，覆盖项目全生命周期
- 子任务数量：每个任务3-5个，可执行的具体行动
- 优先级：根据重要性和紧急性判断（low/medium/high）
- 预估工时：合理的小时数（子任务：1-8小时，任务：总和）
- 时间范围：根据工作量合理推算开始和结束日期

**时间规划原则**：
- 开始日期：从今天开始
- 结束日期：根据总工时计算（假设每天工作4小时）
- 考虑任务依赖关系和缓冲时间

**优先级判断**：
- High: 核心功能、阻塞性任务、有明确完成日期
- Medium: 重要但不紧急、可并行开发
- Low: 优化性工作、可延后的功能

你必须返回严格的JSON格式，不要包含任何其他文本。`;

export class StructureGenerator {
  private client: OpenRouterClient | null = null;

  private getClient(): OpenRouterClient {
    if (!this.client) {
      this.client = new OpenRouterClient();
    }
    return this.client;
  }

  async generateStructure(
    conversationHistory: ConversationMessage[],
    quality: ConversationQuality,
    intent: ProjectIntent
  ): Promise<{ structure: AIGeneratedStructure; generationTimeMs: number; usage: any; modelUsed: string }> {
    const startTime = Date.now();

    const userPrompt = this.buildUserPrompt(conversationHistory, quality, intent);

    try {
      const client = this.getClient();
      const { result, usage, modelUsed } = await client.analyzeWithRetry<AIGeneratedStructure>(
        SYSTEM_PROMPT,
        userPrompt,
        {
          temperature: 'structure_generation',
          maxTokens: AI_CONFIG.maxTokens.structure_generation,
          parseJson: true,
          maxRetries: 3,
        }
      );

      const generationTimeMs = Date.now() - startTime;

      const validatedStructure = this.validateAndEnhanceStructure(result);

      return {
        structure: validatedStructure,
        generationTimeMs,
        usage,
        modelUsed,
      };
    } catch (error) {
      console.error('Structure generation failed:', error);
      throw new Error('生成项目结构失败，请重试');
    }
  }

  private buildUserPrompt(
    conversationHistory: ConversationMessage[],
    quality: ConversationQuality,
    intent: ProjectIntent
  ): string {
    const conversationText = conversationHistory
      .map((msg: any) => `${msg.role === 'user' ? '用户' : 'AI助手'}: ${msg.content}`)
      .join('\n\n');

    const today = new Date().toISOString().split('T')[0];

    return `# 对话历史
${conversationText}

# 项目意图分析
- 项目类型: ${intent.projectType}
- 主要目标: ${intent.mainGoal}
- 关键方面: ${intent.keyAspects.join(', ')}

# 质量评分
- 清晰度: ${quality.clarity}/100
- 深度: ${quality.depth}/100
- 就绪度: ${quality.readiness}/100

# 今天日期
${today}

请根据以上信息，生成一个完整的项目结构。返回JSON格式：

{
  "project": {
    "name": "项目名称",
    "description": "项目描述",
    "projectGroupId": "",
    "projectGroupName": "",
    "matchReasoning": "",
    "startDate": "YYYY-MM-DD",
    "endDate": "YYYY-MM-DD",
    "priority": "low|medium|high",
    "status": "planning"
  },
  "tasks": [
    {
      "name": "任务名称",
      "description": "任务描述",
      "priority": "low|medium|high",
      "estimatedHours": 20,
      "subtasks": [
        {
          "title": "子任务标题",
          "description": "子任务描述",
          "estimatedHours": 4,
          "priority": "low|medium|high"
        }
      ]
    }
  ]
}

注意：projectGroupId 和 projectGroupName 暂时留空，将由后续的项目组匹配器填充。`;
  }

  private validateAndEnhanceStructure(structure: AIGeneratedStructure): AIGeneratedStructure {
    if (!structure.project || !structure.tasks || !Array.isArray(structure.tasks)) {
      throw new Error('生成的结构格式不正确');
    }

    if (!structure.project.name || structure.project.name.trim().length === 0) {
      throw new Error('项目名称不能为空');
    }

    if (containsDangerousChars(structure.project.name)) {
      throw new Error('项目名称包含非法字符');
    }

    structure.project.name = sanitizeString(structure.project.name, 100);

    if (structure.project.name.length === 0) {
      throw new Error('项目名称清理后为空');
    }

    if (structure.project.description) {
      structure.project.description = sanitizeString(structure.project.description, 2000);
    }

    const validPriorities = ['low', 'medium', 'high'];
    if (!validPriorities.includes(structure.project.priority)) {
      console.warn(`无效的优先级 "${structure.project.priority}"，已设置为默认值 "medium"`);
      structure.project.priority = 'medium';
    }

    if (structure.project.startDate) {
      const startDate = new Date(structure.project.startDate);
      if (isNaN(startDate.getTime())) {
        throw new Error('开始日期格式无效');
      }
    } else {
      structure.project.startDate = new Date().toISOString().split('T')[0];
    }

    if (structure.project.endDate) {
      const endDate = new Date(structure.project.endDate);
      if (isNaN(endDate.getTime())) {
        throw new Error('结束日期格式无效');
      }

      if (structure.project.startDate) {
        const startDate = new Date(structure.project.startDate);
        if (endDate <= startDate) {
          throw new Error('结束日期必须晚于开始日期');
        }
      }
    } else {
      const totalHours = structure.tasks.reduce((sum, task) => sum + (task.estimatedHours || 0), 0);
      const estimatedDays = Math.ceil(totalHours / 4);
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + estimatedDays);
      structure.project.endDate = endDate.toISOString().split('T')[0];
    }

    if (!structure.project.status) {
      structure.project.status = 'planning';
    }

    if (structure.tasks.length < 3 || structure.tasks.length > 10) {
      throw new Error(`任务数量异常: ${structure.tasks.length}个（应为3-10个）`);
    }

    structure.tasks.forEach((task, taskIndex) => {
      if (!task.name || task.name.trim().length === 0) {
        throw new Error(`任务 ${taskIndex + 1} 名称不能为空`);
      }

      task.name = sanitizeString(task.name, 100);
      if (task.name.length === 0) {
        throw new Error(`任务 ${taskIndex + 1} 名称清理后为空`);
      }

      if (task.description) {
        task.description = sanitizeString(task.description, 500);
      }

      if (task.estimatedHours < 0 || task.estimatedHours > 1000) {
        throw new Error(`任务 "${task.name}" 工时异常: ${task.estimatedHours}小时（应为0-1000）`);
      }

      if (!validPriorities.includes(task.priority)) {
        console.warn(`任务 "${task.name}" 优先级无效，已设置为 "medium"`);
        task.priority = 'medium';
      }

      if (!task.subtasks || !Array.isArray(task.subtasks)) {
        throw new Error(`任务 ${taskIndex + 1} 缺少子任务`);
      }

      if (task.subtasks.length < 3 || task.subtasks.length > 5) {
        throw new Error(
          `任务 "${task.name}" 子任务数量异常: ${task.subtasks.length}个（应为3-5个）`
        );
      }

      task.subtasks.forEach((subtask, subtaskIndex) => {
        if (!subtask.title || subtask.title.trim().length === 0) {
          throw new Error(`任务 "${task.name}" 的子任务 ${subtaskIndex + 1} 标题不能为空`);
        }

        subtask.title = sanitizeString(subtask.title, 100);
        if (subtask.title.length === 0) {
          throw new Error(`任务 "${task.name}" 的子任务 ${subtaskIndex + 1} 标题清理后为空`);
        }

        if (subtask.description) {
          subtask.description = sanitizeString(subtask.description, 500);
        }

        if (subtask.estimatedHours < 0 || subtask.estimatedHours > 100) {
          throw new Error(
            `子任务 "${subtask.title}" 工时异常: ${subtask.estimatedHours}小时（应为0-100）`
          );
        }

        if (!validPriorities.includes(subtask.priority)) {
          console.warn(`子任务 "${subtask.title}" 优先级无效，已设置为 "medium"`);
          subtask.priority = 'medium';
        }
      });

      const totalSubtaskHours = task.subtasks.reduce(
        (sum, subtask) => sum + (subtask.estimatedHours || 0),
        0
      );

      if (Math.abs(totalSubtaskHours - task.estimatedHours) > task.estimatedHours * 0.2) {
        console.warn(
          `任务 "${task.name}" 工时不一致: 任务${task.estimatedHours}h vs 子任务总计${totalSubtaskHours}h，已自动修正`
        );
        task.estimatedHours = totalSubtaskHours;
      }
    });

    return structure;
  }

  getStructureSummary(structure: AIGeneratedStructure): string {
    const taskCount = structure.tasks.length;
    const subtaskCount = structure.tasks.reduce((sum, task) => sum + task.subtasks.length, 0);
    const totalHours = structure.tasks.reduce((sum, task) => sum + task.estimatedHours, 0);

    return `项目"${structure.project.name}": ${taskCount}个任务, ${subtaskCount}个子任务, 预计${totalHours}小时`;
  }
}

export const structureGenerator = new StructureGenerator();