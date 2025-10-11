// 调试AI使用统计数据的脚本
const { createClient } = require('@supabase/supabase-js');

// 需要您提供实际的环境变量
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ 请设置 SUPABASE_URL 和 SUPABASE_SERVICE_ROLE_KEY 环境变量');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function debugAIStats() {
  console.log('🔍 开始调试AI使用统计数据...\n');

  try {
    // 1. 检查 ai_conversations 表
    console.log('📊 检查 ai_conversations 表...');
    const { data: conversations, error: convError } = await supabase
      .from('ai_conversations')
      .select('*')
      .limit(5);

    if (convError) {
      console.error('❌ ai_conversations 查询错误:', convError);
    } else {
      console.log(`✅ ai_conversations 表中有 ${conversations.length} 条记录`);
      if (conversations.length > 0) {
        console.log('📝 示例记录:', conversations[0]);
      }
    }

    // 2. 检查 ai_messages 表
    console.log('\n📊 检查 ai_messages 表...');
    const { data: messages, error: msgError } = await supabase
      .from('ai_messages')
      .select('*')
      .limit(5);

    if (msgError) {
      console.error('❌ ai_messages 查询错误:', msgError);
    } else {
      console.log(`✅ ai_messages 表中有 ${messages.length} 条记录`);
      if (messages.length > 0) {
        console.log('📝 示例记录:', messages[0]);
      }
    }

    // 3. 检查 ai_generation_logs 表
    console.log('\n📊 检查 ai_generation_logs 表...');
    const { data: generationLogs, error: logsError } = await supabase
      .from('ai_generation_logs')
      .select('*')
      .limit(5);

    if (logsError) {
      console.error('❌ ai_generation_logs 查询错误:', logsError);
    } else {
      console.log(`✅ ai_generation_logs 表中有 ${generationLogs.length} 条记录`);
      if (generationLogs.length > 0) {
        console.log('📝 示例记录:', generationLogs[0]);
      }
    }

    // 4. 检查今日的AI对话
    console.log('\n📊 检查今日的AI对话...');
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const { data: todayConversations, error: todayConvError } = await supabase
      .from('ai_conversations')
      .select('*')
      .gte('created_at', startOfDay.toISOString());

    if (todayConvError) {
      console.error('❌ 今日对话查询错误:', todayConvError);
    } else {
      console.log(`✅ 今日有 ${todayConversations.length} 条AI对话`);
      if (todayConversations.length > 0) {
        console.log('📝 今日对话示例:', {
          id: todayConversations[0].id,
          title: todayConversations[0].title,
          total_tokens_used: todayConversations[0].total_tokens_used,
          created_at: todayConversations[0].created_at
        });
      }
    }

    // 5. 检查今日的AI消息
    console.log('\n📊 检查今日的AI消息...');
    const { data: todayMessages, error: todayMsgError } = await supabase
      .from('ai_messages')
      .select('*')
      .gte('created_at', startOfDay.toISOString());

    if (todayMsgError) {
      console.error('❌ 今日消息查询错误:', todayMsgError);
    } else {
      console.log(`✅ 今日有 ${todayMessages.length} 条AI消息`);
      if (todayMessages.length > 0) {
        console.log('📝 今日消息示例:', {
          id: todayMessages[0].id,
          role: todayMessages[0].role,
          token_count: todayMessages[0].token_count,
          model_used: todayMessages[0].model_used,
          created_at: todayMessages[0].created_at
        });
      }
    }

    // 6. 统计模型使用情况
    console.log('\n📊 统计模型使用情况...');
    const { data: modelStats, error: modelStatsError } = await supabase
      .from('ai_messages')
      .select('model_used, token_count')
      .not('model_used', 'is', null)
      .gte('created_at', startOfDay.toISOString());

    if (modelStatsError) {
      console.error('❌ 模型统计查询错误:', modelStatsError);
    } else {
      const modelUsage = {};
      let totalTokens = 0;

      modelStats.forEach(msg => {
        const model = msg.model_used || 'Unknown';
        if (!modelUsage[model]) {
          modelUsage[model] = { count: 0, tokens: 0 };
        }
        modelUsage[model].count += 1;
        modelUsage[model].tokens += msg.token_count || 0;
        totalTokens += msg.token_count || 0;
      });

      console.log('✅ 模型使用统计:');
      Object.entries(modelUsage).forEach(([model, stats]) => {
        console.log(`  ${model}: ${stats.count} 次调用, ${stats.tokens} tokens`);
      });
      console.log(`📈 总计: ${totalTokens} tokens`);
    }

  } catch (error) {
    console.error('❌ 调试过程中发生错误:', error);
  }
}

// 运行调试
debugAIStats().then(() => {
  console.log('\n🎉 调试完成！');
}).catch(error => {
  console.error('❌ 调试失败:', error);
});