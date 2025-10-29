import { logger } from '@/lib/utils/logger';
/**
 * Day 12: Notebooks API 优化版本
 * 基于 Day 11 Projects API 优化模式
 *
 * 优化内容:
 * 1. 使用 PostgreSQL 索引优化查询性能
 * 2. 实现请求级缓存机制
 * 3. 改进错误处理和日志记录
 * 4. 增强类型安全
 * 5. 优化数据库查询（减少 JOIN）
 */

import { NextRequest } from 'next/server';
import { getErrorMessage} from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import { NotebookFilters } from '@/types/notebook';
import { createNotebookSchema, notebookQuerySchema } from '@/lib/validations/api';
import { withValidation, createSuccessResponse, createErrorResponse } from '@/lib/validations/middleware';

// =====================================================
// 请求级缓存
// =====================================================
const REQUEST_CACHE = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5分钟缓存

/**
 * 生成缓存键
 */
function getCacheKey(userId: string, filters: NotebookFilters, page: number, limit: number): string {
  return `notebooks:${userId}:${JSON.stringify(filters)}:${page}:${limit}`;
}

/**
 * 清理过期缓存
 */
function cleanupExpiredCache() {
  const now = Date.now();
  for (const [key, value] of REQUEST_CACHE.entries()) {
    if (now - value.timestamp > CACHE_TTL) {
      REQUEST_CACHE.delete(key);
    }
  }
}

/**
 * 获取缓存数据
 */
function getCache(key: string) {
  const cached = REQUEST_CACHE.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  return null;
}

/**
 * 设置缓存数据
 */
function setCache(key: string, data: any) {
  cleanupExpiredCache();
  REQUEST_CACHE.set(key, { data, timestamp: Date.now() });
}

// =====================================================
// GET /api/notebooks - 获取记事本列表（优化版）
// =====================================================
export const GET = withValidation(
  async (request: NextRequest, { query }: { query?: any }) => {
    const startTime = performance.now();

    try {
      const supabase = await createClient();

      // 1. 获取并验证用户身份
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return createErrorResponse('未授权', 401);
      }

      // 2. 解析查询参数
      const {
        project_id,
        task_id,
        type,
        tags,
        is_archived = false,
        is_favorite,
        search,
        page = 1,
        limit = 20,
      } = query || {};

      const offset = (page - 1) * limit;

      // 3. 构建过滤参数
      const filters: NotebookFilters = {
        project_id: project_id || undefined,
        task_id: task_id || undefined,
        type: type || undefined,
        tags: tags?.split(',').filter(Boolean),
        is_archived,
        is_favorite,
        search: search || undefined,
      };

      // 4. 检查缓存
      const cacheKey = getCacheKey(user.id, filters, page, limit);
      const cachedData = getCache(cacheKey);
      if (cachedData) {
        logger.info(
          `✅ Cache hit for notebooks list (user: ${user.id}, ${performance.now() - startTime}ms)`,
        );
        return createSuccessResponse(cachedData);
      }

      // 5. 构建优化的数据库查询
      // 使用索引友好的查询顺序：created_by → 其他过滤条件 → 排序
      let dbQuery = supabase
        .from('notebooks')
        .select(`
          id,
          title,
          content,
          type,
          category,
          project_id,
          task_id,
          tags,
          is_template,
          is_archived,
          is_favorite,
          version,
          created_at,
          updated_at,
          created_by
        `, { count: 'exact' })
        .eq('created_by', user.id); // 优先使用 created_by 索引

      // 6. 应用过滤器（按索引优先级排序）
      if (filters.is_archived !== undefined) {
        dbQuery = dbQuery.eq('is_archived', filters.is_archived);
      }

      if (filters.project_id) {
        dbQuery = dbQuery.eq('project_id', filters.project_id);
      }

      if (filters.task_id) {
        dbQuery = dbQuery.eq('task_id', filters.task_id);
      }

      if (filters.type) {
        dbQuery = dbQuery.eq('type', filters.type);
      }

      if (filters.is_favorite !== undefined) {
        dbQuery = dbQuery.eq('is_favorite', filters.is_favorite);
      }

      if (filters.tags && filters.tags.length > 0) {
        // 使用 GIN 索引优化的 contains 查询
        dbQuery = dbQuery.contains('tags', filters.tags);
      }

      if (filters.search) {
        // 使用 GIN 索引优化的全文搜索
        dbQuery = dbQuery.or(`title.ilike.%${filters.search}%,content.ilike.%${filters.search}%`);
      }

      // 7. 分页和排序（使用索引）
      dbQuery = dbQuery
        .range(offset, offset + limit - 1)
        .order('updated_at', { ascending: false });

      // 8. 执行查询
      const { data: notebooks, error, count } = await dbQuery;

      if (error) {
        logger.error('❌ Error fetching notebooks:', {
          user_id: user.id,
          filters,
          error: getErrorMessage(error),
          code: (error as any).code,
        });
        return createErrorResponse(error.message, 500);
      }

      // 9. 如果需要关联数据，使用批量查询而不是 JOIN
      let enrichedNotebooks = notebooks || [];

      if (notebooks && notebooks.length > 0) {
        const projectIds = [...new Set(notebooks.map(n => n.project_id).filter(Boolean))];
        const taskIds = [...new Set(notebooks.map(n => n.task_id).filter(Boolean))];

        // 批量获取项目信息
        let projects: any[] = [];
        if (projectIds.length > 0) {
          const { data: projectData } = await supabase
            .from('projects')
            .select('id, name')
            .in('id', projectIds);
          projects = projectData || [];
        }

        // 批量获取任务信息
        let tasks: any[] = [];
        if (taskIds.length > 0) {
          const { data: taskData } = await supabase
            .from('tasks')
            .select('id, name, project_id')
            .in('id', taskIds);
          tasks = taskData || [];
        }

        // 构建查找映射
        const projectMap = new Map(projects.map(p => [p.id, p]));
        const taskMap = new Map(tasks.map(t => [t.id, t]));

        // 关联数据
        enrichedNotebooks = notebooks.map(notebook => ({
          ...notebook,
          project: notebook.project_id ? projectMap.get(notebook.project_id) || null : null,
          task: notebook.task_id ? taskMap.get(notebook.task_id) || null : null,
        }));
      }

      // 10. 构建响应数据
      const responseData = {
        notebooks: enrichedNotebooks,
        pagination: {
          page,
          limit,
          total: count || 0,
          pages: Math.ceil((count || 0) / limit),
        },
      };

      // 11. 缓存结果
      setCache(cacheKey, responseData);

      const endTime = performance.now();
      logger.info(`✅ Fetched notebooks list (user: ${user.id}, ${endTime - startTime}ms)`);

      return createSuccessResponse(responseData);
    } catch (error) {
      logger.error('❌ Unexpected error in GET /api/notebooks:', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      return createErrorResponse('获取笔记本列表失败', 500);
    }
  },
  {
    query: notebookQuerySchema,
  }
);

