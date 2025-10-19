/**
 * 修复历史数据中的空 created_by 字段
 *
 * 问题: 某些历史笔记本的 created_by 为 null
 * 解决: 使用数据库中的第一个用户 ID 或指定用户 ID 填充
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ 缺少必要的环境变量');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

async function fixNullCreatedBy() {
  console.log('╔════════════════════════════════════════════════╗');
  console.log('║  修复空 created_by 字段                       ║');
  console.log('╚════════════════════════════════════════════════╝\n');

  // 1. 查找所有 created_by 为 null 的笔记本
  console.log('🔍 步骤 1: 查找空 created_by 的笔记本...');
  const { data: nullNotebooks, error: queryError } = await supabase
    .from('notebooks')
    .select('id, title, created_by')
    .is('created_by', null);

  if (queryError) {
    console.error('❌ 查询失败:', queryError.message);
    process.exit(1);
  }

  if (!nullNotebooks || nullNotebooks.length === 0) {
    console.log('✅ 没有需要修复的数据');
    return;
  }

  console.log(`⚠️  发现 ${nullNotebooks.length} 个空 created_by 的笔记本:`);
  nullNotebooks.forEach((nb, index) => {
    console.log(`   ${index + 1}. ${nb.id.slice(0, 8)}: ${nb.title}`);
  });

  // 2. 获取默认用户 ID（从现有数据中推断）
  console.log('\n👤 步骤 2: 获取默认用户 ID...');

  // 方法 1: 从已有 created_by 的笔记本获取用户 ID
  const { data: validNotebook, error: userError } = await supabase
    .from('notebooks')
    .select('created_by')
    .not('created_by', 'is', null)
    .limit(1)
    .single();

  if (userError || !validNotebook || !validNotebook.created_by) {
    console.error('❌ 无法获取用户 ID:', userError?.message);
    console.log('\n💡 备选方案 1: 使用 Supabase Auth 获取当前用户:');
    console.log('   const { data: { user } } = await supabase.auth.getUser()');
    console.log('\n💡 备选方案 2: 手动执行以下 SQL:');
    console.log(
      "   UPDATE notebooks SET created_by = '<你的用户ID>' WHERE created_by IS NULL;"
    );
    process.exit(1);
  }

  const defaultUserId = validNotebook.created_by;
  console.log(`✅ 将使用用户 ID: ${defaultUserId.slice(0, 8)}...`);

  // 3. 批量更新
  console.log('\n📝 步骤 3: 批量更新 created_by 字段...');
  const { error: updateError } = await supabase
    .from('notebooks')
    .update({ created_by: defaultUserId })
    .is('created_by', null);

  if (updateError) {
    console.error('❌ 更新失败:', updateError.message);
    process.exit(1);
  }

  console.log(`✅ 成功更新 ${nullNotebooks.length} 条记录`);

  // 4. 验证修复结果
  console.log('\n🔍 步骤 4: 验证修复结果...');
  const { data: remaining, error: verifyError } = await supabase
    .from('notebooks')
    .select('id')
    .is('created_by', null);

  if (verifyError) {
    console.error('❌ 验证失败:', verifyError.message);
    return;
  }

  if (!remaining || remaining.length === 0) {
    console.log('✅ 所有记录已修复!');
  } else {
    console.log(`⚠️  仍有 ${remaining.length} 条记录未修复`);
  }

  console.log('\n╔════════════════════════════════════════════════╗');
  console.log('║  修复完成                                      ║');
  console.log('╚════════════════════════════════════════════════╝');
}

fixNullCreatedBy().catch((error) => {
  console.error('❌ 脚本执行失败:', error);
  process.exit(1);
});
