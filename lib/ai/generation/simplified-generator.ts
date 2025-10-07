import { OpenRouterClient } from '../openrouter-client';
import { ConversationMessage } from '@/types/ai-dialogue';

export interface SimplifiedProject {
  name: string;
  projectGroupId: string;
  description: string;
  goals: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  startDate: string;
  endDate: string;
}

export interface SimplifiedTask {
  name: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  estimatedHours: number;
}

export interface SimplifiedStructure {
  project: SimplifiedProject;
  tasks: SimplifiedTask[];
}

const GENERATION_PROMPT = `你是一个项目管理专家。基于用户的对话历史，生成一个结构化的项目计划。

**重要**：只生成项目和任务两层结构，不要生成子任务！

返回JSON格式：
{
  "project": {
    "name": "项目名称",
    "projectGroupId": "项目组ID（从用户对话中推断，可选：AI训战营、团队建设、FSD原子场景、FSD基建、日常项目）",
    "description": "项目描述",
    "goals": "项目目标",
    "priority": "优先级（low/medium/high/urgent）",
    "startDate": "YYYY-MM-DD",
    "endDate": "YYYY-MM-DD"
  },
  "tasks": [
    {
      "name": "任务名称",
      "description": "任务描述",
      "priority": "优先级",
      "estimatedHours": 预估工时数字
    }
  ]
}

原则：
1. 项目名称要简洁明确
2. 任务数量建议3-8个
3. 每个任务要具体可执行
4. 工时估算要现实
5. 优先级要合理分配`;

export class SimplifiedGenerator {
  async generateStructure(
    messages: ConversationMessage[]
  ): Promise<SimplifiedStructure> {
    const conversationText = this.formatConversation(messages);
    const userPrompt = `对话历史：\n${conversationText}\n\n请生成项目结构。`;

    const client = new OpenRouterClient();
    const { result } = await client.analyzeWithRetry<SimplifiedStructure>(
      GENERATION_PROMPT,
      userPrompt,
      {
        temperature: 'structure_generation',
        parseJson: true,
        maxRetries: 3,
      }
    );

    return this.validateAndNormalizeStructure(result);
  }

  async generateMarkdown(structure: SimplifiedStructure): Promise<string> {
    const { project, tasks } = structure;

    const sections = [
      `# 项目：${project.name}`,
      '',
      '## 基本信息',
      `- 项目组：${this.getProjectGroupName(project.projectGroupId)}`,
      `- 优先级：${this.getPriorityLabel(project.priority)}`,
      `- 状态：规划中`,
      `- 开始日期：${project.startDate}`,
      `- 预计结束日期：${project.endDate}`,
      '',
      '## 项目描述',
      project.description,
      '',
      '## 项目目标',
      project.goals,
      '',
      '---',
      '',
      '## 任务列表',
      ''
    ];

    tasks.forEach((task, index) => {
      sections.push(`### ${index + 1}. ${task.name}`);
      sections.push(`- 描述：${task.description}`);
      sections.push(`- 优先级：${this.getPriorityLabel(task.priority)}`);
      sections.push(`- 预估工时：${task.estimatedHours}小时`);
      sections.push('');
    });

    return sections.join('\n');
  }

  private formatConversation(messages: ConversationMessage[]): string {
    return messages
      .map((msg, index) => {
        const role = msg.role === 'user' ? '用户' : 'AI';
        return `[第${index + 1}轮] ${role}: ${msg.content}`;
      })
      .join('\n\n');
  }

  private validateAndNormalizeStructure(structure: SimplifiedStructure): SimplifiedStructure {
    if (!structure.project || !structure.tasks || !Array.isArray(structure.tasks)) {
      throw new Error('生成的结构不完整');
    }

    structure.project.priority = this.normalizePriority(structure.project.priority);
    structure.tasks = structure.tasks.map(task => ({
      ...task,
      priority: this.normalizePriority(task.priority),
      estimatedHours: Math.max(1, Math.floor(task.estimatedHours || 1))
    }));

    return structure;
  }

  private normalizePriority(priority: string): 'low' | 'medium' | 'high' | 'urgent' {
    const normalized = priority.toLowerCase();
    if (['low', 'medium', 'high', 'urgent'].includes(normalized)) {
      return normalized as 'low' | 'medium' | 'high' | 'urgent';
    }
    return 'medium';
  }

  private getProjectGroupName(id: string): string {
    const groups: Record<string, string> = {
      'AI训战营': 'AI训战营',
      '团队建设': '团队建设',
      'FSD原子场景': 'FSD原子场景',
      'FSD基建': 'FSD基建',
      '日常项目': '日常项目'
    };
    return groups[id] || id;
  }

  private getPriorityLabel(priority: string): string {
    const labels: Record<string, string> = {
      low: '低',
      medium: '中',
      high: '高',
      urgent: '紧急'
    };
    return labels[priority] || '中';
  }

  parseMarkdownToStructure(markdown: string): SimplifiedStructure {
    const lines = markdown.split('\n');
    const project: Partial<SimplifiedProject> = {};
    const tasks: SimplifiedTask[] = [];

    let currentSection = '';
    let currentTask: Partial<SimplifiedTask> | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      if (line.startsWith('# 项目：')) {
        project.name = line.replace('# 项目：', '').trim();
      } else if (line.startsWith('## ')) {
        currentSection = line.replace('##', '').trim();
        currentTask = null;
      } else if (line.startsWith('### ')) {
        if (currentTask) {
          tasks.push(currentTask as SimplifiedTask);
        }
        const taskName = line.replace(/^### \d+\.\s*/, '').trim();
        currentTask = { name: taskName } as Partial<SimplifiedTask>;
      } else if (line.startsWith('- ')) {
        const content = line.substring(2);
        const [key, ...valueParts] = content.split('：');
        const value = valueParts.join('：').trim();

        if (currentSection === '基本信息') {
          if (key === '项目组') project.projectGroupId = value;
          else if (key === '优先级') project.priority = this.parsePriorityFromLabel(value);
          else if (key === '开始日期') project.startDate = value;
          else if (key === '预计结束日期') project.endDate = value;
        } else if (currentTask) {
          if (key === '描述') currentTask.description = value;
          else if (key === '优先级') currentTask.priority = this.parsePriorityFromLabel(value);
          else if (key === '预估工时') currentTask.estimatedHours = parseInt(value) || 1;
        }
      } else if (currentSection === '项目描述' && line && !line.startsWith('#')) {
        project.description = (project.description || '') + line + '\n';
      } else if (currentSection === '项目目标' && line && !line.startsWith('#')) {
        project.goals = (project.goals || '') + line + '\n';
      }
    }

    if (currentTask) {
      tasks.push(currentTask as SimplifiedTask);
    }

    return {
      project: project as SimplifiedProject,
      tasks
    };
  }

  private parsePriorityFromLabel(label: string): 'low' | 'medium' | 'high' | 'urgent' {
    const map: Record<string, 'low' | 'medium' | 'high' | 'urgent'> = {
      '低': 'low',
      '中': 'medium',
      '高': 'high',
      '紧急': 'urgent'
    };
    return map[label] || 'medium';
  }
}

export const simplifiedGenerator = new SimplifiedGenerator();