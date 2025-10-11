/**
 * 测试推荐 API
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function main() {
  console.log('🔍 查找有 embedding 的笔记本...\n');

  // 查找第一个有 embedding 的笔记本
  const { data: notebook, error } = await supabase
    .from('notebooks')
    .select('id, title, created_by')
    .not('content_embedding_v4', 'is', null)
    .eq('is_archived', false)
    .eq('is_template', false)
    .limit(1)
    .single();

  if (error || !notebook) {
    console.error('❌ 没有找到有 embedding 的笔记本');
    return;
  }

  console.log(`✅ 找到笔记本:`);
  console.log(`   ID: ${notebook.id}`);
  console.log(`   标题: ${notebook.title}`);
  console.log(`   用户: ${notebook.created_by}`);
  console.log('');

  // 测试推荐 API（直接调用数据库函数）
  console.log('📊 测试推荐功能...\n');

  const { data: embedding } = await supabase
    .from('notebooks')
    .select('content_embedding_v4')
    .eq('id', notebook.id)
    .single();

  if (!embedding?.content_embedding_v4) {
    console.error('❌ Embedding 数据为空');
    return;
  }

  const { data: recommendations, error: recError } = await supabase.rpc(
    'search_related_notebooks_v4',
    {
      query_embedding: embedding.content_embedding_v4,
      user_id: notebook.created_by,
      match_threshold: 0.6,
      match_count: 5,
      exclude_notebook_id: notebook.id,
      filter_category: null,
    }
  );

  if (recError) {
    console.error('❌ 推荐查询失败:', recError);
    return;
  }

  console.log(`✅ 找到 ${recommendations?.length || 0} 个相关笔记:\n`);

  if (recommendations && recommendations.length > 0) {
    recommendations.forEach((rec: any, index: number) => {
      console.log(`${index + 1}. ${rec.title}`);
      console.log(`   相似度: ${(parseFloat(rec.similarity) * 100).toFixed(1)}%`);
      console.log(`   ID: ${rec.id}`);
      console.log('');
    });
  }

  console.log('\n🎯 API 端点信息:');
  console.log(`   GET http://localhost:3004/api/ai/recommendations/notebooks/${notebook.id}`);
  console.log(`   参数: ?limit=5&threshold=0.6`);
}

main().catch(console.error);
