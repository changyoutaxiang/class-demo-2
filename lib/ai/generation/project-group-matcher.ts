import { OpenRouterClient } from '../openrouter-client';
import { AIGeneratedStructure, ProjectIntent } from '@/types/ai-dialogue';
import { AI_CONFIG } from '../config';

const FIXED_PROJECT_GROUPS = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'AI训战营',
    description: 'AI技能培训、实战演练、算法学习、模型训练等AI相关学习项目',
    keywords: ['AI', '机器学习', '深度学习', '算法', '模型', '训练营', 'LLM', 'GPT', 'NLP', '计算机视觉'],
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    name: '团队建设',
    description: '团队协作、培训、文化建设、活动组织等人员相关项目',
    keywords: ['团队', '协作', '培训', '文化', '活动', '沟通', '管理', '人员', '招聘', '团建'],
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'FSD原子场景',
    description: '自动驾驶功能场景开发、测试、验证等具体场景项目',
    keywords: ['自动驾驶', 'FSD', '场景', '测试', '仿真', 'L2', 'L4', '感知', '决策', '控制'],
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    name: 'FSD基建',
    description: '自动驾驶基础设施、工具链、平台建设等底层支撑项目',
    keywords: ['基建', '工具链', '平台', '基础设施', '框架', '系统', '架构', '开发工具', 'CI/CD', '数据平台'],
  },
  {
    id: '55555555-5555-5555-5555-555555555555',
    name: '日常项目',
    description: '日常工作、个人提升、杂项任务等不属于其他分类的项目',
    keywords: ['日常', '个人', '学习', '杂项', '其他', '生活', '健康', '财务', '阅读', '总结'],
  },
] as const;

const SYSTEM_PROMPT = `你是一个项目分类专家，需要将项目精确匹配到以下5个项目组之一：

${FIXED_PROJECT_GROUPS.map(
  (group, index) => `${index + 1}. **${group.name}**
   描述: ${group.description}
   关键词: ${group.keywords.join('、')}`
).join('\n\n')}

**匹配原则**：
1. 优先匹配核心业务领域（AI训战营、FSD相关）
2. 团队建设优先于日常项目
3. 无法明确分类时默认选择"日常项目"
4. 置信度评分：80-100非常确定，60-79较确定，40-59不太确定，<40随意猜测

**输出格式**：
返回严格的JSON格式，不要包含任何其他文本：
{
  "projectGroupId": "匹配的项目组ID",
  "projectGroupName": "匹配的项目组名称",
  "confidence": 85,
  "reasoning": "详细的匹配理由，说明为什么选择这个项目组"
}`;

interface MatchResult {
  projectGroupId: string;
  projectGroupName: string;
  confidence: number;
  reasoning: string;
}

export class ProjectGroupMatcher {
  private client: OpenRouterClient | null = null;

  private getClient(): OpenRouterClient {
    if (!this.client) {
      this.client = new OpenRouterClient();
    }
    return this.client;
  }

  async matchProjectGroup(
    structure: AIGeneratedStructure,
    intent: ProjectIntent
  ): Promise<MatchResult> {
    const userPrompt = this.buildMatchPrompt(structure, intent);

    try {
      const client = this.getClient();
      const { result } = await client.analyzeWithRetry<MatchResult>(
        SYSTEM_PROMPT,
        userPrompt,
        {
          temperature: 'understanding',
          maxTokens: AI_CONFIG.maxTokens.default,
          parseJson: true,
          maxRetries: 2,
        }
      );

      this.validateMatchResult(result);

      return result;
    } catch (error) {
      console.error('Project group matching failed:', error);

      return this.fallbackMatch(structure, intent);
    }
  }

  private buildMatchPrompt(structure: AIGeneratedStructure, intent: ProjectIntent): string {
    const taskNames = structure.tasks.map((task: any) => task.name).join('、');

    return `# 项目信息
**项目名称**: ${structure.project.name}
**项目描述**: ${structure.project.description}
**任务列表**: ${taskNames}

# 意图分析
**项目类型**: ${intent.projectType}
**主要目标**: ${intent.mainGoal}
**关键方面**: ${intent.keyAspects.join('、')}

请根据以上信息，将这个项目匹配到最合适的项目组。`;
  }

  private validateMatchResult(result: MatchResult): void {
    const validGroupIds: string[] = FIXED_PROJECT_GROUPS.map((g: any) => g.id);

    if (!validGroupIds.includes(result.projectGroupId)) {
      throw new Error(`无效的项目组ID: ${result.projectGroupId}`);
    }

    if (result.confidence < 0 || result.confidence > 100) {
      throw new Error(`无效的置信度: ${result.confidence}`);
    }

    const matchedGroup = FIXED_PROJECT_GROUPS.find((g) => g.id === result.projectGroupId);
    if (matchedGroup && result.projectGroupName !== matchedGroup.name) {
      console.warn(
        `项目组名称不匹配: ${result.projectGroupName} vs ${matchedGroup.name}, 已自动修正`
      );
      result.projectGroupName = matchedGroup.name;
    }
  }

  private fallbackMatch(structure: AIGeneratedStructure, intent: ProjectIntent): MatchResult {
    console.warn('AI匹配失败，使用关键词回退匹配');

    const text = `${structure.project.name} ${structure.project.description} ${intent.mainGoal} ${intent.keyAspects.join(' ')}`.toLowerCase();

    for (const group of FIXED_PROJECT_GROUPS) {
      const matchedKeywords = group.keywords.filter((keyword: any) =>
        text.includes(keyword.toLowerCase())
      );

      if (matchedKeywords.length >= 2) {
        return {
          projectGroupId: group.id,
          projectGroupName: group.name,
          confidence: Math.min(40 + matchedKeywords.length * 10, 70),
          reasoning: `关键词匹配: ${matchedKeywords.join('、')}（回退策略）`,
        };
      }
    }

    const dailyGroup = FIXED_PROJECT_GROUPS[4];
    return {
      projectGroupId: dailyGroup.id,
      projectGroupName: dailyGroup.name,
      confidence: 30,
      reasoning: '无法明确分类，默认归入日常项目（回退策略）',
    };
  }

  getProjectGroups() {
    return FIXED_PROJECT_GROUPS;
  }

  getProjectGroupById(id: string) {
    return FIXED_PROJECT_GROUPS.find((g) => g.id === id);
  }
}

export const projectGroupMatcher = new ProjectGroupMatcher();