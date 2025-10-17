import { OpenRouterClient } from '../openrouter-client';
import { ConversationMessage, ConversationQuality, QualityDetail } from '@/types/ai-dialogue';

const QUALITY_ANALYSIS_PROMPT = `你是一个专业的对话质量评估专家。你需要评估整个对话历史中累积的项目信息质量。

**重要评估原则：**
- 这是一个累积评估：随着对话深入，用户提供更多信息，分数应该逐步提高
- 评估整个对话历史中积累的所有信息，而不只是最后一轮
- 即使最后一轮回答简短，但如果之前已经提供了详细信息，分数也应该保持或提高
- 只有当用户明确撤回信息或提供矛盾信息时，分数才应该下降

评估以下4个维度（每个维度0-100分）：

1. **Clarity（清晰度）**：从整个对话看，项目描述是否清晰明确？
   - 综合所有轮次，项目的描述是否具体？
   - 是否使用了明确的术语？
   - 是否存在未解决的歧义和矛盾？
   - 随着对话推进，清晰度应该逐步提升

2. **Depth（深度）**：从整个对话看，用户对项目的思考深度如何？
   - 综合所有轮次，是否覆盖了项目的多个方面？
   - 是否积累了足够的背景信息？
   - 是否说明了"为什么"而非仅仅"是什么"？
   - 每轮对话增加的新信息应该提升深度分数

3. **Readiness（准备度）**：综合整个对话，是否有足够信息创建项目？
   - 基于所有对话内容，项目目标是否明确？
   - 是否有时间线或里程碑的概念？
   - 是否考虑了资源和约束？
   - 准备度应该随着信息增加而提升

4. **Health（健康度）**：对话是否健康地朝着建设性方向发展？
   - 用户是否持续积极回应？
   - 对话是否保持聚焦？
   - 用户是否展现出疲劳或烦躁的迹象？
   - 注意：这个维度关注对话状态，可能会波动

返回JSON格式：
{
  "clarity": {
    "score": number,
    "reasoning": string,
    "improvements": string[]
  },
  "depth": {
    "score": number,
    "reasoning": string,
    "improvements": string[]
  },
  "readiness": {
    "score": number,
    "reasoning": string,
    "improvements": string[]
  },
  "health": {
    "score": number,
    "reasoning": string,
    "improvements": string[]
  }
}

**评分准则：**
- 第1轮对话后：clarity/depth/readiness通常在20-40分
- 第2-3轮对话后：应该提升到40-60分
- 第4-5轮对话后：应该达到60-80分
- 分数应该单调递增，除非出现信息冲突或用户撤回
- reasoning要说明"相比之前增加了什么信息"
- improvements要给出当前还缺少的信息（最多3条）`;

export class QualityAnalyzer {
  async analyzeQuality(messages: ConversationMessage[]): Promise<{ quality: ConversationQuality; usage: any; modelUsed: string }> {
    if (messages.length === 0) {
      return {
        quality: this.getInitialQuality(),
        usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCost: 0 },
        modelUsed: 'none',
      };
    }

    const conversationText = this.formatConversation(messages);
    const roundCount = Math.ceil(messages.length / 2);
    const userPrompt = `这是第${roundCount}轮对话评估。

对话历史（完整）：
${conversationText}

请基于整个对话历史的累积信息进行评估。记住：
- 这是第${roundCount}轮，信息应该比第${roundCount - 1}轮更完整
- 评估所有${messages.length}条消息中累积的信息，不要只看最后一条
- 分数应该反映累积的信息量，通常应该逐步提升`;

    try {
      const client = new OpenRouterClient();
      const { result, usage, modelUsed } = await client.analyzeWithRetry<{
        clarity: QualityDetail;
        depth: QualityDetail;
        readiness: QualityDetail;
        health: QualityDetail;
      }>(QUALITY_ANALYSIS_PROMPT, userPrompt, {
        temperature: 'quality_analysis',
        parseJson: true,
        maxRetries: 2,
      });

      return { quality: this.calculateOverallQuality(result), usage, modelUsed };
    } catch (error) {
      console.error('Quality analysis failed:', error);
      return {
        quality: this.getInitialQuality(),
        usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCost: 0 },
        modelUsed: 'error',
      };
    }
  }

  private formatConversation(messages: ConversationMessage[]): string {
    return messages
      .map((msg, index) => {
        const role = msg.role === 'user' ? '用户' : 'AI';
        return `[第${index + 1}轮] ${role}: ${msg.content}`;
      })
      .join('\n\n');
  }

  private calculateOverallQuality(details: {
    clarity: QualityDetail;
    depth: QualityDetail;
    readiness: QualityDetail;
    health: QualityDetail;
  }): ConversationQuality {
    const { clarity, depth, readiness, health } = details;

    const clarityScore = this.normalizeScore(clarity.score);
    const depthScore = this.normalizeScore(depth.score);
    const readinessScore = this.normalizeScore(readiness.score);
    const healthScore = this.normalizeScore(health.score);

    const confidence = this.calculateConfidence(
      clarityScore,
      depthScore,
      readinessScore,
      healthScore
    );

    return {
      clarity: clarityScore,
      depth: depthScore,
      readiness: readinessScore,
      health: healthScore,
      confidence,
      detailedScores: {
        clarity: this.normalizeDetail(clarity),
        depth: this.normalizeDetail(depth),
        readiness: this.normalizeDetail(readiness),
        health: this.normalizeDetail(health),
      },
    };
  }

  private normalizeScore(score: number): number {
    return Math.max(0, Math.min(100, score));
  }

  private normalizeDetail(detail: QualityDetail): QualityDetail {
    return {
      score: this.normalizeScore(detail.score),
      reasoning: detail.reasoning || '无评估',
      improvements: (detail.improvements || []).slice(0, 3),
    };
  }

  private calculateConfidence(
    clarity: number,
    depth: number,
    readiness: number,
    health: number
  ): number {
    const weights = {
      clarity: 0.3,
      depth: 0.25,
      readiness: 0.35,
      health: 0.1,
    };

    const weightedScore =
      clarity * weights.clarity +
      depth * weights.depth +
      readiness * weights.readiness +
      health * weights.health;

    if (health < 50) {
      return Math.min(weightedScore, 60);
    }

    return weightedScore;
  }

  private getInitialQuality(): ConversationQuality {
    const initialDetail: QualityDetail = {
      score: 0,
      reasoning: '对话刚开始，无法评估',
      improvements: ['提供项目的基本描述'],
    };

    return {
      clarity: 0,
      depth: 0,
      readiness: 0,
      health: 100,
      confidence: 0,
      detailedScores: {
        clarity: initialDetail,
        depth: initialDetail,
        readiness: initialDetail,
        health: {
          score: 100,
          reasoning: '对话刚开始，健康状态良好',
          improvements: [],
        },
      },
    };
  }

  isReadyForGeneration(quality: ConversationQuality): boolean {
    return (
      quality.clarity >= 75 &&
      quality.depth >= 70 &&
      quality.readiness >= 75 &&
      quality.health >= 50 &&
      quality.confidence >= 70
    );
  }

  shouldPauseConversation(quality: ConversationQuality): boolean {
    if (quality.health < 40) return true;

    if (quality.clarity < 30 && quality.depth < 30) return true;

    return false;
  }
}

export const qualityAnalyzer = new QualityAnalyzer();