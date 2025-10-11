/**
 * 修复笔记本的 created_by 字段
 * 使用实际的 auth 用户 ID
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// 使用找到的用户 ID
const USER_ID = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'; // wangdong@51talk.com

async function main() {
  console.log('🔧 修复笔记本所有权...\n');
  console.log(`   使用用户 ID: ${USER_ID}`);
  console.log(`   用户邮箱: wangdong@51talk.com`);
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

  console.log(`📊 找到 ${notebooks.length} 个需要修复的笔记本:`);
  notebooks.slice(0, 5).forEach((nb, i) => {
    console.log(`   ${i + 1}. ${nb.title}`);
  });
  if (notebooks.length > 5) {
    console.log(`   ... 还有 ${notebooks.length - 5} 个`);
  }
  console.log('');

  // 更新所有笔记本的 created_by
  const { data: updated, error: updateError } = await supabase
    .from('notebooks')
    .update({ created_by: USER_ID })
    .is('created_by', null)
    .select('id');

  if (updateError) {
    console.error('❌ 更新失败:', updateError);
    return;
  }

  console.log(`✅ 成功更新 ${updated?.length || 0} 个笔记本`);

  // 验证更新
  const { data: remaining } = await supabase.from('notebooks').select('id').is('created_by', null);

  console.log(`\n📊 验证结果:`);
  console.log(`   剩余 NULL 的笔记本: ${remaining?.length || 0}`);

  // 统计该用户现在拥有多少笔记本
  const { data: userNotebooks } = await supabase
    .from('notebooks')
    .select('id, content_embedding_v4')
    .eq('created_by', USER_ID);

  console.log(`\n📊 用户笔记本统计:`);
  console.log(`   总数: ${userNotebooks?.length || 0}`);
  console.log(
    `   有 embedding: ${userNotebooks?.filter((n) => n.content_embedding_v4).length || 0}`
  );
}

main().catch(console.error);
