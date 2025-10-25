import { NextRequest} from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { NotebookFilters, NotebookType } from '@/types/notebook';
import { createNotebookSchema, notebookQuerySchema } from '@/lib/validations/api';
import { withValidation, createSuccessResponse, createErrorResponse } from '@/lib/validations/middleware';
import { insertEmbeddingJob, buildEntityContent, getPriorityByOperation } from '@/lib/services/embedding-queue';

// 🚀 性能优化: 定义基础字段列表（不包含大字段）
const BASE_NOTEBOOK_FIELDS = [
  'id',
  'title',
  'type',
  'tags',
  'category',
  'project_id',
  'task_id',
  'is_favorite',
  'is_archived',
  'is_template',
  'created_at',
  'updated_at',
  'created_by',
  'ai_summary',
  'ai_keywords',
  'ai_quality_score',
  'ai_metadata',
  'last_ai_analysis_at',
] as const;

// GET /api/notebooks - 获取记事本列表
export const GET = withValidation(
  async (request: NextRequest, { query }: { query?: any }) => {
    try {
      const supabase = await createClient();
      const { project_id, task_id, type, tags, is_archived, is_favorite, search, page, limit, include_content } = query || {};
      const offset = (page - 1) * limit;

      // 解析过滤参数
      const filters: NotebookFilters = {
        project_id: project_id || undefined,
        task_id: task_id || undefined,
        type: type as NotebookType | undefined,
        tags: tags?.split(',').filter(Boolean),
        is_archived: is_archived,
        is_favorite: is_favorite,
        search: search || undefined,
      };

      // 🚀 性能优化: 智能决定是否包含 content 字段
      const shouldIncludeContent = include_content === 'true' || include_content === true;

      // 🔧 修复: 搜索时强制包含 content，以便返回匹配片段
      const needsContentForSearch = !!filters.search;
      const actuallyIncludeContent = shouldIncludeContent || needsContentForSearch;

      // 构建字段列表（使用常量）- 修复类型安全问题
      const fields = actuallyIncludeContent
        ? [...BASE_NOTEBOOK_FIELDS, 'content'].join(',')
        : BASE_NOTEBOOK_FIELDS.join(',');

      // 构建查询
      let dbQuery = supabase.from('notebooks').select(`
        ${fields},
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

      // 🆕 性能监控日志（仅开发环境）
      if (process.env.NODE_ENV === 'development') {
        const recordCount = data?.length || 0;
        // 使用估算而非完整序列化，避免性能开销
        const estimatedSize = actuallyIncludeContent
          ? recordCount * 5 // 假设每条记录约 5KB（包含 content）
          : recordCount * 0.5; // 假设每条记录约 0.5KB（不含 content）

        console.log('[Notebooks API] Performance metrics:', {
          recordCount,
          includesContent: actuallyIncludeContent,
          forcedBySearch: needsContentForSearch,
          estimatedDataSize: `~${estimatedSize.toFixed(2)} KB`,
          optimizationSavings: actuallyIncludeContent ? '0%' : `~${((1 - 0.5 / 5) * 100).toFixed(0)}%`,
        });
      }

      return createSuccessResponse({
        notebooks: data || [],
        pagination: {
          page,
          limit,
          total: count || 0,
          pages: Math.ceil((count || 0) / limit)
        },
        // 🆕 添加元数据标识，帮助前端判断数据结构
        meta: {
          includesContent: actuallyIncludeContent,
          appliedFilters: {
            search: !!filters.search,
            projectId: !!filters.project_id,
            taskId: !!filters.task_id,
            isArchived: filters.is_archived,
            isFavorite: filters.is_favorite,
          }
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
  async (request: NextRequest, { body }: { body?: any }) => {
    try {
      const supabase = await createClient();
      const { title, content, type, category, project_id, task_id, tags, is_template } = body || {};

      // 根据数据库约束，project_id和task_id只能有一个
      // 如果提供了task_id，就不设置project_id
      const insertData: any = {
        title,
        content: content || '',
        type,
        category,
        tags: tags || [],
        is_template
      };

      if (task_id) {
        // 如果有task_id，只设置task_id
        insertData.task_id = task_id;
      } else if (project_id) {
        // 否则如果有project_id，只设置project_id
        insertData.project_id = project_id;
      }

      // 获取当前用户
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        return createErrorResponse('用户未认证', 401);
      }

      // 创建记事本
      const { data, error } = await supabase
        .from('notebooks')
        .insert(insertData)
        .select()
        .single();

      if (error) {
        console.error('Error creating notebook:', error);
        return createErrorResponse(error.message, 500);
      }

      // 异步入队向量生成任务 (不阻塞响应)
      insertEmbeddingJob({
        entityType: 'notebook',
        entityId: data.id,
        content: buildEntityContent('notebook', data),
        priority: getPriorityByOperation('create'),
        userId: user.id,
      }).catch(err => {
        console.error('[Notebooks API] 入队失败:', err);
        // 不影响主业务流程,仅记录错误
      });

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