/**
 * 修复笔记本的 created_by 字段
 *
 * 问题: 所有笔记本的 created_by 都是 NULL
 * 解决: 从 auth.users 中找到用户，并更新笔记本
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function main() {
  console.log('🔍 查找系统用户...\n');

  // 查找第一个用户
  const { data: users, error: usersError } = await supabase
    .from('users')
    .select('id, email, full_name')
    .limit(1);

  if (usersError || !users || users.length === 0) {
    console.error('❌ 没有找到用户');
    return;
  }

  const user = users[0];
  console.log(`✅ 找到用户:`);
  console.log(`   ID: ${user.id}`);
  console.log(`   邮箱: ${user.email}`);
  console.log(`   名称: ${user.full_name || 'N/A'}`);
  console.log('');

  // 查找所有 created_by 为 NULL 的笔记本
  const { data: notebooks, error: notebooksError } = await supabase
    .from('notebooks')
    .select('id, title')
    .is('created_by', null);

  if (notebooksError) {
    console.error('❌ 查询笔记本失败:', notebooksError);
    return;
  }

  if (!notebooks || notebooks.length === 0) {
    console.log('✅ 所有笔记本都有正确的 created_by 字段');
    return;
  }

  console.log(`📊 找到 ${notebooks.length} 个需要修复的笔记本\n`);

  // 更新所有笔记本的 created_by
  const { error: updateError } = await supabase
    .from('notebooks')
    .update({ created_by: user.id })
    .is('created_by', null);

  if (updateError) {
    console.error('❌ 更新失败:', updateError);
    return;
  }

  console.log(`✅ 成功更新 ${notebooks.length} 个笔记本的 created_by 字段`);
  console.log(`   所有笔记本现在属于用户: ${user.email}`);

  // 验证更新
  const { data: remaining } = await supabase
    .from('notebooks')
    .select('id')
    .is('created_by', null);

  console.log(`\n📊 验证结果:`);
  console.log(`   剩余 NULL 的笔记本: ${remaining?.length || 0}`);
}

main().catch(console.error);
