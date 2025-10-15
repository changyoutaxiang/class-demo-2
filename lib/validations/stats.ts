import { z } from 'zod'

/**
 * 统计视图查询参数验证
 */
export const statsQuerySchema = z.object({
  category: z.array(z.string().uuid()).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.array(z.enum(['planning', 'in_progress', 'completed', 'archived'])).optional(),
})

export const riskQuerySchema = z.object({
  category: z.array(z.string().uuid()).optional(),
  min_level: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
})

export const projectsQuerySchema = z.object({
  category: z.array(z.string().uuid()).optional(),
  status: z.array(z.enum(['planning', 'in_progress', 'completed', 'archived'])).optional(),
  sort_by: z.enum(['name', 'progress_percentage', 'created_at', 'updated_at']).default('created_at'),
  sort_order: z.enum(['asc', 'desc']).default('desc'),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
})

export type StatsQuery = z.infer<typeof statsQuerySchema>
export type RiskQuery = z.infer<typeof riskQuerySchema>
export type ProjectsQuery = z.infer<typeof projectsQuerySchema>
