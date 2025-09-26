import { openRouterClient } from '../openrouter-client';
import { ConversationMessage, ConversationQuality, QualityDetail } from '@/types/ai-dialogue';

const QUALITY_ANALYSIS_PROMPT = `你是一个专业的对话质量评估专家。评估用户对项目描述的清晰度和完整度。

评估以下4个维度（每个维度0-100分）：

1. **Clarity（清晰度）**：用户的表达是否清晰明确？
   - 描述是否具体而非模糊？
   - 是否使用了明确的术语而非笼统概念？
   - 是否避免了歧义和矛盾？

2. **Depth（深度）**：用户是否深入思考了项目细节？
   - 是否考虑了项目的多个方面？
   - 是否提供了足够的背景信息？
   - 是否说明了"为什么"而非仅仅"是什么"？

3. **Readiness（准备度）**：是否有足够信息来创建项目？
   - 是否明确了项目目标和成果？
   - 是否有时间线或里程碑概念？
   - 是否考虑了资源和约束？

4. **Health（健康度）**：对话是否朝着建设性方向发展？
   - 用户是否积极回应问题？
   - 对话是否聚焦而非发散？
   - 用户是否展现出疲劳或烦躁？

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

重要原则：
- 分数要诚实，不要过高或过低
- reasoning要具体说明评分依据
- improvements要给出可操作的建议（最多3条）`;

export class QualityAnalyzer {
  async analyzeQuality(messages: ConversationMessage[]): Promise<ConversationQuality> {
    if (messages.length === 0) {
      return this.getInitialQuality();
    }

    const conversationText = this.formatConversation(messages);
    const userPrompt = `对话历史：\n${conversationText}\n\n请评估这段对话的质量。`;

    try {
      const { result } = await openRouterClient.analyzeWithRetry<{
        clarity: QualityDetail;
        depth: QualityDetail;
        readiness: QualityDetail;
        health: QualityDetail;
      }>(QUALITY_ANALYSIS_PROMPT, userPrompt, {
        temperature: 'quality_analysis',
        parseJson: true,
        maxRetries: 2,
      });

      return this.calculateOverallQuality(result);
    } catch (error) {
      console.error('Quality analysis failed:', error);
      return this.getInitialQuality();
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