// =====================================================
// POST /api/notebooks - 创建新记事本（优化版）
// =====================================================
export const POST = withValidation(
  async (request: NextRequest, { body }: { body?: any }) => {
    const startTime = performance.now();

    try {
      const supabase = await createClient();

      // 1. 获取并验证用户身份
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return createErrorResponse('未授权', 401);
      }

      // 2. 解析请求体
      const { title, content, type, category, project_id, task_id, tags, is_template } = body || {};

      // 3. 构建插入数据
      const insertData: any = {
        title,
        content: content || '',
        type,
        category,
        tags: tags || [],
        is_template: is_template || false,
        created_by: user.id, // 显式设置 created_by
      };

      // 4. 处理互斥的外键关系
      if (task_id) {
        insertData.task_id = task_id;
      } else if (project_id) {
        insertData.project_id = project_id;
      }

      // 5. 创建记事本
      const { data, error } = await supabase
        .from('notebooks')
        .insert(insertData)
        .select()
        .single();

      if (error) {
        logger.error('❌ Error creating notebook:', {
          user_id: user.id,
          error: getErrorMessage(error),
          code: (error as any).code,
        });
        return createErrorResponse(error.message, 500);
      }

      // 6. 清除相关缓存
      for (const key of REQUEST_CACHE.keys()) {
        if (key.startsWith(`notebooks:${user.id}:`)) {
          REQUEST_CACHE.delete(key);
        }
      }

      const endTime = performance.now();
      logger.info(
        `✅ Created notebook (user: ${user.id}, notebook: ${data.id}, ${endTime - startTime}ms)`,
      );

      return createSuccessResponse(data, '笔记本创建成功', 201);
    } catch (error) {
      logger.error('❌ Unexpected error in POST /api/notebooks:', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      return createErrorResponse('创建笔记本失败', 500);
    }
  },
  {
    body: createNotebookSchema,
  }
);
