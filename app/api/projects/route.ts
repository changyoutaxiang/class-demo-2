import { NextRequest} from "next/server";
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { projectQuerySchema } from '@/lib/validations/api';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { withValidation, createSuccessResponse, createErrorResponse } from '@/lib/validations/middleware';
import { withAuth } from '@/lib/middleware/with-auth';
import globalCache, { CacheKeys, CacheInvalidation } from '@/lib/cache/memory-cache';
import { createAPIError, handleAPIError } from '@/lib/errors/api-errors';
import { insertEmbeddingJob, buildEntityContent, getPriorityByOperation } from '@/lib/services/embedding-queue';

const statusMap: Record<string, string> = {
  '规划中': 'planning',
  '进行中': 'in_progress',
  '已暂停': 'archived',
  '已完成': 'completed',
  '已取消': 'archived'
};

const priorityMap: Record<string, string> = {
  '紧急': 'urgent',
  '高': 'high',
  '中': 'medium',
  '低': 'low'
};

const reverseStatusMap: Record<string, string> = {
  'planning': '规划中',
  'in_progress': '进行中',
  'completed': '已完成',
  'archived': '已取消'
};

const reversePriorityMap: Record<string, string> = {
  'urgent': '紧急',
  'high': '高',
  'medium': '中',
  'low': '低'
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

      const { groupId, status, priority, page, limit } = query || {};
      const offset = (page - 1) * limit;

      // 生成缓存键
      const cacheKey = CacheKeys.projects.list(
        user.id,
        groupId,
        status,
        priority
      );

      // 尝试从缓存获取
      const cached = globalCache.get<any>(cacheKey);
      if (cached) {
        console.log(`[Cache HIT] ${cacheKey}`);
        return createSuccessResponse(cached);
      }

      console.log(`[Cache MISS] ${cacheKey}`);

      // 优化后的查询：只选择需要的字段，使用数据库计算的统计字段，并关联预算信息
      let dbQuery = supabase
        .from("projects")
        .select(`
          id,
          name,
          status,
          priority,
          start_date,
          estimated_end_date,
          actual_end_date,
          task_count,
          completed_task_count,
          progress_auto,
          created_at,
          updated_at,
          project_group_id,
          project_budgets (
            total_budget,
            actual_cost
          ),
          project_members (
            user_id,
            role,
            users:user_id (
              id,
              email,
              raw_user_meta_data
            )
          )
        `, { count: 'exact' });

      if (groupId) {
        dbQuery = dbQuery.eq("project_group_id", groupId);
      }

      if (status) {
        dbQuery = dbQuery.eq("status", status);
      }

      if (priority) {
        dbQuery = dbQuery.eq("priority", priority);
      }

      dbQuery = dbQuery
        .range(offset, offset + limit - 1)
        .order("created_at", { ascending: false });

      const { data, error, count } = await dbQuery;

      if (error) {
        throw createAPIError.database(error.message, { code: (error as any).code });
      }

      // 映射为前端期望的格式（使用数据库预计算的统计数据）
      const enrichedProjects = data?.map(project => {
        const budgets = Array.isArray(project.project_budgets) && project.project_budgets.length > 0
          ? project.project_budgets[0]
          : null;

        // 从 project_members 中找到 owner 角色的成员
        const ownerMember = Array.isArray(project.project_members)
          ? project.project_members.find((m: any) => m.role === 'owner')
          : null;

        // 构建 owner_profile 对象
        // Supabase 关联查询返回的 users 是数组，需要取第一个元素
        const ownerUser = ownerMember && Array.isArray(ownerMember.users) && ownerMember.users.length > 0
          ? ownerMember.users[0]
          : null;

        const ownerProfile = ownerUser ? {
          id: ownerUser.id,
          name: ownerUser.raw_user_meta_data?.full_name || ownerUser.email,
          avatar: ownerUser.raw_user_meta_data?.avatar_url || null
        } : null;

        return {
          ...project,
          status: reverseStatusMap[project.status] || project.status,
          priority: reversePriorityMap[project.priority] || project.priority,
          taskCount: project.task_count,
          completedTasks: project.completed_task_count,
          progress: project.progress_auto || 0,
          // 添加预算字段
          total_budget: budgets?.total_budget || null,
          actual_cost: budgets?.actual_cost || null,
          // 添加 owner_profile 字段（新的标准字段）
          owner_profile: ownerProfile,
          // 移除嵌套的 project_budgets 和 project_members
          project_budgets: undefined,
          project_members: undefined
        };
      });

      const result = {
        projects: enrichedProjects,
        pagination: {
          page,
          limit,
          total: count || 0,
          pages: Math.ceil((count || 0) / limit)
        }
      };

      // 存入缓存（5分钟）
      globalCache.set(cacheKey, result, 300000);

      return createSuccessResponse(result);
    } catch (error) {
      return handleAPIError(error);
    }
  },
  {
    query: projectQuerySchema
  }
);

