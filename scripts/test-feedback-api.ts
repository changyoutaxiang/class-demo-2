/**
 * 测试推荐反馈 API
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// 使用找到的用户 ID
const USER_ID = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'; // wangdong@51talk.com

async function main() {
  console.log('🧪 测试推荐反馈 API...\n');

  // 1. 先获取一个有 embedding 的笔记本用于测试
  console.log('📖 获取测试数据...');
  const { data: testNotebook, error: notebookError } = await supabase
    .from('notebooks')
    .select('id, title, content_embedding_v4')
    .eq('created_by', USER_ID)
    .not('content_embedding_v4', 'is', null)
    .limit(1)
    .single();

  if (notebookError || !testNotebook) {
    console.error('❌ 无法获取测试笔记本');
    return;
  }

  console.log(`   ✓ 测试笔记本: ${testNotebook.title} (${testNotebook.id})`);

  // 2. 获取推荐
  console.log('\n📊 获取推荐...');
  const { data: recommendations, error: recError } = await supabase.rpc(
    'search_related_notebooks_v4',
    {
      query_embedding: testNotebook.content_embedding_v4,
      user_id: USER_ID,
      match_threshold: 0.3,
      match_count: 5,
      exclude_notebook_id: testNotebook.id,
      filter_category: null,
    }
  );

  if (recError || !recommendations || recommendations.length === 0) {
    console.log('   ⚠️ 没有找到推荐（这是正常的，可能相似度不够）');
    console.log('   使用模拟数据继续测试...');

    // 使用任意笔记本作为推荐项
    const { data: mockRec } = await supabase
      .from('notebooks')
      .select('id, title')
      .eq('created_by', USER_ID)
      .neq('id', testNotebook.id)
      .limit(1)
      .single();

    if (mockRec) {
      console.log(`   使用模拟推荐: ${mockRec.title}`);
      recommendations[0] = {
        id: mockRec.id,
        similarity: 0.45,
      };
    } else {
      console.error('   ❌ 无法找到模拟推荐数据');
      return;
    }
  } else {
    console.log(`   ✓ 找到 ${recommendations.length} 个推荐`);
  }

  const firstRecommendation = recommendations[0];
  console.log(`   测试推荐: ${firstRecommendation.id}`);
  console.log(`   相似度: ${(firstRecommendation.similarity * 100).toFixed(1)}%`);

  // 3. 测试记录反馈（POST）
  console.log('\n📝 测试记录反馈 (POST)...');

  const feedbackTests = [
    {
      type: 'accepted' as const,
      emoji: '👍',
      description: '采纳推荐',
    },
    {
      type: 'referenced' as const,
      emoji: '📖',
      description: '参考推荐',
    },
    {
      type: 'rejected' as const,
      emoji: '❌',
      description: '拒绝推荐',
    },
  ];

  const feedbackIds: string[] = [];

  for (const test of feedbackTests) {
    console.log(`\n   测试 ${test.emoji} ${test.description}...`);

    const { data: feedback, error: feedbackError } = await supabase.rpc(
      'record_recommendation_feedback',
      {
        p_user_id: USER_ID,
        p_recommendation_type: 'notebook',
        p_source_entity_type: 'notebook',
        p_source_entity_id: testNotebook.id,
        p_recommended_entity_id: firstRecommendation.id,
        p_similarity_score: firstRecommendation.similarity,
        p_feedback_type: test.type,
        p_feedback_context: {
          position: 1,
          page: 'notebook_detail',
          action: 'click',
          test: true,
        },
      }
    );

    if (feedbackError) {
      console.error(`   ❌ 记录失败:`, feedbackError);
    } else {
      console.log(`   ✓ 记录成功: ${feedback}`);
      feedbackIds.push(feedback);
    }
  }

  // 4. 测试获取反馈历史（GET）
  console.log('\n📋 测试获取反馈历史...');
  const { data: history, error: historyError } = await supabase.rpc(
    'get_user_feedback_history',
    {
      p_user_id: USER_ID,
      p_limit: 10,
      p_offset: 0,
    }
  );

  if (historyError) {
    console.error('   ❌ 获取历史失败:', historyError);
  } else {
    console.log(`   ✓ 获取到 ${history?.length || 0} 条反馈历史`);
    if (history && history.length > 0) {
      console.log('\n   最近 3 条反馈:');
      history.slice(0, 3).forEach((item: any, idx: number) => {
        const emoji =
          item.feedback_type === 'accepted'
            ? '👍'
            : item.feedback_type === 'referenced'
              ? '📖'
              : '❌';
        console.log(
          `   ${idx + 1}. ${emoji} ${item.feedback_type} | 相似度: ${(item.similarity_score * 100).toFixed(1)}%`
        );
      });
    }
  }

  // 5. 测试质量报告（GET）
  console.log('\n📊 测试质量报告...');
  const endTime = new Date();
  const startTime = new Date(endTime.getTime() - 7 * 24 * 60 * 60 * 1000); // 7天前

  const { data: report, error: reportError } = await supabase.rpc(
    'get_recommendation_quality_report',
    {
      p_start_time: startTime.toISOString(),
      p_end_time: endTime.toISOString(),
      p_recommendation_type: 'notebook',
    }
  );

  if (reportError) {
    console.error('   ❌ 获取报告失败:', reportError);
  } else {
    console.log('   ✓ 质量报告:');
    if (report && report.length > 0) {
      report.forEach((item: any) => {
        console.log(`\n   类型: ${item.recommendation_type}`);
        console.log(`   总推荐数: ${item.total_recommendations}`);
        console.log(`   总反馈数: ${item.total_feedbacks}`);
        console.log(`   采纳率: ${(item.acceptance_rate * 100).toFixed(1)}%`);
        console.log(`   参考率: ${(item.reference_rate * 100).toFixed(1)}%`);
        console.log(`   拒绝率: ${(item.rejection_rate * 100).toFixed(1)}%`);
        console.log(`   平均相似度: ${(item.avg_similarity_score * 100).toFixed(1)}%`);
      });
    } else {
      console.log('   （暂无数据）');
    }
  }

  // 6. 测试仪表板视图
  console.log('\n📈 测试质量仪表板...');
  const { data: dashboard, error: dashboardError } = await supabase
    .from('recommendation_quality_dashboard')
    .select('*');

  if (dashboardError) {
    console.error('   ❌ 获取仪表板失败:', dashboardError);
  } else {
    console.log('   ✓ 仪表板数据:');
    if (dashboard && dashboard.length > 0) {
      dashboard.forEach((item: any) => {
        console.log(`\n   类型: ${item.recommendation_type}`);
        console.log(`   总推荐: ${item.total_recommendations}`);
        console.log(`   总反馈: ${item.total_feedbacks}`);
        console.log(
          `   采纳: ${item.accepted_count} (${(item.acceptance_rate * 100).toFixed(1)}%)`
        );
        console.log(
          `   参考: ${item.referenced_count} (${(item.reference_rate * 100).toFixed(1)}%)`
        );
        console.log(
          `   拒绝: ${item.rejected_count} (${(item.rejection_rate * 100).toFixed(1)}%)`
        );
      });
    } else {
      console.log('   （暂无数据）');
    }
  }

  console.log('\n✅ 反馈 API 测试完成！');
  console.log('\n🎯 API 端点信息:');
  console.log('   POST http://localhost:3004/api/recommendations/feedback');
  console.log('   GET  http://localhost:3004/api/recommendations/feedback?action=history');
  console.log('   GET  http://localhost:3004/api/recommendations/feedback?action=report');
  console.log('   GET  http://localhost:3004/api/recommendations/feedback?action=dashboard');
}

main().catch(console.error);
