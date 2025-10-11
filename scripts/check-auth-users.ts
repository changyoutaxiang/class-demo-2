/**
 * 检查 auth.users 表
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function main() {
  console.log('🔍 检查认证用户...\n');

  // 直接查询 auth schema (使用 service role key)
  const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers();

  if (authError) {
    console.error('❌ 查询 auth.users 失败:', authError);
    return;
  }

  console.log(`📊 Auth Users 统计:`);
  console.log(`   总数: ${authUsers.users.length}`);
  console.log('');

  if (authUsers.users.length > 0) {
    console.log('👥 用户列表:');
    authUsers.users.forEach((user, index) => {
      console.log(`\n${index + 1}. ${user.email || 'No email'}`);
      console.log(`   ID: ${user.id}`);
      console.log(`   创建时间: ${user.created_at}`);
      console.log(`   最后登录: ${user.last_sign_in_at || 'Never'}`);
    });
  }

  // 同时检查 public.users 表
  const { data: publicUsers, error: publicError } = await supabase
    .from('users')
    .select('id, email, full_name')
    .limit(10);

  console.log(`\n📊 Public Users 统计:`);
  console.log(`   总数: ${publicUsers?.length || 0}`);

  if (publicError) {
    console.error('   错误:', publicError);
  }
}

main().catch(console.error);
