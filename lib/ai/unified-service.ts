import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/utils/logger';
import type {
  AIModel,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  AIFeatureConfig,
  AIFeatureConfigWithModels,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  TestConfigResponse,
} from '@/types/ai-config';

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

const configCache = new Map<string, { config: AIFeatureConfigWithModels; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000;

export class UnifiedAIService {
  async getFeatureConfig(featureKey: string): Promise<AIFeatureConfigWithModels | null> {
    const cached = configCache.get(featureKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return cached.config;
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('ai_feature_configs')
      .select(`
        *,
        selected_model:ai_available_models!selected_model_id(*),
        fallback_model:ai_available_models!fallback_model_id(*)
      `)
      .eq('feature_key', featureKey)
      .eq('is_enabled', true)
      .single();

    if (error || !data) {
      logger.error('UnifiedAIService功能配置未找到', { featureKey, error });
      return null;
    }

    const config = {
      ...data,
      selected_model: Array.isArray(data.selected_model) ? data.selected_model[0] : data.selected_model,
      fallback_model: Array.isArray(data.fallback_model) ? data.fallback_model[0] : data.fallback_model,
    } as AIFeatureConfigWithModels;

    configCache.set(featureKey, {
      config,
      timestamp: Date.now(),
    });

    return config;
  }

  async callAI(
    featureKey: string,
    variables: Record<string, any>,
    options: {
      useFallback?: boolean;
      overrideTemperature?: number;
      overrideMaxTokens?: number;
    } = {}
  ): Promise<{
    result: string;
    usage: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      estimatedCost: number;
    };
    modelUsed: string;
    executionTimeMs: number;
  }> {
    const startTime = Date.now();

    const config = await this.getFeatureConfig(featureKey);
    if (!config) {
      throw new Error(`Feature config not found: ${featureKey}`);
    }

    const model = options.useFallback && config.fallback_model
      ? config.fallback_model
      : config.selected_model;

    if (!model) {
      throw new Error(`No model configured for feature: ${featureKey}`);
    }

    const systemPrompt = this.interpolateTemplate(config.system_prompt, variables);
    const userPrompt = this.interpolateTemplate(config.user_prompt_template, variables);

    const temperature = options.overrideTemperature ?? config.temperature;
    const maxTokens = options.overrideMaxTokens ?? config.max_tokens;

    try {
      const response = await fetch(OPENROUTER_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
          'X-Title': 'Project Manager - AI Config System',
        },
        body: JSON.stringify({
          model: model.model_id,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature,
          max_tokens: maxTokens,
        }),
        signal: AbortSignal.timeout(config.timeout_ms),
      });

      if (!response.ok) {
        const errorText = await response.text();

        // 安全日志：只记录元数据，不记录完整prompt内容
        logger.error('UnifiedAIService API调用失败', {
          featureKey,
          modelId: model.model_id,
          status: response.status,
          error: errorText,
          requestMeta: {
            temperature,
            maxTokens,
            timeoutMs: config.timeout_ms,
          },
        });

        throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;

      if (!content) {
        throw new Error('No content received from AI');
      }

      const usage = {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0,
        estimatedCost: this.calculateCost(
          data.usage?.prompt_tokens || 0,
          data.usage?.completion_tokens || 0,
          model
        ),
      };

      const executionTimeMs = Date.now() - startTime;

      await this.logUsage(featureKey, model.model_id, usage, executionTimeMs, true);

      return {
        result: content,
        usage,
        modelUsed: model.model_name,
        executionTimeMs,
      };
    } catch (error: unknown) {
      const executionTimeMs = Date.now() - startTime;

      if (error && typeof error === 'object' && 'name' in error && error.name === 'TimeoutError') {
        await this.logUsage(featureKey, model.model_id, null, executionTimeMs, false, 'Request timeout');
        throw new Error(`AI request timeout after ${config.timeout_ms}ms`);
      }

      const errorMessage = error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : 'Unknown error';

      await this.logUsage(featureKey, model.model_id, null, executionTimeMs, false, errorMessage);

      if (!options.useFallback && config.fallback_model) {
        logger.info('UnifiedAIService使用备用模型重试', { featureKey });
        return this.callAI(featureKey, variables, { ...options, useFallback: true });
      }

      throw error;
    }
  }

  private interpolateTemplate(template: string, variables: Record<string, any>): string {
    let result = template;

    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
      result = result.replace(regex, String(value ?? ''));
    }

    const ifRegex = /{{#if\s+(\w+)}}([\s\S]*?){{\/if}}/g;
    result = result.replace(ifRegex, (match, condition, content) => {
      return variables[condition] ? content : '';
    });

    return result.trim();
  }

  private calculateCost(promptTokens: number, completionTokens: number, model: AIModel): number {
    const inputCost = (promptTokens / 1_000_000) * (model.input_cost_per_1m || 0);
    const outputCost = (completionTokens / 1_000_000) * (model.output_cost_per_1m || 0);
    return inputCost + outputCost;
  }

  private async logUsage(
    featureKey: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    modelUsed: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    usage: unknown,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    executionTimeMs: number,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    success: boolean,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    errorMessage?: string
  ): Promise<void> {
    try {
      const supabase = await createClient();
      await supabase.from('ai_feature_configs')
        .update({
          usage_count: supabase.rpc('increment', { row_id: featureKey }),
          last_used_at: new Date().toISOString(),
        })
        .eq('feature_key', featureKey);
    } catch (error) {
      logger.error('UnifiedAIService记录使用情况失败', { error });
    }
  }

  clearCache(featureKey?: string): void {
    if (featureKey) {
      configCache.delete(featureKey);
    } else {
      configCache.clear();
    }
  }
}

export const unifiedAIService = new UnifiedAIService();