export const POST = withAuth(async (req, { user, supabase }) => {
  try {
    const body = await req.json();

    if (!body) {
      throw createAPIError.invalidInput('body', '请求体不能为空');
    }

    if (!body.name) {
      throw createAPIError.missingField('name');
    }

    // 分离预算数据和项目数据，显式排除 description 字段
    const { budget, actual_cost, description, ...projectBody } = body;

    const dbData: any = {
      name: projectBody.name,
      // description 字段已从前端移除,不再接收此字段
      project_group_id: projectBody.project_group_id,
      status: projectBody.status ? statusMap[projectBody.status] || projectBody.status : 'planning',
      priority: projectBody.priority ? priorityMap[projectBody.priority] || projectBody.priority : 'medium',
      progress_percentage: 0,
      user_id: user?.id,
      created_by: user?.id,
      task_count: 0,
      completed_task_count: 0,
      progress_auto: 0
    };

    if (projectBody.start_date) dbData.start_date = projectBody.start_date;
    if (projectBody.estimated_end_date) dbData.estimated_end_date = projectBody.estimated_end_date;

    const { data, error } = await supabase
      .from("projects")
      .insert(dbData)
      .select()
      .single();

    if (error) {
      console.error('Supabase error:', error);
      throw createAPIError.database(error.message, { code: (error as any).code });
    }

    const projectData = data as any;

    // 自动添加创建者为项目 owner 成员
    await supabase
      .from("project_members")
      .insert({
        project_id: projectData.id,
        user_id: user!.id,
        role: 'owner',
        joined_at: new Date().toISOString()
      });

    // 如果有预算数据，创建 project_budgets 记录
    if (budget !== undefined || actual_cost !== undefined) {
      await (supabase
        .from("project_budgets") as any)
        .insert({
          project_id: projectData.id,
          total_budget: parseFloat(budget) || 0,
          actual_cost: parseFloat(actual_cost) || 0
        });
    }

    const enrichedData = {
      ...projectData,
      status: projectData.status ? (reverseStatusMap[projectData.status] || projectData.status) : 'planning',
      priority: projectData.priority ? (reversePriorityMap[projectData.priority] || projectData.priority) : 'medium'
    };

    // 清除相关缓存
    CacheInvalidation.invalidateProject(projectData.id, user!.id);

    // 异步入队向量生成任务 (不阻塞响应)
    insertEmbeddingJob({
      entityType: 'project',
      entityId: projectData.id,
      content: buildEntityContent('project', projectData),
      priority: getPriorityByOperation('create'),
      userId: user!.id,
    }).catch(err => {
      console.error('[Projects API] 入队失败:', err);
      // 不影响主业务流程,仅记录错误
    });

    return createSuccessResponse(enrichedData, "项目创建成功", 201);
  } catch (error) {
    return handleAPIError(error);
  }
});