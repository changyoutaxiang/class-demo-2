/**
 * 测试推荐 API v2 - 查找有效用户的笔记本
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function main() {
  console.log('🔍 查找有 embedding 且有用户的笔记本...\n');

  // 查找有 embedding 和有效用户的笔记本
  const { data: notebook, error } = await supabase
    .from('notebooks')
    .select('id, title, created_by, content')
    .not('content_embedding_v4', 'is', null)
    .not('created_by', 'is', null) // 必须有用户
    .eq('is_archived', false)
    .eq('is_template', false)
    .limit(1)
    .single();

  if (error || !notebook) {
    console.error('❌ 没有找到符合条件的笔记本');
    console.error('   错误:', error);

    // 检查总共有多少笔记本
    const { data: allNotebooks } = await supabase
      .from('notebooks')
      .select('id, created_by, content_embedding_v4')
      .limit(5);

    console.log('\n📊 现有笔记本状态:');
    allNotebooks?.forEach((nb, i) => {
      console.log(`${i + 1}. ID: ${nb.id}`);
      console.log(`   用户: ${nb.created_by || 'NULL'}`);
      console.log(`   Embedding: ${nb.content_embedding_v4 ? '✓' : '✗'}`);
    });
    return;
  }

  console.log(`✅ 找到笔记本:`);
  console.log(`   ID: ${notebook.id}`);
  console.log(`   标题: ${notebook.title}`);
  console.log(`   用户: ${notebook.created_by}`);
  console.log(`   内容长度: ${notebook.content?.length || 0} 字符`);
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
      match_threshold: 0.3, // 降低阈值以获得更多结果
      match_count: 10,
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
      console.log(`   类型: ${rec.type || 'N/A'}`);
      console.log('');
    });
  } else {
    console.log('   ℹ️  没有找到相关笔记');
    console.log('   原因可能是:');
    console.log('   - 该用户只有这一个笔记本');
    console.log('   - 相似度低于阈值 (0.5)');
    console.log('   - 其他笔记本没有 embedding');
  }

  // 统计该用户的笔记本数量
  const { data: userNotebooks } = await supabase
    .from('notebooks')
    .select('id, content_embedding_v4')
    .eq('created_by', notebook.created_by)
    .eq('is_archived', false)
    .eq('is_template', false);

  console.log(`\n📊 该用户的笔记本统计:`);
  console.log(`   总数: ${userNotebooks?.length || 0}`);
  console.log(
    `   有 embedding: ${userNotebooks?.filter((n) => n.content_embedding_v4).length || 0}`
  );

  console.log('\n🎯 API 端点信息:');
  console.log(`   GET http://localhost:3004/api/ai/recommendations/notebooks/${notebook.id}`);
  console.log(`   参数: ?limit=5&threshold=0.5`);
}

main().catch(console.error);
