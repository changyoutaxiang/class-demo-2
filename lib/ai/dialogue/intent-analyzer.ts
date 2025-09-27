import { OpenRouterClient } from '../openrouter-client';
import { ConversationMessage, ProjectIntent } from '@/types/ai-dialogue';

const INTENT_ANALYSIS_PROMPT = `你是一个专业的项目管理AI助手，负责理解用户想要创建的项目意图。

分析用户的对话历史，提取以下信息：
1. 项目类型 - 这是什么类型的项目？（如：产品开发、团队活动、学习项目等）
2. 主要目标 - 用户想通过这个项目达成什么？
3. 关键方面 - 用户已经明确提到的重要细节
4. 不确定性 - 用户还没有明确或者模糊的地方

返回JSON格式：
{
  "understood": boolean,  // 是否理解了基本意图
  "projectType": string,  // 项目类型
  "mainGoal": string,     // 主要目标
  "keyAspects": string[], // 已明确的关键方面
  "uncertainties": string[], // 不确定的地方
  "confidence": number    // 理解置信度 (0-100)
}

重要原则：
- 只提取用户明确提到的信息，不要臆测
- uncertainties应该列出用户还没有回答的重要问题
- confidence反映对用户真实意图的把握程度`;

export class IntentAnalyzer {
  async analyzeIntent(messages: ConversationMessage[]): Promise<ProjectIntent> {
    if (messages.length === 0) {
      return {
        understood: false,
        projectType: 'unknown',
        mainGoal: '',
        keyAspects: [],
        uncertainties: ['项目的基本描述', '项目的主要目标', '预期成果'],
        confidence: 0,
      };
    }

    const conversationText = this.formatConversation(messages);
    const userPrompt = `对话历史：\n${conversationText}\n\n请分析用户的项目意图。`;

    try {
      const client = new OpenRouterClient();
      const { result } = await client.analyzeWithRetry<ProjectIntent>(
        INTENT_ANALYSIS_PROMPT,
        userPrompt,
        {
          temperature: 'understanding',
          parseJson: true,
          maxRetries: 2,
        }
      );

      return this.validateIntent(result);
    } catch (error) {
      console.error('Intent analysis failed:', error);
      return {
        understood: false,
        projectType: 'unknown',
        mainGoal: '分析失败',
        keyAspects: [],
        uncertainties: ['需要重新描述项目'],
        confidence: 0,
      };
    }
  }

  private formatConversation(messages: ConversationMessage[]): string {
    return messages
      .map((msg) => {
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

    intent.keyAspects = intent.keyAspects?.filter((aspect) => aspect.trim().length > 0) || [];
    intent.uncertainties = intent.uncertainties?.filter((u) => u.trim().length > 0) || [];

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