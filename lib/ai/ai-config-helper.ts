/**
 * AI 配置系统辅助函数
 * 用于从数据库获取 AI 功能配置并调用 OpenRouter API
 */

import { createClient } from '@/lib/supabase/server';
import { OpenRouterClient, type OpenRouterMessage } from '@/lib/ai/openrouter-client';

/**
 * AI 功能配置类型
 */
export interface AIFeatureConfig {
  id: string;
  feature_key: string;
  feature_name: string;
  description: string;
  category: string;
  selected_model_id: string | null;
  fallback_model_id: string | null;
  system_prompt: string;
  user_prompt_template: string;
  temperature: number;
  max_tokens: number;
  timeout_ms: number;
  is_enabled: boolean;
  version: number;
}

/**
 * AI 模型信息类型
 */
export interface AIModelInfo {
  id: string;
  model_id: string;
  model_name: string;
  provider: string;
  category: string;
}

/**
 * 完整的 AI 功能配置（包含模型信息）
 */
export interface AIFeatureConfigWithModels extends AIFeatureConfig {
  selected_model?: AIModelInfo;
  fallback_model?: AIModelInfo;
}

/**
 * 获取 AI 功能配置
 */
export async function getAIFeatureConfig(
  featureKey: string
): Promise<AIFeatureConfigWithModels | null> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_feature_configs')
      .select(
        `
        *,
        selected_model:ai_available_models!selected_model_id(
          id,
          model_id,
          model_name,
          provider,
          category
        ),
        fallback_model:ai_available_models!fallback_model_id(
          id,
          model_id,
          model_name,
          provider,
          category
        )
      `
      )
      .eq('feature_key', featureKey)
      .eq('is_enabled', true)
      .single();

    if (error) {
      console.error(`获取 AI 配置失败 (${featureKey}):`, error);
      return null;
    }

    return data as AIFeatureConfigWithModels;
  } catch (error) {
    console.error(`获取 AI 配置异常 (${featureKey}):`, error);
    return null;
  }
}

/**
 * 渲染提示词模板（使用简单的变量替换）
 * 支持 {{variable}} 语法
 */
