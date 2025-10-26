import { z } from 'zod'

// 项目相关验证schemas
export const createProjectSchema = z.object({
  name: z.string().min(1, '项目名称不能为空').max(100, '项目名称不能超过100个字符'),
  description: z.string().max(500, '项目描述不能超过500个字符').optional(),
  project_group_id: z.string().uuid('无效的项目组ID'),
  status: z.enum(['规划中', '进行中', '已暂停', '已完成', '已取消', 'planning', 'in_progress', 'archived', 'completed']).optional().default('规划中'),
  priority: z.enum(['紧急', '高', '中', '低', 'urgent', 'high', 'medium', 'low']).optional().default('中'),
  owner: z.string().max(100, '负责人名称不能超过100个字符').optional(),
  start_date: z.string().datetime('无效的开始日期').optional(),
  estimated_end_date: z.string().datetime('无效的结束日期').optional(),
  end_date: z.string().datetime('无效的结束日期').optional(),
  estimated_hours: z.number().min(0, '预估工时不能为负数').optional(),
  budget: z.number().min(0, '预算不能为负数').optional()
})

export const updateProjectSchema = createProjectSchema.partial()

// 任务相关验证schemas
export const createTaskSchema = z.object({
  title: z.string().min(1, '任务标题不能为空').max(100, '任务标题不能超过100个字符'),
  description: z.string().max(1000, '任务描述不能超过1000个字符').optional(),
  project_id: z.string().uuid('无效的项目ID'),
  status: z.enum(['规划中', '待办', '进行中', '已完成']).optional().default('待办'),
  priority: z.enum(['紧急', '高', '中', '低']).optional().default('中'),
  assigned_to: z.string().max(50, '负责人名称不能超过50个字符').optional(),
  start_date: z.string().datetime('无效的开始日期').optional(),
  due_date: z.string().datetime('无效的完成日期').optional(),
  estimated_hours: z.number().min(0, '预估工时不能为负数').optional(),
  actual_hours: z.number().min(0, '实际工时不能为负数').optional(),
  tags: z.array(z.string().uuid('无效的标签ID')).optional().default([])
})

export const updateTaskSchema = createTaskSchema.partial()

// 子任务相关验证schemas
export const createSubtaskSchema = z.object({
  name: z.string().min(1, '子任务名称不能为空').max(100, '子任务名称不能超过100个字符'),
  description: z.string().max(500, '子任务描述不能超过500个字符').optional(),
  task_id: z.string().uuid('无效的任务ID'),
  status: z.enum(['todo', 'in_progress', 'done']).optional().default('todo'),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).optional().default('medium'),
  estimated_hours: z.number().min(0, '预估工时不能为负数').optional(),
  actual_hours: z.number().min(0, '实际工时不能为负数').optional(),
  position: z.number().optional()
})

export const updateSubtaskSchema = createSubtaskSchema.partial()

// AI相关验证schemas
export const aiChatSchema = z.object({
  message: z.string().min(1, '消息不能为空').max(2000, '消息不能超过2000个字符'),
  context: z.string().max(5000, '上下文不能超过5000个字符').optional(),
  model_type: z.enum(['flagship', 'fast', 'reasoning']).optional().default('flagship')
})

export const projectDecomposeSchema = z.object({
  project_name: z.string().min(1, '项目名称不能为空').max(100, '项目名称不能超过100个字符'),
  description: z.string().min(10, '项目描述至少需要10个字符').max(1000, '项目描述不能超过1000个字符'),
  goals: z.string().max(500, '项目目标不能超过500个字符').optional(),
  estimated_duration: z.string().max(50, '预估工期不能超过50个字符').optional()
})

export const progressAnalysisSchema = z.object({
  project_id: z.string().uuid('无效的项目ID'),
  analysis_type: z.enum(['risk', 'progress', 'performance']).optional().default('progress')
})

// 笔记本相关验证schemas
export const createNotebookSchema = z.object({
  title: z.string().min(1, '笔记标题不能为空').max(200, '笔记标题不能超过200个字符'),
  content: z.string().max(50000, '笔记内容不能超过50000个字符').optional().default(''),
  type: z.string().max(50, '类型不能超过50个字符').optional(),
  category: z.string().uuid('无效的分类UUID').optional(),
  project_id: z.string().uuid('无效的项目ID').optional(),
  task_id: z.string().uuid('无效的任务ID').optional(),
  tags: z.array(z.string().max(30, '标签不能超过30个字符')).optional().default([]),
  is_template: z.boolean().optional().default(false)
})

export const updateNotebookSchema = createNotebookSchema.partial()

// 通用查询参数验证
export const paginationSchema = z.object({
  page: z.coerce.number().min(1, '页码必须大于0').optional().default(1),
  limit: z.coerce.number().min(1, '每页数量必须大于0').max(100, '每页数量不能超过100').optional().default(20)
})

