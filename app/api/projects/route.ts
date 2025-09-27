import { NextRequest, NextResponse } from "next/server";
import { createClient } from '@/lib/supabase/server';
import { createProjectSchema, projectQuerySchema } from '@/lib/validations/api';
import { withValidation, createSuccessResponse, createErrorResponse } from '@/lib/validations/middleware';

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
  async (req: NextRequest, { query }: { query: any }) => {
    try {
      const supabase = await createClient();
      const { groupId, status, priority, page, limit } = query;
      const offset = (page - 1) * limit;

      let dbQuery = supabase
        .from("projects")
        .select(`
          *,
          tasks!left(
            id,
            name,
            status,
            priority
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
        return createErrorResponse(error.message, 500);
      }

      const enrichedProjects = data?.map(project => ({
        ...project,
        status: reverseStatusMap[project.status] || project.status,
        priority: reversePriorityMap[project.priority] || project.priority,
        taskCount: project.tasks?.length || 0,
        completedTasks: project.tasks?.filter((t: any) => t.status === "已完成").length || 0,
        progress: project.tasks?.length
          ? Math.round((project.tasks.filter((t: any) => t.status === "已完成").length / project.tasks.length) * 100)
          : 0
      }));

      return createSuccessResponse({
        projects: enrichedProjects,
        pagination: {
          page,
          limit,
          total: count || 0,
          pages: Math.ceil((count || 0) / limit)
        }
      });
    } catch (error) {
      console.error("Error fetching projects:", error);
      return createErrorResponse("获取项目列表失败", 500);
    }
  },
  {
    query: projectQuerySchema
  }
);

export const POST = withValidation(
  async (req: NextRequest, { body }: { body: any }) => {
    try {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        return createErrorResponse('未登录，请先登录', 401);
      }

      const dbData: any = {
        name: body.name,
        description: body.description,
        project_group_id: body.project_group_id,
        status: body.status ? statusMap[body.status] || body.status : 'planning',
        priority: body.priority ? priorityMap[body.priority] || body.priority : 'medium',
        progress_percentage: 0,
        user_id: user?.id,
        created_by: user?.id
      };

      if (body.owner) dbData.owner = body.owner;
      if (body.start_date) dbData.start_date = body.start_date;
      if (body.estimated_end_date) dbData.estimated_end_date = body.estimated_end_date;

      const { data, error } = await supabase
        .from("projects")
        .insert(dbData)
        .select()
        .single();

      if (error) {
        console.error('Supabase error:', error);
        return createErrorResponse(error.message, 500);
      }

      const enrichedData = {
        ...data,
        status: reverseStatusMap[data.status] || data.status,
        priority: reversePriorityMap[data.priority] || data.priority
      };

      return createSuccessResponse(enrichedData, "项目创建成功", 201);
    } catch (error) {
      console.error("Error creating project:", error);
      return createErrorResponse("创建项目失败", 500);
    }
  },
  {
    body: createProjectSchema
  }
);