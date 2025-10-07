#!/usr/bin/env tsx

/**
 * AI对话系统 API 测试脚本
 *
 * 测试所有API端点的功能：
 * 1. 创建对话
 * 2. 添加上下文（项目/任务）
 * 3. 发送消息
 * 4. 获取对话列表
 * 5. 获取对话历史
 */

import { createClient } from '@supabase/supabase-js';

// 环境变量
const API_BASE = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// 类型定义
interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
interface Conversation {
  id: string;
  title: string;
  user_id: string;
  created_at: string;
  updated_at: string;
}

interface Project {
  id: string;
  name: string;
  status: string;
  priority: string;
}

interface TestStats {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
}

// 测试统计
const stats: TestStats = {
  total: 0,
  passed: 0,
  failed: 0,
  skipped: 0,
};

// ANSI颜色代码
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function log(color: keyof typeof colors, emoji: string, message: string) {
  console.log(`${colors[color]}${emoji} ${message}${colors.reset}`);
}

function logSection(title: string) {
  console.log(`\n${'='.repeat(60)}`);
  log('cyan', '📋', title);
  console.log('='.repeat(60));
}

/**
 * 验证环境变量
 */
function validateEnvironment(): boolean {
  logSection('环境变量检查');

  const requiredEnvVars = {
    'NEXT_PUBLIC_SUPABASE_URL': SUPABASE_URL,
    'NEXT_PUBLIC_SUPABASE_ANON_KEY': SUPABASE_ANON_KEY,
  };

  const missing: string[] = [];

  for (const [key, value] of Object.entries(requiredEnvVars)) {
    if (!value) {
      missing.push(key);
      log('red', '❌', `缺少: ${key}`);
    } else {
      log('green', '✅', `${key}: 已配置`);
    }
  }

  if (missing.length > 0) {
    log('red', '❌', `缺少 ${missing.length} 个必需的环境变量`);
    log('yellow', '💡', '请确保 .env.local 文件存在并包含所有必需变量');
    return false;
  }

  log('green', '✅', '所有环境变量已配置');
  return true;
}

async function makeRequest<T = any>(
  endpoint: string,
  options?: RequestInit,
  timeout: number = 30000
): Promise<APIResponse<T>> {
  stats.total++;
  const startTime = Date.now();

  try {
    const url = `${API_BASE}${endpoint}`;
    log('blue', '🔵', `请求: ${options?.method || 'GET'} ${url}`);

    // 获取 Supabase session 中的认证token
    let authToken = '';
    let refreshToken = '';
    if (globalSupabaseClient) {
      const { data: { session } } = await globalSupabaseClient.auth.getSession();
      if (session) {
        authToken = session.access_token;
        refreshToken = session.refresh_token || '';
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options?.headers && typeof options.headers === 'object'
        ? Object.fromEntries(
            Object.entries(options.headers).filter(
              // eslint-disable-next-line @typescript-eslint/no-unused-vars
              ([_, value]) => typeof value === 'string'
            )
          )
        : {}),
    };

    // 添加认证头 - 同时使用Authorization、Refresh-Token和apikey
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }
    if (refreshToken) {
      headers['X-Refresh-Token'] = refreshToken;
    }
    headers['apikey'] = SUPABASE_ANON_KEY;

    // 添加超时控制
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const data = await response.json();
      const duration = Date.now() - startTime;

      if (!response.ok) {
        stats.failed++;
        log('red', '❌', `失败 (${response.status}) [${duration}ms]: ${data.error || '未知错误'}`);
        return { success: false, error: data.error || '未知错误' };
      }

      stats.passed++;
      log('green', '✅', `成功 (${response.status}) [${duration}ms]`);
      return { success: true, data };
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  } catch (error) {
    stats.failed++;
    const duration = Date.now() - startTime;

    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        log('red', '❌', `请求超时 (${timeout}ms)`);
        return { success: false, error: '请求超时' };
      }
      log('red', '❌', `异常 [${duration}ms]: ${error.message}`);
      if (error.stack) {
        console.error('错误堆栈:', error.stack);
      }
      return { success: false, error: error.message };
    }

    log('red', '❌', `异常 [${duration}ms]: 未知错误`);
    return { success: false, error: '未知错误' };
  }
}

// 全局 Supabase 客户端
let globalSupabaseClient: ReturnType<typeof createClient<any, any, any>> | null = null;

/**
 * 获取认证 session
 */
async function authenticateUser(): Promise<{
  supabase: ReturnType<typeof createClient<any, any, any>>;
  userId: string;
  session: any;
} | null> {
  logSection('用户认证');

  try {
    // 创建 Supabase 客户端
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      }
    });

    // 使用测试用户登录
    const email = process.env.TEST_USER_EMAIL || 'test@test.com';
    const password = process.env.TEST_USER_PASSWORD || 'test123456';

    log('blue', '🔑', `尝试登录: ${email}`);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      log('yellow', '⚠️', `认证失败: ${error.message}`);
      log('yellow', '💡', '提示: 请在 .env.local 中设置 TEST_USER_EMAIL 和 TEST_USER_PASSWORD');
      log('yellow', '💡', '或者在 Supabase 中创建测试用户: test@test.com / test123456');
      return null;
    }

    if (data.session) {
      log('green', '✅', `认证成功 (用户ID: ${data.user.id})`);
      log('blue', '🔐', `Access Token: ${data.session.access_token.substring(0, 20)}...`);
      log('blue', '🔐', `Refresh Token: ${data.session.refresh_token.substring(0, 20)}...`);

      return {
        supabase,
        userId: data.user.id,
        session: data.session,
      };
    }

    log('yellow', '⚠️', '未获取到 session');
    return null;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '未知错误';
    log('yellow', '⚠️', `认证异常: ${errorMessage}`);
    if (error instanceof Error && error.stack) {
      console.error('错误堆栈:', error.stack);
    }
    return null;
  }
}

