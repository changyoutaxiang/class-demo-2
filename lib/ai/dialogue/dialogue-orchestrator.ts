import { intentAnalyzer } from './intent-analyzer';
import { qualityAnalyzer } from './quality-analyzer';
import { questionGenerator } from './question-generator';
import { terminationAnalyzer } from './termination-analyzer';
import {
  ConversationMessage,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ConversationState,
  AIDialogueRequest,
  AIDialogueResponse,
} from '@/types/ai-dialogue';
import { OpenRouterClient } from '../openrouter-client';

export class DialogueOrchestrator {
  async processMessage(request: AIDialogueRequest): Promise<AIDialogueResponse> {
    const conversationId = request.conversationId || this.generateConversationId();

    const messages = this.buildMessageHistory(request);

    // 并行执行 intent 和 quality 分析,并获取 usage 数据
    const [
      { intent, usage: intentUsage, modelUsed: intentModel },
      { quality, usage: qualityUsage, modelUsed: qualityModel },
    ] = await Promise.all([
      intentAnalyzer.analyzeIntent(messages),
      qualityAnalyzer.analyzeQuality(messages),
    ]);

    const roundCount = Math.ceil(messages.length / 2);

    const terminationAnalysis = terminationAnalyzer.analyzeTermination(
      quality,
      intent,
      roundCount
    );

    let assistantMessage: string;
    let suggestedQuestions: string[] = [];

    if (terminationAnalysis.decision === 'ready') {
      assistantMessage = this.formatReadyMessage(terminationAnalysis);
    } else if (terminationAnalysis.decision === 'pause') {
      assistantMessage = this.formatPauseMessage(terminationAnalysis);
    } else {
      const questions = await questionGenerator.generateQuestions(messages, quality, intent);
      suggestedQuestions = questions.map((q: any) => q.question);
      assistantMessage = this.formatContinueMessage(terminationAnalysis, questions);
    }

    const canGenerateProject = terminationAnalysis.decision === 'ready' ||
      terminationAnalyzer.canForceGenerate(quality, intent);

    // 合并所有 AI 调用的 usage 数据(使用 ?? 而非 ||,避免 0 值被误判)
    const totalUsage = {
      promptTokens: (intentUsage?.promptTokens ?? 0) + (qualityUsage?.promptTokens ?? 0),
      completionTokens: (intentUsage?.completionTokens ?? 0) + (qualityUsage?.completionTokens ?? 0),
      totalTokens: (intentUsage?.totalTokens ?? 0) + (qualityUsage?.totalTokens ?? 0),
      estimatedCost: (intentUsage?.estimatedCost ?? 0) + (qualityUsage?.estimatedCost ?? 0),
    };

    // 使用实际调用的模型(优先使用 intent 模型,因为它通常是第一个调用)
    const modelUsed = intentModel !== 'none' && intentModel !== 'error'
      ? intentModel
      : (qualityModel !== 'none' && qualityModel !== 'error' ? qualityModel : 'unknown');

    return {
      conversationId,
      assistantMessage,
      quality,
      intent,
      terminationAnalysis,
      suggestedQuestions,
      canGenerateProject,
      usage: totalUsage,
      modelUsed,
    };
  }

  private buildMessageHistory(request: AIDialogueRequest): ConversationMessage[] {
    const history = request.conversationHistory || [];
    const newMessage: ConversationMessage = {
      role: 'user',
      content: request.userMessage,
      timestamp: new Date(),
    };
    return [...history, newMessage];
  }

  private formatReadyMessage(terminationAnalysis: any): string {
    return `太好了！✅ ${terminationAnalysis.reasoning}

**下一步：**
${terminationAnalysis.nextSteps.map((step: string, i: number) => `${i + 1}. ${step}`).join('\n')}

你可以点击"生成项目"按钮，或者继续完善细节。`;
  }

  private formatPauseMessage(terminationAnalysis: any): string {
    return `💡 ${terminationAnalysis.reasoning}

**建议：**
${terminationAnalysis.nextSteps.map((step: string, i: number) => `${i + 1}. ${step}`).join('\n')}

如果你想继续，请告诉我更多信息。如果准备好了，也可以直接生成项目。`;
  }

  private formatContinueMessage(terminationAnalysis: any, questions: any[]): string {
    const parts = [`让我们继续完善项目细节。${terminationAnalysis.reasoning}`];

    if (terminationAnalysis.qualityGaps && terminationAnalysis.qualityGaps.length > 0) {
      const gaps = terminationAnalysis.qualityGaps.slice(0, 2);
      parts.push('\n**当前待改进：**');
      // ✅ 定义维度类型
      type DimensionKey = 'clarity' | 'depth' | 'readiness' | 'health';
      interface QualityGap {
        dimension: DimensionKey;
        currentScore: number;
        targetScore: number;
      }
      gaps.forEach((gap: QualityGap) => {
        const dimName: Record<DimensionKey, string> = {
          clarity: '清晰度',
          depth: '深度',
          readiness: '准备度',
          health: '健康度',
        };
        parts.push(
          `- ${dimName[gap.dimension]}: ${gap.currentScore}/${gap.targetScore}分`
        );
      });
    }

    if (questions.length > 0) {
      parts.push('\n**引导问题：**');
      questions.forEach((q, i) => {
        parts.push(`${i + 1}. ${q.question}`);
      });
    }

    return parts.join('\n');
  }

  private generateConversationId(): string {
    return crypto.randomUUID();
  }

  async getAIResponse(
    userMessage: string,
    conversationHistory: ConversationMessage[]
  ): Promise<string> {
    const messages = [
      {
        role: 'system' as const,
        content: `你是一个专业的项目管理助手，正在帮助用户创建项目。
你的任务是根据用户的输入，提供建设性的回应和引导。
保持友好、鼓励和专业的语气。`,
      },
      ...conversationHistory.slice(-6).map((msg: any) => ({
        role: msg.role,
        content: msg.content,
      })),
      {
        role: 'user' as const,
        content: userMessage,
      },
    ];

    const client = new OpenRouterClient();
    const { content } = await client.chat(messages, {
      temperature: 'question_generation',
      maxTokens: 500,
    });

    return content;
  }
}

export const dialogueOrchestrator = new DialogueOrchestrator();