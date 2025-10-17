#!/usr/bin/env tsx
/**
 * AI 使用统计验证脚本
 *
 * 用途: 快速验证 AI 使用数据是否正确记录到数据库
 * 运行: npx tsx scripts/verify-ai-usage-stats.ts
 *
 * 检查项:
 * 1. ai_messages 表中的 token_count 和 model_used 字段
 * 2. ai_conversations 表中的 total_tokens_used 字段
 * 3. ai_generation_logs 表中的 tokens_used (JSONB) 字段
 * 4. ai_feature_configs 表中的 usage_count 字段
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ 缺少环境变量: NEXT_PUBLIC_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

interface VerificationResult {
  table: string;
  totalRecords: number;
  recordsWithData: number;
  sampleData: any[];
  issues: string[];
}

async function verifyAIMessages(): Promise<VerificationResult> {
  const result: VerificationResult = {
    table: 'ai_messages',
    totalRecords: 0,
    recordsWithData: 0,
    sampleData: [],
    issues: [],
  };

  try {
    // 获取总记录数
    const { count: totalCount } = await supabase
      .from('ai_messages')
      .select('*', { count: 'exact', head: true });

    result.totalRecords = totalCount ?? 0;

    // 获取有 token_count 数据的记录
    const { data: messagesWithTokens, count: withTokensCount } = await supabase
      .from('ai_messages')
      .select('*', { count: 'exact' })
      .not('token_count', 'is', null)
      .gt('token_count', 0)
      .order('created_at', { ascending: false })
      .limit(5);

    result.recordsWithData = withTokensCount ?? 0;
    result.sampleData = messagesWithTokens ?? [];

    // 检查问题
    if (result.totalRecords > 0 && result.recordsWithData === 0) {
      result.issues.push('所有消息都缺少 token_count 数据');
    }

    const messagesWithoutModel = result.sampleData.filter((msg) => !msg.model_used);
    if (messagesWithoutModel.length > 0) {
      result.issues.push(`${messagesWithoutModel.length} 条消息缺少 model_used 字段`);
    }
  } catch (error) {
    result.issues.push(`查询失败: ${error instanceof Error ? error.message : String(error)}`);
  }

  return result;
}

async function verifyAIConversations(): Promise<VerificationResult> {
  const result: VerificationResult = {
    table: 'ai_conversations',
    totalRecords: 0,
    recordsWithData: 0,
    sampleData: [],
    issues: [],
  };

  try {
    const { count: totalCount } = await supabase
      .from('ai_conversations')
      .select('*', { count: 'exact', head: true });

    result.totalRecords = totalCount ?? 0;

    const { data: conversationsWithTokens, count: withTokensCount } = await supabase
      .from('ai_conversations')
      .select('*', { count: 'exact' })
      .not('total_tokens_used', 'is', null)
      .gt('total_tokens_used', 0)
      .order('created_at', { ascending: false })
      .limit(5);

    result.recordsWithData = withTokensCount ?? 0;
    result.sampleData = conversationsWithTokens ?? [];

    if (result.totalRecords > 0 && result.recordsWithData === 0) {
      result.issues.push('所有对话都缺少 total_tokens_used 数据');
    }
  } catch (error) {
    result.issues.push(`查询失败: ${error instanceof Error ? error.message : String(error)}`);
  }

  return result;
}

async function verifyGenerationLogs(): Promise<VerificationResult> {
  const result: VerificationResult = {
    table: 'ai_generation_logs',
    totalRecords: 0,
    recordsWithData: 0,
    sampleData: [],
    issues: [],
  };

  try {
    const { count: totalCount } = await supabase
      .from('ai_generation_logs')
      .select('*', { count: 'exact', head: true });

    result.totalRecords = totalCount ?? 0;

    const { data: logsWithTokens, count: withTokensCount } = await supabase
      .from('ai_generation_logs')
      .select('*', { count: 'exact' })
      .not('tokens_used', 'is', null)
      .order('created_at', { ascending: false })
      .limit(5);

    result.recordsWithData = withTokensCount ?? 0;
    result.sampleData = logsWithTokens ?? [];

    if (result.totalRecords > 0 && result.recordsWithData === 0) {
      result.issues.push('所有生成日志都缺少 tokens_used 数据');
    }

    // 验证 tokens_used 的 JSONB 结构
    const invalidStructure = result.sampleData.filter((log) => {
      const tokens = log.tokens_used;
      return (
        !tokens ||
        typeof tokens !== 'object' ||
        !('input' in tokens) ||
        !('output' in tokens) ||
        !('total' in tokens)
      );
    });

    if (invalidStructure.length > 0) {
      result.issues.push(
        `${invalidStructure.length} 条日志的 tokens_used 结构不正确 (应包含 input/output/total)`
      );
    }
  } catch (error) {
    result.issues.push(`查询失败: ${error instanceof Error ? error.message : String(error)}`);
  }

  return result;
}

async function verifyFeatureConfigs(): Promise<VerificationResult> {
  const result: VerificationResult = {
    table: 'ai_feature_configs',
    totalRecords: 0,
    recordsWithData: 0,
    sampleData: [],
    issues: [],
  };

  try {
    const { count: totalCount } = await supabase
      .from('ai_feature_configs')
      .select('*', { count: 'exact', head: true });

    result.totalRecords = totalCount ?? 0;

    const { data: configsWithUsage, count: withUsageCount } = await supabase
      .from('ai_feature_configs')
      .select('*', { count: 'exact' })
      .not('usage_count', 'is', null)
      .gt('usage_count', 0)
      .order('usage_count', { ascending: false })
      .limit(5);

    result.recordsWithData = withUsageCount ?? 0;
    result.sampleData = configsWithUsage ?? [];

    if (result.totalRecords > 0 && result.recordsWithData === 0) {
      result.issues.push('所有功能配置都缺少 usage_count 数据');
    }
  } catch (error) {
    result.issues.push(`查询失败: ${error instanceof Error ? error.message : String(error)}`);
  }

  return result;
}

async function calculateTotalCost(results: VerificationResult[]): Promise<void> {
  console.log('\n📊 成本统计汇总:');
  console.log('─'.repeat(80));

  // 从 ai_messages 计算成本
  const messagesResult = results.find((r) => r.table === 'ai_messages');
  if (messagesResult && messagesResult.sampleData.length > 0) {
    const messageCost = messagesResult.sampleData.reduce((sum, msg) => {
      const usage = msg.metadata?.usage;
      if (usage && usage.estimatedCost) {
        return sum + usage.estimatedCost;
      }
      return sum;
    }, 0);

    console.log(`  消息成本 (最近5条): $${messageCost.toFixed(6)}`);
  }

  // 从 ai_generation_logs 计算成本
  const logsResult = results.find((r) => r.table === 'ai_generation_logs');
  if (logsResult && logsResult.sampleData.length > 0) {
    const logCost = logsResult.sampleData.reduce((sum, log) => {
      const tokens = log.tokens_used;
      if (tokens && tokens.cost) {
        return sum + tokens.cost;
      }
      return sum;
    }, 0);

    console.log(`  生成日志成本 (最近5条): $${logCost.toFixed(6)}`);
  }
}

function printResult(result: VerificationResult): void {
  console.log(`\n📋 表: ${result.table}`);
  console.log('─'.repeat(80));
  console.log(`  总记录数: ${result.totalRecords}`);
  console.log(`  有数据的记录: ${result.recordsWithData}`);
  console.log(
    `  数据覆盖率: ${
      result.totalRecords > 0
        ? ((result.recordsWithData / result.totalRecords) * 100).toFixed(1)
        : 0
    }%`
  );

  if (result.issues.length > 0) {
    console.log(`\n  ⚠️  问题:`);
    result.issues.forEach((issue) => console.log(`    - ${issue}`));
  } else {
    console.log(`\n  ✅ 无问题`);
  }

  if (result.sampleData.length > 0) {
    console.log(`\n  📝 示例数据 (最近 ${result.sampleData.length} 条):`);
    result.sampleData.forEach((data, index) => {
      console.log(`\n    [${index + 1}]:`);

      if (result.table === 'ai_messages') {
        console.log(`      ID: ${data.id}`);
        console.log(`      Token Count: ${data.token_count ?? 'null'}`);
        console.log(`      Model: ${data.model_used ?? 'null'}`);
        console.log(`      Created: ${data.created_at}`);
        if (data.metadata?.usage) {
          console.log(
            `      Usage: ${JSON.stringify(data.metadata.usage).substring(0, 80)}...`
          );
        }
      } else if (result.table === 'ai_conversations') {
        console.log(`      ID: ${data.id}`);
        console.log(`      Total Tokens: ${data.total_tokens_used ?? 'null'}`);
        console.log(`      Created: ${data.created_at}`);
      } else if (result.table === 'ai_generation_logs') {
        console.log(`      ID: ${data.id}`);
        console.log(`      Model: ${data.model_used ?? 'null'}`);
        console.log(`      Tokens: ${JSON.stringify(data.tokens_used).substring(0, 80)}...`);
        console.log(`      Created: ${data.created_at}`);
      } else if (result.table === 'ai_feature_configs') {
        console.log(`      Feature: ${data.feature_key}`);
        console.log(`      Name: ${data.feature_name}`);
        console.log(`      Usage Count: ${data.usage_count ?? 'null'}`);
        console.log(`      Last Used: ${data.last_used_at ?? 'never'}`);
      }
    });
  } else {
    console.log(`\n  ℹ️  无示例数据`);
  }
}

async function main() {
  console.log('\n🔍 开始验证 AI 使用统计数据...\n');

  const results: VerificationResult[] = [];

  // 并行验证所有表
  const [messagesResult, conversationsResult, logsResult, configsResult] = await Promise.all([
    verifyAIMessages(),
    verifyAIConversations(),
    verifyGenerationLogs(),
    verifyFeatureConfigs(),
  ]);

  results.push(messagesResult, conversationsResult, logsResult, configsResult);

  // 打印结果
  results.forEach(printResult);

  // 计算总成本
  await calculateTotalCost(results);

  // 总结
  console.log('\n' + '='.repeat(80));
  const totalIssues = results.reduce((sum, r) => sum + r.issues.length, 0);

  if (totalIssues === 0) {
    console.log('✅ 所有表验证通过,无问题!');
  } else {
    console.log(`⚠️  发现 ${totalIssues} 个问题,请检查上述详情`);
  }

  console.log('='.repeat(80) + '\n');
}

main().catch((error) => {
  console.error('\n❌ 验证失败:', error);
  process.exit(1);
});
