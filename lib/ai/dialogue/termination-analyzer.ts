import {
  ConversationQuality,
  ProjectIntent,
  TerminationAnalysis,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  TerminationDecision,
  QualityDimension,
} from '@/types/ai-dialogue';

export class TerminationAnalyzer {
  analyzeTermination(
    quality: ConversationQuality,
    intent: ProjectIntent,
    roundCount: number
  ): TerminationAnalysis {
    if (this.shouldGenerateProject(quality, intent)) {
      return this.createReadyDecision(quality, intent);
    }

    if (this.shouldPauseConversation(quality, intent, roundCount)) {
      return this.createPauseDecision(quality, intent, roundCount);
    }

    return this.createContinueDecision(quality, intent);
  }

  private shouldGenerateProject(quality: ConversationQuality, intent: ProjectIntent): boolean {
    const meetsQualityThreshold =
      quality.clarity >= 75 &&
      quality.depth >= 70 &&
      quality.readiness >= 75 &&
      quality.health >= 50;

    const meetsConfidenceThreshold = quality.confidence >= 75;

    const hasBasicInfo =
      intent.understood && intent.mainGoal.length > 10 && intent.keyAspects.length >= 3;

    return meetsQualityThreshold && meetsConfidenceThreshold && hasBasicInfo;
  }

  private shouldPauseConversation(
    quality: ConversationQuality,
    intent: ProjectIntent,
    roundCount: number
  ): boolean {
    if (quality.health < 40) {
      return true;
    }

    if (roundCount >= 20) {
      return true;
    }

    if (roundCount >= 10 && quality.confidence < 40) {
      return true;
    }

    if (quality.clarity < 30 && quality.depth < 30 && roundCount >= 5) {
      return true;
    }

    return false;
  }

  private createReadyDecision(
    quality: ConversationQuality,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    intent: ProjectIntent
  ): TerminationAnalysis {
    return {
      decision: 'ready',
      confidence: quality.confidence,
      reasoning: `对话质量达到生成标准：
- 清晰度：${quality.clarity}分 ✓
- 深度：${quality.depth}分 ✓
- 准备度：${quality.readiness}分 ✓
- 整体置信度：${quality.confidence}%

你已经提供了足够的信息来创建项目结构。`,
      nextSteps: [
        '生成包含任务和子任务的完整项目结构',
        '匹配到最合适的项目组',
        '你可以在生成后进一步调整细节',
      ],
    };
  }

  private createPauseDecision(
    quality: ConversationQuality,
    intent: ProjectIntent,
    roundCount: number
  ): TerminationAnalysis {
    const reasons: string[] = [];
    const recommendations: string[] = [];

    if (quality.health < 40) {
      reasons.push('对话健康度较低，可能需要休息');
      recommendations.push('休息一下，稍后再继续');
      recommendations.push('或者直接告诉我"生成项目"，我会基于现有信息创建');
    }

    if (roundCount >= 20) {
      reasons.push('对话已经进行了很多轮，可能过于复杂');
      recommendations.push('考虑将项目拆分成多个小项目');
      recommendations.push('或者先创建一个初步版本，后续再细化');
    }

    if (roundCount >= 10 && quality.confidence < 40) {
      reasons.push('讨论了较长时间但仍有很多不确定性');
      recommendations.push('可能需要先去做一些调研或准备');
      recommendations.push('也可以先创建一个大致框架，后续补充');
    }

    if (quality.clarity < 30 && quality.depth < 30) {
      reasons.push('项目描述还比较模糊和浅层');
      recommendations.push('尝试更具体地描述项目目标');
      recommendations.push('或者从一个更小的切入点开始');
    }

    return {
      decision: 'pause',
      confidence: 80,
      reasoning: `建议暂停对话：\n${reasons.join('\n')}`,
      nextSteps: recommendations,
    };
  }

  private createContinueDecision(
    quality: ConversationQuality,
    intent: ProjectIntent
  ): TerminationAnalysis {
    const qualityGaps = this.identifyQualityGaps(quality);

    const reasoning = this.generateContinueReasoning(quality, intent);

    return {
      decision: 'continue',
      confidence: quality.confidence,
      reasoning,
      nextSteps: [
        '回答几个关键问题来完善项目细节',
        '我会根据你的回答动态调整问题',
        '随时可以说"生成项目"来结束对话',
      ],
      qualityGaps,
    };
  }

  private identifyQualityGaps(quality: ConversationQuality): TerminationAnalysis['qualityGaps'] {
    const gaps: TerminationAnalysis['qualityGaps'] = [];

    const dimensions: Array<{
      name: QualityDimension;
      score: number;
      target: number;
      detail: any;
    }> = [
      {
        name: 'clarity',
        score: quality.clarity,
        target: 75,
        detail: quality.detailedScores.clarity,
      },
      { name: 'depth', score: quality.depth, target: 70, detail: quality.detailedScores.depth },
      {
        name: 'readiness',
        score: quality.readiness,
        target: 75,
        detail: quality.detailedScores.readiness,
      },
    ];

    for (const dim of dimensions) {
      if (dim.score < dim.target) {
        gaps.push({
          dimension: dim.name,
          currentScore: dim.score,
          targetScore: dim.target,
          recommendations: dim.detail.improvements || [],
        });
      }
    }

    gaps.sort((a, b) => a.currentScore - b.currentScore);

    return gaps;
  }

  private generateContinueReasoning(
    quality: ConversationQuality,
    intent: ProjectIntent
  ): string {
    const parts: string[] = ['还需要更多信息才能生成高质量的项目：'];

    if (quality.clarity < 75) {
      parts.push(`- 清晰度：${quality.clarity}分（目标75分）- ${quality.detailedScores.clarity.reasoning}`);
    }

    if (quality.depth < 70) {
      parts.push(`- 深度：${quality.depth}分（目标70分）- ${quality.detailedScores.depth.reasoning}`);
    }

    if (quality.readiness < 75) {
      parts.push(`- 准备度：${quality.readiness}分（目标75分）- ${quality.detailedScores.readiness.reasoning}`);
    }

    if (intent.uncertainties.length > 0) {
      parts.push(`\n待澄清的方面：${intent.uncertainties.slice(0, 3).join('、')}`);
    }

    return parts.join('\n');
  }

  canForceGenerate(quality: ConversationQuality, intent: ProjectIntent): boolean {
    if (quality.health < 20) return false;

    if (quality.clarity < 20 && quality.depth < 20) return false;

    if (!intent.understood || !intent.mainGoal) return false;

    return true;
  }

  getProgressPercentage(quality: ConversationQuality): number {
    const weights = {
      clarity: 0.3,
      depth: 0.25,
      readiness: 0.35,
      health: 0.1,
    };

    const thresholds = {
      clarity: 75,
      depth: 70,
      readiness: 75,
      health: 50,
    };

    const progress =
      (Math.min(quality.clarity / thresholds.clarity, 1) * weights.clarity +
        Math.min(quality.depth / thresholds.depth, 1) * weights.depth +
        Math.min(quality.readiness / thresholds.readiness, 1) * weights.readiness +
        Math.min(quality.health / thresholds.health, 1) * weights.health) *
      100;

    return Math.round(progress);
  }
}

export const terminationAnalyzer = new TerminationAnalyzer();