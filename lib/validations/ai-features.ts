import { z } from 'zod';

/**
 * AI 功能验证模式集合
 * 用于运行时验证 AI 功能的请求和响应
 *
 * 涵盖功能：
 * - chat: AI聊天
 * - conversations: 会话管理
 * - generate_tags: 标签生成
 * - planner: 智能规划器（在 ai-planner.ts 中）
 * - recommendations: 推荐系统
 * - suggest_tags: 标签建议
 */

// ==================== 通用Schema ====================

export const ConfidenceScoreSchema = z.number().min(0).max(1, '置信度必须在 0-1 之间');

export const TimestampSchema = z.string().datetime('时间戳必须是ISO 8601格式');

// ==================== Chat（AI聊天）====================

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string().min(1, '消息内容不能为空').max(10000, '消息内容过长'),
  timestamp: TimestampSchema.optional(),
});

export const ChatRequestSchema = z.object({
  message: z.string().min(1, '消息不能为空').max(5000, '消息过长'),
  conversationHistory: z.array(ChatMessageSchema).max(50, '对话历史过多').optional(),
  context: z.record(z.string(), z.unknown()).optional(), // 额外上下文信息 (key: string, value: unknown)
});

export const ChatResponseSchema = z.object({
  reply: z.string().min(1, '回复不能为空'),
  timestamp: TimestampSchema.optional(),
  metadata: z
    .object({
      modelUsed: z.string().optional(),
      tokensUsed: z.number().int().positive().optional(),
    })
    .optional(),
});

export const ChatApiResponseSchema = z.object({
  success: z.boolean(),
  data: ChatResponseSchema.optional(),
  error: z.string().optional(),
});

// ==================== Conversations（会话管理）====================

export const ConversationMessageSchema = z.object({
  id: z.string().uuid().optional(),
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string().min(1, '消息内容不能为空').max(10000, '消息内容过长'),
  timestamp: TimestampSchema,
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const ConversationRequestSchema = z.object({
  conversationId: z.string().uuid().optional(), // 如果是新对话则为空
  messages: z.array(ConversationMessageSchema).min(1, '至少需要一条消息').max(100, '消息数量过多'),
  newMessage: z.string().min(1, '新消息不能为空').max(5000, '消息过长'),
  context: z.record(z.string(), z.unknown()).optional(),
});

export const ConversationResponseSchema = z.object({
  conversationId: z.string().uuid(),
  reply: z.string().min(1, '回复不能为空'),
  summary: z.string().max(500, '摘要过长').optional(), // 对话摘要
  topicShift: z.boolean().optional(), // 是否检测到话题切换
  metadata: z
    .object({
      messageCount: z.number().int().positive().optional(),
      tokensUsed: z.number().int().positive().optional(),
    })
    .optional(),
});

export const ConversationApiResponseSchema = z.object({
  success: z.boolean(),
  data: ConversationResponseSchema.optional(),
  error: z.string().optional(),
});

// ==================== Generate Tags（标签生成）====================

export const GenerateTagsRequestSchema = z.object({
  content: z.string().min(5, '内容至少需要5个字符').max(10000, '内容过长'),
  contentType: z.enum(['notebook', 'task', 'project', 'file', 'other']).optional(),
  existingTags: z.array(z.string()).max(50, '已有标签过多').optional(),
  maxTags: z.number().int().min(1).max(20).default(8), // 最多生成的标签数
});

export const GenerateTagsResponseSchema = z.object({
  tags: z
    .array(z.string().min(2, '标签至少2个字符').max(20, '标签过长'))
    .min(3, '至少需要3个标签')
    .max(8, '标签数量过多'),
  primary_tag: z.string().min(2, '主标签至少2个字符').max(20, '主标签过长'),
  confidence: ConfidenceScoreSchema,
});

export const GenerateTagsApiResponseSchema = z.object({
  success: z.boolean(),
  data: GenerateTagsResponseSchema.optional(),
  error: z.string().optional(),
});

// ==================== Recommendations（推荐系统）====================

export const RecommendationItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1, '标题不能为空').max(200, '标题过长'),
  similarity_score: z.number().min(0).max(1, '相似度评分必须在 0-1 之间'),
  reason: z.string().min(5, '推荐理由过短').max(500, '推荐理由过长'),
  relevance: z.array(z.string()).min(1, '至少需要1个相关性标签').max(10, '相关性标签过多'),
});

export const RecommendationsRequestSchema = z.object({
  contentType: z.enum(['notebook', 'task', 'project']),
  title: z.string().min(1, '标题不能为空').max(200, '标题过长'),
  summary: z.string().max(5000, '摘要过长').optional(),
  tags: z.array(z.string()).max(20, '标签过多').optional(),
  candidateItems: z.array(z.record(z.string(), z.unknown())).max(100, '候选项过多').optional(), // 可选的候选项列表
  limit: z.number().int().min(1).max(20).default(10), // 返回的推荐数量
});

