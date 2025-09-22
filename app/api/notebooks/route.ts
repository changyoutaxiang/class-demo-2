import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { CreateNotebookInput, NotebookFilters } from '@/types/notebook';
import { createNotebookSchema, notebookQuerySchema } from '@/lib/validations/api';
import { withValidation, createSuccessResponse, createErrorResponse } from '@/lib/validations/middleware';

// GET /api/notebooks - 获取记事本列表
export const GET = withValidation(
  async (request: NextRequest, { query }: { query: any }) => {
    try {
      const supabase = await createClient();
      const { project_id, task_id, type, tags, is_archived, is_favorite, search, page, limit } = query;
      const offset = (page - 1) * limit;

      // 解析过滤参数
      const filters: NotebookFilters = {
        project_id: project_id || undefined,
        task_id: task_id || undefined,
        type: type as any || undefined,
        tags: tags?.split(',').filter(Boolean),
        is_archived: is_archived,
        is_favorite: is_favorite,
        search: search || undefined,
      };

      // 构建查询
      let dbQuery = supabase.from('notebooks').select(`
        *,
        project:projects!notebooks_project_id_fkey (
          id,
          name
        ),
        task:tasks!notebooks_task_id_fkey (
          id,
          name,
          project_id
        )
      `, { count: 'exact' });

      // 应用过滤器
      if (filters.project_id) {
        dbQuery = dbQuery.eq('project_id', filters.project_id);
      }
      if (filters.task_id) {
        dbQuery = dbQuery.eq('task_id', filters.task_id);
      }
      if (filters.type) {
        dbQuery = dbQuery.eq('type', filters.type);
      }
      if (filters.is_archived !== undefined) {
        dbQuery = dbQuery.eq('is_archived', filters.is_archived);
      }
      if (filters.is_favorite !== undefined) {
        dbQuery = dbQuery.eq('is_favorite', filters.is_favorite);
      }
      if (filters.tags && filters.tags.length > 0) {
        dbQuery = dbQuery.contains('tags', filters.tags);
      }
      if (filters.search) {
        dbQuery = dbQuery.or(`title.ilike.%${filters.search}%,content.ilike.%${filters.search}%`);
      }

      // 分页和排序
      dbQuery = dbQuery
        .range(offset, offset + limit - 1)
        .order('updated_at', { ascending: false });

      const { data, error, count } = await dbQuery;

      if (error) {
        console.error('Error fetching notebooks:', error);
        return createErrorResponse(error.message, 500);
      }

      return createSuccessResponse({
        notebooks: data || [],
        pagination: {
          page,
          limit,
          total: count || 0,
          pages: Math.ceil((count || 0) / limit)
        }
      });
    } catch (error) {
      console.error('Unexpected error:', error);
      return createErrorResponse('获取笔记本列表失败', 500);
    }
  },
  {
    query: notebookQuerySchema
  }
);

// POST /api/notebooks - 创建新记事本
export const POST = withValidation(
  async (request: NextRequest, { body }: { body: any }) => {
    try {
      const supabase = await createClient();
      const { title, content, category, project_id, task_id, tags, is_template } = body;

      // 如果提供了 task_id，自动获取对应的 project_id
      let finalProjectId = project_id;
      if (task_id) {
        const { data: task } = await supabase
          .from('tasks')
          .select('project_id')
          .eq('id', task_id)
          .single();

        if (task?.project_id) {
          finalProjectId = task.project_id;
        }
      }

      // 创建记事本
      const { data, error } = await supabase
        .from('notebooks')
        .insert({
          title,
          content: content || '',
          category,
          project_id: finalProjectId,
          task_id,
          tags: tags || [],
          is_template
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating notebook:', error);
        return createErrorResponse(error.message, 500);
      }

      return createSuccessResponse(data, '笔记本创建成功', 201);
    } catch (error) {
      console.error('Unexpected error:', error);
      return createErrorResponse('创建笔记本失败', 500);
    }
  },
  {
    body: createNotebookSchema
  }
);