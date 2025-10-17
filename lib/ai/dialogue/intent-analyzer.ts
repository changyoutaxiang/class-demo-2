import { OpenRouterClient } from '../openrouter-client';
import { ConversationMessage, ProjectIntent } from '@/types/ai-dialogue';

const INTENT_ANALYSIS_PROMPT = `你是专业的项目意图分析专家，精准提取用户的项目需求。

## 分析维度
1. **项目类型**: 技术开发/产品设计/活动策划/学习研究/其他
2. **主要目标**: 用户想达成什么（核心价值）
3. **关键方面**: 用户已明确的信息（范围、时间、资源等）
4. **不确定性**: 用户未提及但项目必需的信息

## Confidence评分标准
- 90-100: 项目目标、类型、范围、时间都明确
- 70-90: 目标和类型明确，其他部分明确
- 50-70: 目标较清晰，其他模糊
- 30-50: 只有初步想法
- 0-30: 意图不清晰

## JSON格式
\`\`\`json
{
  "understood": true/false,
  "projectType": "具体类型",
  "mainGoal": "核心目标（1句话）",
  "keyAspects": ["已明确的信息1", "已明确的信息2"],
  "uncertainties": ["需要澄清的问题1", "需要澄清的问题2"],
  "confidence": 0-100
}
\`\`\`

## 原则
- ✅ 只提取明确信息，不臆测
- ✅ uncertainties列出必需但缺失的信息
- ✅ confidence基于信息完整度`;

export class IntentAnalyzer {
  async analyzeIntent(messages: ConversationMessage[]): Promise<{ intent: ProjectIntent; usage: any; modelUsed: string }> {
    if (messages.length === 0) {
      return {
        intent: {
          understood: false,
          projectType: 'unknown',
          mainGoal: '',
          keyAspects: [],
          uncertainties: ['项目的基本描述', '项目的主要目标', '预期成果'],
          confidence: 0,
        },
        usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCost: 0 },
        modelUsed: 'none',
      };
    }

    const conversationText = this.formatConversation(messages);
    const userPrompt = `对话历史：\n${conversationText}\n\n请分析用户的项目意图。`;

    try {
      const client = new OpenRouterClient();
      const { result, usage, modelUsed } = await client.analyzeWithRetry<ProjectIntent>(
        INTENT_ANALYSIS_PROMPT,
        userPrompt,
        {
          temperature: 'understanding',
          parseJson: true,
          maxRetries: 2,
        }
      );

      return { intent: this.validateIntent(result), usage, modelUsed };
    } catch (error) {
      console.error('Intent analysis failed:', error);
      return {
        intent: {
          understood: false,
          projectType: 'unknown',
          mainGoal: '分析失败',
          keyAspects: [],
          uncertainties: ['需要重新描述项目'],
          confidence: 0,
        },
        usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCost: 0 },
        modelUsed: 'error',
      };
    }
  }

  private formatConversation(messages: ConversationMessage[]): string {
    return messages
      .map((msg: any) => {
        const role = msg.role === 'user' ? '用户' : 'AI';
        return `${role}: ${msg.content}`;
      })
      .join('\n\n');
  }

  private validateIntent(intent: ProjectIntent): ProjectIntent {
    if (!intent.understood) {
      intent.confidence = Math.min(intent.confidence || 0, 30);
    }

    if (intent.confidence > 80 && intent.uncertainties.length > 3) {
      intent.confidence = 70;
    }

    intent.keyAspects = intent.keyAspects?.filter((aspect: any) => aspect.trim().length > 0) || [];
    intent.uncertainties = intent.uncertainties?.filter((u: any) => u.trim().length > 0) || [];

    return intent;
  }

  shouldAskMoreQuestions(intent: ProjectIntent): boolean {
    if (intent.confidence < 60) return true;

    if (intent.uncertainties.length > 5) return true;

    if (intent.keyAspects.length < 3) return true;

    if (!intent.mainGoal || intent.mainGoal.length < 10) return true;

    return false;
  }
}

export const intentAnalyzer = new IntentAnalyzer();