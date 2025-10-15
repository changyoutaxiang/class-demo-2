import { z } from 'zod';

/**
 * AI项目拆解助手 - Zod验证模式
 *
 * 用于运行时验证API请求和响应,确保数据类型安全
 */

// ==================== 基础Schema ====================

export const PlannerModeSchema = z.enum(['guided', 'one-shot']);

export const PrioritySchema = z.enum(['low', 'medium', 'high']);

export const PlannerMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1, '消息内容不能为空'),
  timestamp: z.string().datetime('时间戳必须是ISO 8601格式'),
  metadata: z
    .object({
      questionRound: z.number().int().optional(),
      isSkipped: z.boolean().optional(),
    })
    .optional(),
});

// ==================== 请求Schema ====================

export const PlannerRequestSchema = z.object({
  mode: PlannerModeSchema,
  conversation: z.array(PlannerMessageSchema).min(1, '对话历史不能为空'),
  metadata: z
    .object({
      maxClarifyingRounds: z.number().int().min(1).max(5).optional(),
      projectPriority: PrioritySchema.optional(),
      forceGenerate: z.boolean().optional(),
    })
    .optional(),
});

export const ClarifyApiRequestSchema = z.object({
  mode: z.literal('guided'),
  initialInput: z.string().min(5, '初始输入至少需要5个字符').max(2000, '输入内容过长'),
  conversationHistory: z.array(PlannerMessageSchema).optional(),
  currentRound: z.number().int().min(0).optional(),
});

export const GenerateApiRequestSchema = z.object({
  mode: PlannerModeSchema,
  conversation: z.array(PlannerMessageSchema).min(1, '对话历史不能为空'),
  metadata: z
    .object({
      forceGenerate: z.boolean().optional(),
      projectGroupId: z.string().uuid().optional(),
    })
    .optional(),
});

export const ExportApiRequestSchema = z.object({
  project: z.object({
    name: z.string(),
    goal: z.string(),
    successCriteria: z.array(z.string()),
    stakeholders: z.array(z.string()),
    timeline: z
      .object({
        start: z.string().optional(),
        end: z.string().optional(),
      })
      .optional(),
    risks: z.array(z.string()).optional(),
    priority: PrioritySchema.optional(),
    status: z.string().optional(),
  }),
  tasks: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      owner: z.string().optional(),
      estimate: z.string().optional(),
      dependencies: z.array(z.string()).optional(),
      notes: z.string().optional(),
      priority: PrioritySchema.optional(),
    })
  ),
  assumptions: z.array(z.string()),
  format: z.enum(['markdown', 'json']),
});

// ==================== 响应Schema ====================

export const ProjectSummarySchema = z.object({
  name: z.string().min(1, '项目名称不能为空').max(100, '项目名称过长'),
  goal: z.string().min(1, '项目目标不能为空').max(500, '项目目标过长'),
  successCriteria: z
    .array(z.string())
    .min(1, '至少需要1个成功标准')
    .max(10, '成功标准过多'),
  stakeholders: z.array(z.string()).max(20, '干系人列表过多'),
  timeline: z
    .object({
      start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式错误').optional(),
      end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式错误').optional(),
    })
    .optional(),
  risks: z.array(z.string()).max(10, '风险列表过多').optional(),
  priority: PrioritySchema.optional(),
  status: z.string().optional(),
});

export const TaskInfoSchema = z.object({
  title: z.string().min(1, '任务标题不能为空').max(200, '任务标题过长'),
  description: z.string().min(1, '任务描述不能为空').max(1000, '任务描述过长'),
  owner: z.string().max(100, '负责人信息过长').optional(),
  estimate: z.string().max(50, '工作量估算过长').optional(),
  dependencies: z.array(z.string()).max(10, '依赖任务过多').optional(),
  notes: z.string().max(500, '备注过长').optional(),
  priority: PrioritySchema.optional(),
});

export const PlannerResponseSchema = z.object({
  project: ProjectSummarySchema,
  tasks: z
    .array(TaskInfoSchema)
    .min(1, '至少需要1个任务')
    .max(20, '任务数量过多(建议不超过20个)'),
  assumptions: z.array(z.string()).max(20, '假设列表过多'),
  suggestedNextSteps: z.array(z.string()).max(10, '建议步骤过多').optional(),
  confidence: z.number().min(0).max(1).optional(),
});

export const ClarifyingQuestionSchema = z.object({
  question: z.string().min(5, '问题内容过短').max(500, '问题内容过长'),
  category: z.enum(['goal', 'scope', 'resource', 'timeline', 'risk']),
  reasoning: z.string().min(5, '问题理由过短').max(500, '问题理由过长'),
  priority: z.number().int().min(1).max(10),
});

export const ClarifyResponseSchema = z.object({
  questions: z
    .array(ClarifyingQuestionSchema)
    .min(1, '至少需要1个问题')
    .max(5, '问题数量过多'),
  currentRound: z.number().int().min(0),
  totalRounds: z.number().int().min(1).max(5),
  canSkip: z.boolean(),
  canGenerate: z.boolean(),
  qualitySummary: z
    .object({
      clarity: z.number().int().min(0).max(10),
      completeness: z.number().int().min(0).max(10),
      confidence: z.number().min(0).max(1),
    })
    .optional(),
});

// ==================== API响应Schema ====================

export const ClarifyApiResponseSchema = z.object({
  success: z.boolean(),
  data: ClarifyResponseSchema.optional(),
  error: z.string().optional(),
});

export const GenerateApiResponseSchema = z.object({
  success: z.boolean(),
  data: PlannerResponseSchema.optional(),
  error: z.string().optional(),
  details: z.string().optional(),
});

export const ExportApiResponseSchema = z.object({
  success: z.boolean(),
  data: z
    .object({
      content: z.string(),
      filename: z.string(),
    })
    .optional(),
  error: z.string().optional(),
});

// ==================== 类型导出 ====================

export type PlannerModeType = z.infer<typeof PlannerModeSchema>;
export type PriorityType = z.infer<typeof PrioritySchema>;
export type PlannerMessageType = z.infer<typeof PlannerMessageSchema>;
export type PlannerRequestType = z.infer<typeof PlannerRequestSchema>;
export type ProjectSummaryType = z.infer<typeof ProjectSummarySchema>;
export type TaskInfoType = z.infer<typeof TaskInfoSchema>;
export type PlannerResponseType = z.infer<typeof PlannerResponseSchema>;
export type ClarifyingQuestionType = z.infer<typeof ClarifyingQuestionSchema>;
export type ClarifyResponseType = z.infer<typeof ClarifyResponseSchema>;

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
      // Zod错误对象有issues属性包含所有错误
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
