import { NextRequest} from "next/server";
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { taskQuerySchema } from '@/lib/validations/api';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { withValidation, createSuccessResponse, createErrorResponse } from '@/lib/validations/middleware';
import { withAuth } from '@/lib/middleware/with-auth';
import globalCache, { CacheKeys, CacheInvalidation } from '@/lib/cache/memory-cache';
import { createAPIError, handleAPIError } from '@/lib/errors/api-errors';
import { insertEmbeddingJob, buildEntityContent, getPriorityByOperation } from '@/lib/services/embedding-queue';

const statusMap: Record<string, string> = {
  '规划中': 'planning',
  '待办': 'todo',
  '进行中': 'in_progress',
  '已完成': 'done'
};

const priorityMap: Record<string, string> = {
  '紧急': 'urgent',
  '高': 'high',
  '中': 'medium',
  '低': 'low'
};

export const GET = withValidation(
  async (req: NextRequest, { query }: { query?: any }) => {
    try {
      const supabase = await createClient();

      // 获取当前用户
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (!user) {
        throw createAPIError.unauthorized();
      }

      const { projectId, status, priority, assignee, page, limit } = query || {};
      const offset = (page - 1) * limit;

      // 生成缓存键
      const cacheKey = CacheKeys.tasks.list(projectId, status, assignee);

      // 尝试从缓存获取
      const cached = globalCache.get<any>(cacheKey);
      if (cached) {
        console.log(`[Cache HIT] ${cacheKey}`);
        return createSuccessResponse(cached);
      }

      console.log(`[Cache MISS] ${cacheKey}`);

      // 优化后的查询：使用预计算的统计字段，避免加载完整的关联数据
      let dbQuery = supabase
        .from("tasks")
        .select(`
          id,
          name,
          description,
          project_id,
          status,
          priority,
          start_date,
          due_date,
          assigned_to,
          subtask_count,
          completed_subtask_count,
          total_time_minutes,
          created_at,
          updated_at,
          project:projects(id, name)
        `, { count: 'exact' });

      if (projectId) {
        dbQuery = dbQuery.eq("project_id", projectId);
      }

      if (status) {
        const statuses = status.split(",");
        dbQuery = dbQuery.in("status", statuses);
      }

      if (priority) {
        const priorities = priority.split(",");
        dbQuery = dbQuery.in("priority", priorities);
      }

      if (assignee) {
        dbQuery = dbQuery.eq("assigned_to", assignee);
      }

      dbQuery = dbQuery
        .range(offset, offset + limit - 1)
        .order("created_at", { ascending: false });

      const { data, error, count } = await dbQuery;

      if (error) {
        throw createAPIError.database(error.message, { code: (error as any).code });
      }

      // 映射为前端期望的格式（使用数据库预计算的统计数据）
      const enrichedTasks = data?.map(task => ({
        ...task,
        subtaskCount: task.subtask_count || 0,
        completedSubtasks: task.completed_subtask_count || 0,
        totalTimeMinutes: task.total_time_minutes || 0,
        hasBlockedSubtasks: false, // TODO: 如需要可添加字段
      }));

      const result = {
        tasks: enrichedTasks,
        pagination: {
          page,
          limit,
          total: count || 0,
          pages: Math.ceil((count || 0) / limit)
        }
      };

      // 存入缓存（3分钟）
      globalCache.set(cacheKey, result, 180000);

      return createSuccessResponse(result);
    } catch (error) {
      return handleAPIError(error);
    }
  },
  {
    query: taskQuerySchema
  }
);

export const POST = withAuth(async (req, { user, supabase }) => {
  try {
    const body = await req.json();
    const {
      title,
      description,
      project_id,
      priority,
      status,
      start_date,
      due_date,
      assigned_to,
      tags
    } = body || {};

    if (!title) {
      throw createAPIError.missingField('title');
    }

    if (!project_id) {
      throw createAPIError.missingField('project_id');
    }

    console.log('[API /api/tasks POST] 接收到的请求体:', JSON.stringify(body, null, 2));

    const dbStatus = statusMap[status] || status;
    const dbPriority = priorityMap[priority] || priority;

    console.log('[API /api/tasks POST] 映射后的值:', {
      status: `${status} → ${dbStatus}`,
      priority: `${priority} → ${dbPriority}`
    });

    const { data: task, error: taskError } = await (supabase
      .from("tasks") as any)
      .insert({
        name: title,
        description,
        project_id,
        priority: dbPriority,
        status: dbStatus,
        start_date,
        due_date,
        assigned_to: assigned_to === '' ? null : (assigned_to || null),  // 将空字符串转换为 null
        created_by: user?.id,
        user_id: user?.id,
        subtask_count: 0,
        completed_subtask_count: 0,
        total_time_minutes: 0
      })
      .select()
      .single();

    if (taskError) {
      throw createAPIError.database(taskError.message, { code: taskError.code });
    }

    if (tags && tags.length > 0) {
      const taskTags = tags.map((tagId: string) => ({
        task_id: task.id,
        tag_id: tagId
      }));

      await supabase
        .from("task_tags")
        .insert(taskTags);
    }

    // 注意：项目统计会由数据库触发器自动更新，无需手动更新

    // 清除相关缓存
    CacheInvalidation.invalidateTask(task.id, project_id);

    // 异步入队向量生成任务 (不阻塞响应)
    insertEmbeddingJob({
      entityType: 'task',
      entityId: task.id,
      content: buildEntityContent('task', task),
      priority: getPriorityByOperation('create'),
      userId: user!.id,
    }).catch(err => {
      console.error('[Tasks API] 入队失败:', err);
      // 不影响主业务流程,仅记录错误
    });

    return createSuccessResponse(task, "任务创建成功", 201);
  } catch (error) {
    return handleAPIError(error);
  }
});