// 笔记本查询参数验证
export const notebookQuerySchema = paginationSchema.extend({
  project_id: z.string().uuid('无效的项目ID').optional(),
  task_id: z.string().uuid('无效的任务ID').optional(),
  type: z.string().max(20, '类型不能超过20个字符').optional(),
  tags: z.string().optional(), // 逗号分隔的标签列表
  is_archived: z.coerce.boolean().optional(),
  is_favorite: z.coerce.boolean().optional(),
  search: z.string().max(100, '搜索关键词不能超过100个字符').optional(),
  include_content: z.coerce.boolean().optional().default(false) // 🚀 性能优化: 默认不返回content，减少90%数据传输
})

// 项目查询参数验证
export const projectQuerySchema = paginationSchema.extend({
  groupId: z.string().uuid('无效的项目组ID').optional(),
  status: z.enum(['规划中', '进行中', '已暂停', '已完成', '已取消']).optional(),
  priority: z.enum(['紧急', '高', '中', '低']).optional()
})

// 任务查询参数验证
export const taskQuerySchema = paginationSchema.extend({
  projectId: z.string().uuid('无效的项目ID').optional(),
  status: z.string().optional(), // 支持逗号分隔的多个状态
  priority: z.string().optional(), // 支持逗号分隔的多个优先级
  assignee: z.string().max(50, '负责人名称不能超过50个字符').optional()
})

export const uuidParamSchema = z.object({
  id: z.string().uuid('无效的ID格式')
})

// 批量操作验证schemas
export const batchUpdateTasksSchema = z.object({
  task_ids: z.array(z.string().uuid('无效的任务ID')).min(1, '至少需要选择一个任务'),
  updates: z.object({
    status: z.enum(['todo', 'in_progress', 'review', 'done', 'cancelled']).optional(),
    priority: z.enum(['urgent', 'high', 'medium', 'low']).optional(),
    assignee: z.string().max(50, '负责人名称不能超过50个字符').optional()
  })
})

// 看板操作验证schemas
export const moveTaskSchema = z.object({
  task_id: z.string().uuid('无效的任务ID'),
  new_status: z.enum(['todo', 'in_progress', 'review', 'done', 'cancelled']),
  new_position: z.number().min(0, '位置不能为负数')
})

// 数据导出验证schemas
export const exportDataSchema = z.object({
  project_ids: z.array(z.string().uuid('无效的项目ID')).optional(),
  date_range: z.object({
    start: z.string().datetime('无效的开始日期'),
    end: z.string().datetime('无效的结束日期')
  }).optional(),
  format: z.enum(['json', 'csv', 'xlsx']).optional().default('json'),
  include_subtasks: z.boolean().optional().default(true)
})

// 文件上传验证schemas
export const fileUploadSchema = z.object({
  file_name: z.string().min(1, '文件名不能为空').max(255, '文件名不能超过255个字符'),
  file_size: z.number().min(1, '文件大小必须大于0').max(10 * 1024 * 1024, '文件大小不能超过10MB'),
  file_type: z.string().regex(/^[a-zA-Z0-9\/\-\.]+$/, '无效的文件类型'),
  project_id: z.string().uuid('无效的项目ID').optional(),
  task_id: z.string().uuid('无效的任务ID').optional()
})

// 时间记录验证schemas
export const timeEntrySchema = z.object({
  task_id: z.string().uuid('无效的任务ID'),
  start_time: z.string().datetime('无效的开始时间'),
  end_time: z.string().datetime('无效的结束时间'),
  description: z.string().max(200, '描述不能超过200个字符').optional(),
  hours: z.number().min(0.1, '工时必须大于0.1小时').max(24, '单次工时不能超过24小时')
}).refine(
  (data) => new Date(data.end_time) > new Date(data.start_time),
  { message: '结束时间必须晚于开始时间', path: ['end_time'] }
)

// AI快速创建验证schemas
export const quickAnalyzeSchema = z.object({
  text: z.string()
    .min(1, '文本内容不能为空')
    .max(5000, '文本内容过长(最多5000字符)')
    .trim(),
  type: z.enum(['task', 'project', 'note', 'auto'], {
    message: '无效的内容类型'
  }),
  context: z.object({
    currentPage: z.string().optional(),
    projectId: z.string().uuid('无效的项目ID').optional(),
    projectGroupId: z.string().uuid('无效的项目组ID').optional(),
  }).optional(),
})

// 团队成员查询参数验证
export const teamMembersQuerySchema = paginationSchema.extend({
  search: z.string().max(100, '搜索关键词不能超过100个字符').optional(),
  department: z.string().max(50, '部门名称不能超过50个字符').optional(),
  status: z.enum(['active', 'on_leave', 'inactive']).optional(),
  workload: z.enum(['light', 'medium', 'heavy']).optional(),
  sort_field: z.enum(['name', 'department', 'project_count', 'total_tasks', 'completion_rate']).optional().default('name'),
  sort_order: z.enum(['asc', 'desc']).optional().default('asc')
})