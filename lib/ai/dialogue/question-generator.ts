import { OpenRouterClient } from '../openrouter-client';
import {
  ConversationMessage,
  ConversationQuality,
  ProjectIntent,
  GeneratedQuestion,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  QuestionType,
  QualityDimension,
} from '@/types/ai-dialogue';

const QUESTION_GENERATION_PROMPT = `你是一个苏格拉底式对话大师，擅长通过问题引导用户深入思考。

根据当前对话状态和质量评估，生成1-2个高质量的引导问题。

问题类型：
1. **Clarification（澄清）**：澄清模糊或矛盾的地方
   - 例："你提到'尽快完成'，具体是指多长时间？"

2. **Exploration（探索）**：引导用户扩展思考
   - 例："这个项目成功后，你期望看到什么样的结果？"

3. **Challenge（挑战）**：指出潜在矛盾或问题
   - 例："你希望一个月完成，但团队只有2人，这是否现实？"

4. **Synthesis（综合）**：帮助用户整合信息
   - 例："所以你的核心目标是X，为了达成这个目标，关键步骤是Y和Z，对吗？"

返回JSON格式：
{
  "questions": [
    {
      "question": string,
      "type": "clarification" | "exploration" | "challenge" | "synthesis",
      "targetDimension": "clarity" | "depth" | "readiness" | "health",
      "reasoning": string,
      "priority": number  // 1-10，10最高
    }
  ]
}

重要原则：
- 每次最多2个问题，宁缺毋滥
- 问题要具体，避免宽泛
- 优先针对评分最低的维度
- 使用开放式问题，而非封闭式
- 保持友好和鼓励的语气`;

export class QuestionGenerator {
  async generateQuestions(
    messages: ConversationMessage[],
    quality: ConversationQuality,
    intent: ProjectIntent
  ): Promise<GeneratedQuestion[]> {
    const conversationText = this.formatConversation(messages);
    const qualitySummary = this.formatQualitySummary(quality);
    const intentSummary = this.formatIntentSummary(intent);

    const userPrompt = `对话历史：
${conversationText}

质量评估：
${qualitySummary}

意图理解：
${intentSummary}

请生成1-2个引导问题，帮助用户进一步明确项目需求。`;

    try {
      const client = new OpenRouterClient();
      const { result } = await client.analyzeWithRetry<{
        questions: GeneratedQuestion[];
      }>(QUESTION_GENERATION_PROMPT, userPrompt, {
        temperature: 'question_generation',
        parseJson: true,
        maxRetries: 2,
      });

      const questions = (result.questions || []).slice(0, 2);
      return questions.sort((a, b) => (b.priority || 0) - (a.priority || 0));
    } catch (error) {
      console.error('Question generation failed:', error);
      return this.generateFallbackQuestions(quality, intent);
    }
  }

  private formatConversation(messages: ConversationMessage[]): string {
    return messages
      .slice(-6)
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      .map((msg, index) => {
        const role = msg.role === 'user' ? '用户' : 'AI';
        return `${role}: ${msg.content}`;
      })
      .join('\n\n');
  }

  private formatQualitySummary(quality: ConversationQuality): string {
    const dimensions = [
      { name: '清晰度', score: quality.clarity, detail: quality.detailedScores.clarity },
      { name: '深度', score: quality.depth, detail: quality.detailedScores.depth },
      { name: '准备度', score: quality.readiness, detail: quality.detailedScores.readiness },
      { name: '健康度', score: quality.health, detail: quality.detailedScores.health },
    ];

    return dimensions
      .map((dim: any) => {
        const improvementsText =
          dim.detail.improvements.length > 0
            ? `\n  改进建议: ${dim.detail.improvements.join('; ')}`
            : '';
        return `- ${dim.name}: ${dim.score}分 - ${dim.detail.reasoning}${improvementsText}`;
      })
      .join('\n');
  }

  private formatIntentSummary(intent: ProjectIntent): string {
    return `- 理解程度: ${intent.understood ? '已理解' : '未理解'} (置信度: ${intent.confidence}%)
- 项目类型: ${intent.projectType}
- 主要目标: ${intent.mainGoal || '未明确'}
- 已明确方面: ${intent.keyAspects.join(', ') || '无'}
- 不确定性: ${intent.uncertainties.join(', ') || '无'}`;
  }

  private generateFallbackQuestions(
    quality: ConversationQuality,
    intent: ProjectIntent
  ): GeneratedQuestion[] {
    const questions: GeneratedQuestion[] = [];

    const lowestDimension = this.findLowestDimension(quality);

    if (lowestDimension === 'clarity' || lowestDimension === 'depth') {
      questions.push({
        question: '能否更详细地描述一下这个项目的核心目标和预期成果？',
        type: 'exploration',
        targetDimension: lowestDimension,
        reasoning: `${lowestDimension}维度评分较低，需要更多细节`,
        priority: 8,
      });
    }

    if (lowestDimension === 'readiness' && intent.uncertainties.length > 0) {
      const firstUncertainty = intent.uncertainties[0];
      questions.push({
        question: `关于${firstUncertainty}，你目前有什么想法或计划吗？`,
        type: 'clarification',
        targetDimension: 'readiness',
        reasoning: '需要澄清重要的不确定性',
        priority: 9,
      });
    }

    if (questions.length === 0) {
      questions.push({
        question: '你认为这个项目最关键的成功因素是什么？',
        type: 'exploration',
        targetDimension: 'depth',
        reasoning: '通用深度探索问题',
        priority: 5,
      });
    }

    return questions.slice(0, 2);
  }

  private findLowestDimension(quality: ConversationQuality): QualityDimension {
    const dimensions: Array<{ name: QualityDimension; score: number }> = [
      { name: 'clarity', score: quality.clarity },
      { name: 'depth', score: quality.depth },
      { name: 'readiness', score: quality.readiness },
      { name: 'health', score: quality.health },
    ];

    dimensions.sort((a, b) => a.score - b.score);
    return dimensions[0].name;
  }

  shouldGenerateQuestions(quality: ConversationQuality): boolean {
    if (quality.clarity < 75 || quality.depth < 70 || quality.readiness < 75) {
      return true;
    }

    if (quality.health < 60) {
      return false;
    }

    return quality.confidence < 75;
  }
}

export const questionGenerator = new QuestionGenerator();