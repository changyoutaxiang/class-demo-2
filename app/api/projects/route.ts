import { NextRequest, NextResponse } from "next/server";
import { createClient } from '@/lib/supabase/server';
import { createProjectSchema, projectQuerySchema } from '@/lib/validations/api';
import { withValidation, createSuccessResponse, createErrorResponse } from '@/lib/validations/middleware';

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

      const { data, error } = await supabase
        .from("projects")
        .insert({
          ...body,
          progress: 0,
          created_by: user?.id
        })
        .select()
        .single();

      if (error) {
        return createErrorResponse(error.message, 500);
      }

      return createSuccessResponse(data, "项目创建成功", 201);
    } catch (error) {
      console.error("Error creating project:", error);
      return createErrorResponse("创建项目失败", 500);
    }
  },
  {
    body: createProjectSchema
  }
);