export const RecommendationsResponseSchema = z.object({
  recommendations: z
    .array(RecommendationItemSchema)
    .min(0, '推荐列表不能为负数')
    .max(20, '推荐数量过多'),
  total: z.number().int().min(0),
  metadata: z.object({
    algorithm: z.string().min(1, '算法名称不能为空'),
    confidence: ConfidenceScoreSchema,
  }),
});

export const RecommendationsApiResponseSchema = z.object({
  success: z.boolean(),
  data: RecommendationsResponseSchema.optional(),
  error: z.string().optional(),
});

// ==================== Suggest Tags（标签建议）====================

export const SuggestedTagSchema = z.object({
  tag: z.string().min(2, '标签至少2个字符').max(20, '标签过长'),
  type: z.enum(['existing', 'new']),
  confidence: ConfidenceScoreSchema,
  usage_count: z.number().int().min(0, '使用次数不能为负数'),
  reason: z.string().min(5, '推荐理由过短').max(200, '推荐理由过长'),
});

export const SuggestTagsRequestSchema = z.object({
  content: z.string().min(5, '内容至少需要5个字符').max(10000, '内容过长'),
  existingTagsLibrary: z.array(z.string()).max(500, '标签库过大').optional(), // 用户已有的标签库
  similarContent: z.array(z.record(z.string(), z.unknown())).max(50, '相似内容过多').optional(), // 相似内容的标签
  maxSuggestions: z.number().int().min(1).max(10).default(5),
});

export const SuggestTagsResponseSchema = z.object({
  suggested_tags: z
    .array(SuggestedTagSchema)
    .min(1, '至少需要1个标签建议')
    .max(10, '标签建议过多'),
  tag_hierarchy: z.object({
    primary: z.array(z.string()).min(1, '至少需要1个核心标签').max(5, '核心标签过多'),
    secondary: z.array(z.string()).max(10, '次要标签过多'),
  }),
});

export const SuggestTagsApiResponseSchema = z.object({
  success: z.boolean(),
  data: SuggestTagsResponseSchema.optional(),
  error: z.string().optional(),
});

// ==================== 类型导出 ====================

// Chat
export type ChatMessageType = z.infer<typeof ChatMessageSchema>;
export type ChatRequestType = z.infer<typeof ChatRequestSchema>;
export type ChatResponseType = z.infer<typeof ChatResponseSchema>;

// Conversations
export type ConversationMessageType = z.infer<typeof ConversationMessageSchema>;
export type ConversationRequestType = z.infer<typeof ConversationRequestSchema>;
export type ConversationResponseType = z.infer<typeof ConversationResponseSchema>;

// Generate Tags
export type GenerateTagsRequestType = z.infer<typeof GenerateTagsRequestSchema>;
export type GenerateTagsResponseType = z.infer<typeof GenerateTagsResponseSchema>;

// Recommendations
export type RecommendationItemType = z.infer<typeof RecommendationItemSchema>;
export type RecommendationsRequestType = z.infer<typeof RecommendationsRequestSchema>;
export type RecommendationsResponseType = z.infer<typeof RecommendationsResponseSchema>;

// Suggest Tags
export type SuggestedTagType = z.infer<typeof SuggestedTagSchema>;
export type SuggestTagsRequestType = z.infer<typeof SuggestTagsRequestSchema>;
export type SuggestTagsResponseType = z.infer<typeof SuggestTagsResponseSchema>;

// ==================== 辅助验证函数 ====================

/**
 * 安全解析并验证数据
 */
export function safeParse<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; error: string } {
  try {
    const result = schema.safeParse(data);
    if (result.success) {
      return { success: true, data: result.data };
    } else {
      const firstError = result.error.issues[0];
      return {
        success: false,
        error: `${firstError.path.join('.')}: ${firstError.message}`,
      };
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '未知验证错误',
    };
  }
}

/**
 * 验证并提取AI响应中的JSON
 */
export function extractAndValidateJson<T>(
  schema: z.ZodSchema<T>,
  aiResponse: string
): { success: true; data: T } | { success: false; error: string } {
  try {
    // 尝试从Markdown代码块中提取JSON
    const jsonMatch = aiResponse.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
    const jsonString = jsonMatch ? jsonMatch[1] : aiResponse;

    // 解析JSON
    const parsed = JSON.parse(jsonString);

    // Zod验证
    return safeParse(schema, parsed);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { success: false, error: 'AI响应不是有效的JSON格式' };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : '解析失败',
    };
  }
}

/**
 * 验证数组中的每一项
 */
export function validateArray<T>(
  schema: z.ZodSchema<T>,
  array: unknown[]
): { success: true; data: T[] } | { success: false; error: string; index: number } {
  try {
    const validated: T[] = [];
    for (let i = 0; i < array.length; i++) {
      const result = safeParse(schema, array[i]);
      if (!result.success) {
        return { success: false, error: result.error, index: i };
      }
      validated.push(result.data);
    }
    return { success: true, data: validated };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '数组验证失败',
      index: -1,
    };
  }
}
