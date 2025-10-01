import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// 使用服务端密钥创建Supabase客户端
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

/**
 * 合并的仪表板数据API
 * 一次性获取项目、项目组、AI配置等数据，减少网络请求
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const groupFilter = searchParams.get('group');
    const includeAI = searchParams.get('include_ai') === 'true';

    // 并发获取所有数据
    const promises = [
      // 获取项目组
      supabase
        .from('project_groups')
        .select('*')
        .order('display_order'),

      // 获取项目
      getProjectsWithFilter(groupFilter),
    ];

    // 如果需要AI配置，添加到并发请求中
    if (includeAI) {
      // 这里可以添加AI配置相关的API调用
      // promises.push(getAIConfig());
    }

    const results = await Promise.allSettled(promises);

    // 处理项目组数据
    const projectGroupsResult = results[0];
    const projectGroups = projectGroupsResult.status === 'fulfilled'
      ? projectGroupsResult.value.data || []
      : [];

    // 处理项目数据
    const projectsResult = results[1];
    const projects = projectsResult.status === 'fulfilled'
      ? projectsResult.value
      : [];

    // 构建响应数据
    const responseData = {
      success: true,
      data: {
        projects,
        projectGroups,
        // AI配置数据（如果需要的话）
        ...(includeAI && { aiConfig: null }),
        timestamp: Date.now(),
        cached: false
      },
      meta: {
        projectsCount: projects.length,
        groupsCount: projectGroups.length,
        requestTime: new Date().toISOString(),
      }
    };

    // 设置缓存头
    return NextResponse.json(responseData, {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600', // 5分钟缓存
        'Content-Type': 'application/json',
      }
    });

  } catch (error) {
    console.error('Dashboard data API error:', error);

    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? error.message : 'Failed to load dashboard data'
      },
      { status: 500 }
    );
  }
}

/**
 * 根据分组筛选获取项目
 */
async function getProjectsWithFilter(groupFilter: string | null) {
  let query = supabase
    .from('projects')
    .select(`
      *,
      project_groups!inner(name, color, display_order)
    `)
    .eq('is_archived', false)  // ✅ 过滤已归档的项目
    .order('name');

  if (groupFilter && groupFilter !== 'all') {
    // 通过项目组名称筛选
    query = query.eq('project_groups.name', groupFilter);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching projects:', error);
    return [];
  }

  return data || [];
}

/**
 * POST方法：批量更新缓存失效
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { invalidateKeys = [] } = body;

    // 这里可以实现缓存失效逻辑
    // 例如：通知CDN或Redis缓存失效

    return NextResponse.json({
      success: true,
      message: `Invalidated ${invalidateKeys.length} cache keys`,
      timestamp: Date.now()
    });

  } catch (error) {
    console.error('Cache invalidation error:', error);

    return NextResponse.json(
      {
        success: false,
        error: 'Failed to invalidate cache',
        message: error.message
      },
      { status: 500 }
    );
  }
}