async function testConversationAPI() {
  logSection('开始 API 测试');

  // 用户认证
  const authResult = await authenticateUser();

  if (!authResult) {
    log('red', '❌', '无法认证用户，测试终止');
    log('yellow', '💡', '请确保已创建测试用户或在 .env.local 中配置正确的测试账号');
    return;
  }

  // 设置全局 Supabase 客户端
  globalSupabaseClient = authResult.supabase;

  let conversationId: string | null = null;
  let projectId: string | null = null;

  // ========== 测试 1: 获取现有项目（用于上下文） ==========
  logSection('测试 1: 获取现有项目列表');
  const projectsResult = await makeRequest<{ projects: Project[] }>('/api/projects');

  if (projectsResult.success && projectsResult.data?.projects && projectsResult.data.projects.length > 0) {
    const projects = projectsResult.data.projects;
    projectId = projects[0].id;
    const projectName = projects[0].name;
    log('blue', '📊', `总共找到 ${projects.length} 个项目`);
    log('cyan', '💡', `将使用项目: ${projectName} (ID: ${projectId.substring(0, 8)}...)`);
  } else {
    log('yellow', '⚠️', '没有找到项目，将跳过添加上下文测试');
  }

  // ========== 测试 2: 创建对话 ==========
  logSection('测试 2: 创建新对话');
  const createResult = await makeRequest('/api/ai/conversations', {
    method: 'POST',
    body: JSON.stringify({
      title: `测试对话 - ${new Date().toLocaleString('zh-CN')}`,
    }),
  });

  if (!createResult.success || !createResult.data?.conversation?.id) {
    log('red', '❌', '创建对话失败，终止测试');
    return;
  }

  conversationId = createResult.data.conversation.id;
  if (conversationId) {
    log('cyan', '💡', `对话ID: ${conversationId.substring(0, 8)}...`);
  }

  // ========== 测试 3: 添加项目上下文（如果有项目） ==========
  if (projectId && conversationId) {
    logSection('测试 3: 添加项目上下文');
    await makeRequest(`/api/ai/conversations/${conversationId}/contexts`, {
      method: 'POST',
      body: JSON.stringify({
        contextType: 'project',
        contextId: projectId,
      }),
    });
  }

  // ========== 测试 4: 获取上下文列表 ==========
  if (conversationId) {
    logSection('测试 4: 获取上下文列表');
    await makeRequest(`/api/ai/conversations/${conversationId}/contexts`);
  }

  // ========== 测试 5: 发送消息（非流式） ==========
  if (conversationId) {
    logSection('测试 5: 发送消息（非流式）');
    log('yellow', '⏳', 'AI生成回复中，可能需要10-30秒...');
    const messageResult = await makeRequest(`/api/ai/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        message: '你好！请简单介绍一下这个项目的情况。',
        stream: false,
      }),
    });
    if (messageResult.success && messageResult.data?.message) {
      const aiReply = messageResult.data.message.content || messageResult.data.message;
      const preview = typeof aiReply === 'string' ? aiReply.substring(0, 100) : JSON.stringify(aiReply).substring(0, 100);
      log('cyan', '🤖', `AI回复预览: ${preview}...`);
    }
  }

  // ========== 测试 6: 获取对话历史 ==========
  if (conversationId) {
    logSection('测试 6: 获取对话历史');
    const historyResult = await makeRequest(`/api/ai/conversations/${conversationId}/messages`);
    if (historyResult.success && historyResult.data?.messages) {
      log('cyan', '💬', `获取到 ${historyResult.data.messages.length} 条消息`);
    }
  }

  // ========== 测试 7: 获取对话列表 ==========
  logSection('测试 7: 获取对话列表');
  const listResult = await makeRequest('/api/ai/conversations');
  if (listResult.success && listResult.data?.conversations) {
    log('cyan', '📋', `获取到 ${listResult.data.conversations.length} 个对话`);
  }

  // ========== 测试 8: 更新对话标题 ==========
  if (conversationId) {
    logSection('测试 8: 更新对话标题');
    await makeRequest(`/api/ai/conversations/${conversationId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: '已更新的测试对话',
      }),
    });
  }

  // ========== 测试总结 ==========
  logSection('测试统计');
  console.log(`总计: ${stats.total} 个请求`);
  log('green', '✅', `通过: ${stats.passed}`);
  log('red', '❌', `失败: ${stats.failed}`);
  log('yellow', '⚠️', `跳过: ${stats.skipped}`);

  const successRate = stats.total > 0 ? ((stats.passed / stats.total) * 100).toFixed(1) : '0';
  log('cyan', '📊', `成功率: ${successRate}%`);

  logSection('测试完成');
  log('green', '🎉', '所有测试已执行完毕！');

  if (conversationId) {
    log('cyan', '💡', `测试对话ID: ${conversationId}`);
    log('cyan', '💡', `你可以在浏览器中访问对话: http://localhost:3000/ai?conversation=${conversationId}`);
  }

  // 如果有失败的测试，返回错误码
  if (stats.failed > 0) {
    process.exit(1);
  }
}

// 运行测试
(async () => {
  // 1. 验证环境变量
  if (!validateEnvironment()) {
    process.exit(1);
  }

  // 2. 执行测试
  try {
    await testConversationAPI();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '未知错误';
    log('red', '💥', `测试异常: ${errorMessage}`);
    process.exit(1);
  }
})();