export function renderPromptTemplate(
  template: string,
  variables: Record<string, unknown>
): string {
  let rendered = template;

  // 替换简单变量: {{variable}}
  Object.entries(variables).forEach(([key, value]) => {
    const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
    rendered = rendered.replace(regex, String(value ?? ''));
  });

  // 处理条件块: {{#if variable}}...{{/if}}
  rendered = rendered.replace(
    /\{\{#if\s+(\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_, key, content) => {
      return variables[key] ? content : '';
    }
  );

  // 处理循环块: {{#each items}}...{{/each}}
  rendered = rendered.replace(
    /\{\{#each\s+(\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g,
    (_, key, content) => {
      const items = variables[key];
      if (Array.isArray(items)) {
        return items
          .map((item, index) => {
            let itemContent = content;
            // 支持 {{this}}
            itemContent = itemContent.replace(/\{\{this\}\}/g, String(item));
            // 支持 {{@index}}
            itemContent = itemContent.replace(/\{\{@index\}\}/g, String(index));
            return itemContent;
          })
          .join('\n');
      }
      return '';
    }
  );

  return rendered;
}

/**
 * 调用 AI 功能（使用配置系统）
 */
export async function callAIFeature<T = unknown>(params: {
  featureKey: string;
  variables: Record<string, unknown>;
  overrideConfig?: Partial<{
    temperature: number;
    maxTokens: number;
    model: string;
  }>;
}): Promise<
  | { success: true; data: T; metadata: { modelUsed: string; tokensUsed?: number } }
  | { success: false; error: string }
> {
  try {
    const { featureKey, variables, overrideConfig } = params;

    // 1. 获取功能配置
    const config = await getAIFeatureConfig(featureKey);
    if (!config) {
      return {
        success: false,
        error: `AI 功能配置未找到或已禁用: ${featureKey}`,
      };
    }

    // 2. 渲染提示词模板
    const systemPrompt = config.system_prompt;
    const userPrompt = renderPromptTemplate(config.user_prompt_template, variables);

    // 3. 创建 OpenRouter 客户端实例
    const client = new OpenRouterClient();

    // 4. 准备消息
    const messages: OpenRouterMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ];

    // 5. 确定使用的模型
    let modelToUse = overrideConfig?.model;
    if (!modelToUse) {
      modelToUse = config.selected_model?.model_id || 'deepseek/deepseek-chat-v3.1';
    }

    // 6. 调用 OpenRouter API (带自动重试)
    try {
      const response = await client.chat(messages, {
        temperature: 'default', // 使用配置中的默认温度
        maxTokens: overrideConfig?.maxTokens ?? config.max_tokens,
        responseFormat: 'text',
      });

      // 更新使用统计
      updateFeatureUsageStats(featureKey).catch((error) => {
        console.error(`更新使用统计失败 (${featureKey}):`, error);
      });

      return {
        success: true,
        data: response.content as T,
        metadata: {
          modelUsed: modelToUse,
          tokensUsed: response.usage.totalTokens,
        },
      };
    } catch (primaryError) {
      // 如果有备用模型，尝试使用备用模型
      if (config.fallback_model?.model_id && !overrideConfig?.model) {
        console.warn(
          `主模型 ${modelToUse} 失败，尝试使用备用模型 ${config.fallback_model.model_id}`,
          primaryError
        );

        try {
          const fallbackResponse = await client.chat(messages, {
            temperature: 'default',
            maxTokens: overrideConfig?.maxTokens ?? config.max_tokens,
            responseFormat: 'text',
          });

          // 更新使用统计
          updateFeatureUsageStats(featureKey).catch((error) => {
            console.error(`更新使用统计失败 (${featureKey}):`, error);
          });

          return {
            success: true,
            data: fallbackResponse.content as T,
            metadata: {
              modelUsed: config.fallback_model.model_id,
              tokensUsed: fallbackResponse.usage.totalTokens,
            },
          };
        } catch (fallbackError) {
          return {
            success: false,
            error: `主模型和备用模型均失败: ${fallbackError instanceof Error ? fallbackError.message : '未知错误'}`,
          };
        }
      }

      return {
        success: false,
        error: primaryError instanceof Error ? primaryError.message : '调用 AI 失败',
      };
    }
  } catch (error) {
    console.error('调用 AI 功能异常:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '未知错误',
    };
  }
}

/**
 * 更新功能使用统计
 */
async function updateFeatureUsageStats(featureKey: string): Promise<void> {
  try {
    const supabase = await createClient();

    await supabase.rpc('increment_ai_feature_usage', {
      p_feature_key: featureKey,
    });
  } catch (error) {
    // 不抛出错误，只记录日志
    console.error(`更新功能使用统计失败 (${featureKey}):`, error);
  }
}

/**
 * 批量获取 AI 功能配置
 */
export async function getMultipleAIFeatureConfigs(
  featureKeys: string[]
): Promise<Record<string, AIFeatureConfigWithModels>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_feature_configs')
      .select(
        `
        *,
        selected_model:ai_available_models!selected_model_id(
          id,
          model_id,
          model_name,
          provider,
          category
        ),
        fallback_model:ai_available_models!fallback_model_id(
          id,
          model_id,
          model_name,
          provider,
          category
        )
      `
      )
      .in('feature_key', featureKeys)
      .eq('is_enabled', true);

    if (error) {
      console.error('批量获取 AI 配置失败:', error);
      return {};
    }

    const result: Record<string, AIFeatureConfigWithModels> = {};
    data.forEach((config: AIFeatureConfigWithModels) => {
      result[config.feature_key] = config;
    });

    return result;
  } catch (error) {
    console.error('批量获取 AI 配置异常:', error);
    return {};
  }
}
