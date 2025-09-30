import { NextRequest, NextResponse } from "next/server";
import { createClient } from '@/lib/supabase/server';
import { createTaskSchema, taskQuerySchema } from '@/lib/validations/api';
import { withValidation, createSuccessResponse, createErrorResponse } from '@/lib/validations/middleware';

const statusMap: Record<string, string> = {
  '规划中': 'planning',
  '待办': 'todo',
  '进行中': 'in_progress',
  '已完成': 'done',
  '阻塞中': 'blocked',
  '搁置中': 'pending'
};

const priorityMap: Record<string, string> = {
  '紧急': 'urgent',
  '高': 'high',
  '中': 'medium',
  '低': 'low'
};

export const GET = withValidation(
  async (req: NextRequest, { query }: { query: any }) => {
    try {
      const supabase = await createClient();
      const { projectId, status, priority, assignee, page, limit } = query;
      const offset = (page - 1) * limit;

      let dbQuery = supabase
        .from("tasks")
        .select(`
          *,
          project:projects(id, name),
          subtasks(
            id,
            title,
            status,
            created_at
          ),
          attachments(id, filename),
          time_entries(duration_minutes)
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
        return createErrorResponse(error.message, 500);
      }

      const enrichedTasks = data?.map(task => ({
        ...task,
        subtaskCount: task.subtasks?.length || 0,
        completedSubtasks: task.subtasks?.filter((s: any) => s.status === "已完成").length || 0,
        totalTimeMinutes: task.time_entries?.reduce(
          (sum: number, entry: any) => sum + (entry.duration_minutes || 0), 0
        ) || 0,
        hasBlockedSubtasks: task.subtasks?.some((s: any) => s.status === "阻塞中") || false,
      }));

      return createSuccessResponse({
        tasks: enrichedTasks,
        pagination: {
          page,
          limit,
          total: count || 0,
          pages: Math.ceil((count || 0) / limit)
        }
      });
    } catch (error) {
      console.error("Error fetching tasks:", error);
      return createErrorResponse("获取任务列表失败", 500);
    }
  },
  {
    query: taskQuerySchema
  }
);

export const POST = withValidation(
  async (req: NextRequest, { body }: { body: any }) => {
    try {
      const supabase = await createClient();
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
      } = body;

      console.log('[API /api/tasks POST] 接收到的请求体:', JSON.stringify(body, null, 2));

      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        return createErrorResponse('未登录，请先登录', 401);
      }

      const dbStatus = statusMap[status] || status;
      const dbPriority = priorityMap[priority] || priority;

      console.log('[API /api/tasks POST] 映射后的值:', {
        status: `${status} → ${dbStatus}`,
        priority: `${priority} → ${dbPriority}`
      });

      const { data: task, error: taskError } = await supabase
        .from("tasks")
        .insert({
          name: title,
          description,
          project_id,
          priority: dbPriority,
          status: dbStatus,
          start_date,
          due_date,
          owner: assigned_to,
          created_by: user?.id,
          user_id: user?.id
        })
        .select()
        .single();

      if (taskError) {
        return createErrorResponse(taskError.message, 500);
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

      const { data: updatedProject } = await supabase
        .from("projects")
        .select("tasks(*)")
        .eq("id", project_id)
        .single();

      if (updatedProject) {
        const tasks = updatedProject.tasks || [];
        const completedTasks = tasks.filter((t: any) => t.status === "已完成").length;
        const progress = tasks.length > 0
          ? Math.round((completedTasks / tasks.length) * 100)
          : 0;

        await supabase
          .from("projects")
          .update({ progress, updated_at: new Date().toISOString() })
          .eq("id", project_id);
      }

      return createSuccessResponse(task, "任务创建成功", 201);
    } catch (error) {
      console.error("Error creating task:", error);
      return createErrorResponse("创建任务失败", 500);
    }
  },
  {
    body: createTaskSchema
  }
);