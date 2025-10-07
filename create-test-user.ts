#!/usr/bin/env tsx

/**
 * 创建测试用户脚本
 * 用于在 Supabase 中创建测试用户账号
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(color: keyof typeof colors, emoji: string, message: string) {
  console.log(`${colors[color]}${emoji} ${message}${colors.reset}`);
}

async function createTestUser() {
  console.log('\n' + '='.repeat(60));
  log('cyan', '👤', '创建测试用户');
  console.log('='.repeat(60));

  // 验证环境变量
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    log('red', '❌', '缺少必要的环境变量');
    log('yellow', '💡', '请确保 .env.local 中配置了:');
    log('yellow', '💡', '  - NEXT_PUBLIC_SUPABASE_URL');
    log('yellow', '💡', '  - SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }

  try {
    // 使用 Service Role Key 创建管理员客户端
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    const email = process.env.TEST_USER_EMAIL || 'test@test.com';
    const password = process.env.TEST_USER_PASSWORD || 'test123456';

    log('blue', '📝', `测试用户邮箱: ${email}`);
    log('blue', '📝', `测试用户密码: ${password}`);

    // 先尝试登录，检查用户是否已存在
    log('blue', '🔍', '检查用户是否已存在...');

    const supabaseClient = createClient(SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { data: existingData, error: loginError } = await supabaseClient.auth.signInWithPassword({
      email,
      password,
    });

    if (existingData?.user) {
      log('green', '✅', '测试用户已存在！');
      log('cyan', '💡', `用户 ID: ${existingData.user.id}`);
      log('cyan', '💡', `可以直接使用: ${email} / ${password}`);
      return;
    }

    // 用户不存在，创建新用户
    log('blue', '➕', '创建新用户...');

    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // 自动确认邮箱
    });

    if (error) {
      log('red', '❌', `创建失败: ${error.message}`);
      process.exit(1);
    }

    log('green', '✅', '测试用户创建成功！');
    log('cyan', '💡', `用户 ID: ${data.user.id}`);
    log('cyan', '💡', `用户邮箱: ${email}`);
    log('cyan', '💡', `用户密码: ${password}`);

    console.log('\n' + '='.repeat(60));
    log('green', '🎉', '现在可以运行测试了！');
    log('cyan', '💡', '运行命令: npm run test:ai-api');
    console.log('='.repeat(60) + '\n');

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '未知错误';
    log('red', '❌', `异常: ${errorMessage}`);
    process.exit(1);
  }
}

createTestUser();
