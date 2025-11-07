/**
 * Embeddings 生成脚本 V2 - 增强版
 *
 * 新功能:
 * - ✅ Dry-run 模式 (只模拟不实际执行)
 * - ✅ 错误重试机制 (指数退避)
 * - ✅ 审计日志 (写入 embedding_migration_log)
 * - ✅ 进度条显示
 * - ✅ 批量处理优化
 * - ✅ 详细统计报告
 *
 * 用法:
 * npx tsx scripts/generate-embeddings-direct-v2.ts [options]
 *
 * 示例:
 * npx tsx scripts/generate-embeddings-direct-v2.ts --table projects --dry-run
 * npx tsx scripts/generate-embeddings-direct-v2.ts --table all --limit 100
 * npx tsx scripts/generate-embeddings-direct-v2.ts --table tasks --only-missing
 */

import { createClient } from '@supabase/supabase-js';
import { vectorClient } from '../lib/ai/vector-client';
import { estimateTokenCount, estimateEmbeddingCost } from '../lib/ai/embeddings';

// ============================================================================
// 配置和类型定义
// ============================================================================

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ 缺少环境变量: NEXT_PUBLIC_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

interface ScriptOptions {
  table: 'projects' | 'tasks' | 'notebooks' | 'all';
  dryRun: boolean;
  limit: number;
  onlyMissing: boolean;
  batchSize: number;
  retryAttempts: number;
}

interface ProcessStats {
  total: number;
  processed: number;
  skipped: number;
  failed: number;
  totalTokens: number;
  startTime: number;
  errors: Array<{ id: string; error: string }>;
}

interface Entity {
  id: string;
  text: string;
  table: string;
}

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 显示进度条
 */
function showProgress(current: number, total: number, message: string = '') {
  const percent = Math.floor((current / total) * 100);
  const barLength = 30;
  const filledLength = Math.floor((barLength * current) / total);
  const bar = '█'.repeat(filledLength) + '░'.repeat(barLength - filledLength);

  process.stdout.write(`\r   [${bar}] ${percent}% (${current}/${total}) ${message}`);

  if (current === total) {
    process.stdout.write('\n');
  }
}

/**
 * 睡眠函数
 */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * 指数退避重试
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  retries: number,
  entityId: string
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      if (attempt < retries - 1) {
        const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
        console.log(`\n   ⚠️  重试 ${attempt + 1}/${retries - 1}: ${entityId}, 等待 ${delay}ms...`);
        await sleep(delay);
      }
    }
  }

  throw lastError;
}

/**
 * 写入审计日志
 */
async function writeAuditLog(
  tableName: string,
  stats: ProcessStats,
  options: ScriptOptions
): Promise<void> {
  try {
    await supabase.from('embedding_migration_log').insert({
      table_name: tableName,
      old_dimension: null,
      new_dimension: 1024,
      success_count: stats.processed,
      error_count: stats.failed,
      migrated_at: new Date().toISOString(),
      notes: JSON.stringify({
        dry_run: options.dryRun,
        limit: options.limit,
        only_missing: options.onlyMissing,
        total_tokens: stats.totalTokens,
        duration_seconds: Math.floor((Date.now() - stats.startTime) / 1000),
        errors: stats.errors.slice(0, 10), // 只保留前10个错误
      }),
    });
  } catch (error) {
    console.warn('⚠️  写入审计日志失败:', (error as Error).message);
  }
}

// ============================================================================
// 数据获取函数
// ============================================================================

/**
 * 获取需要处理的实体
 */
async function fetchEntities(
  table: string,
  onlyMissing: boolean,
  limit: number
): Promise<Entity[]> {
  let query: any;
  let embeddingField: string;
  let textFields: string[];

  switch (table) {
    case 'projects':
      embeddingField = 'embedding';
      textFields = ['id', 'name', 'description', embeddingField];
      query = supabase
        .from('projects')
        .select(textFields.join(', '))
        .neq('status', 'deleted')
        .not('description', 'is', null);
      break;

    case 'tasks':
      embeddingField = 'embedding';
      textFields = ['id', 'title', 'description', embeddingField];
      query = supabase
        .from('tasks')
        .select(textFields.join(', '))
        .neq('status', 'deleted')
        .not('description', 'is', null);
      break;

    case 'notebooks':
      embeddingField = 'content_embedding_v4';
      textFields = ['id', 'title', 'content', embeddingField];
      query = supabase
        .from('notebooks')
        .select(textFields.join(', '))
        .eq('is_archived', false)
        .eq('is_template', false)
        .not('content', 'is', null);
      break;

    default:
      throw new Error(`未知的表名: ${table}`);
  }

  if (onlyMissing) {
    query = query.is(embeddingField, null);
  }

  query = query.limit(limit);

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  if (!data || data.length === 0) {
    return [];
  }

  // 转换为统一格式
  return data.map((item: any) => {
    let text: string;

    if (table === 'projects') {
      text = `${item.name}\n\n${item.description || ''}`;
    } else if (table === 'tasks') {
      text = `${item.title}\n\n${item.description || ''}`;
    } else {
      // notebooks
      text = `${item.title}\n\n${(item.content || '').substring(0, 5000)}`;
    }

    return {
      id: item.id,
      text: text.trim(),
      table,
    };
  });
}

// ============================================================================
// 处理函数
// ============================================================================

/**
 * 处理单个表
 */
async function processTable(
  table: string,
  options: ScriptOptions
): Promise<ProcessStats> {
  console.log(`\n📊 处理表: ${table}`);
  console.log(`   - 模式: ${options.dryRun ? 'Dry-run (只模拟)' : '实际执行'}`);
  console.log(`   - 限制: ${options.limit} 条`);
  console.log(`   - 只处理缺失: ${options.onlyMissing ? '是' : '否'}`);

  const stats: ProcessStats = {
    total: 0,
    processed: 0,
    skipped: 0,
    failed: 0,
    totalTokens: 0,
    startTime: Date.now(),
    errors: [],
  };

  // 1. 获取实体
  console.log('\n   🔍 查询待处理数据...');
  const entities = await fetchEntities(table, options.onlyMissing, options.limit);

  if (entities.length === 0) {
    console.log('   ℹ️  没有需要处理的数据');
    return stats;
  }

  stats.total = entities.length;
  console.log(`   📝 找到 ${entities.length} 条记录需要处理\n`);

  // 2. 批量处理
  for (let i = 0; i < entities.length; i += options.batchSize) {
    const batch = entities.slice(i, i + options.batchSize);

    for (const entity of batch) {
      try {
        // 跳过空文本
        if (!entity.text || entity.text.length < 10) {
          stats.skipped++;
          showProgress(stats.processed + stats.skipped + stats.failed, stats.total, '跳过');
          continue;
        }

        // Dry-run 模式
        if (options.dryRun) {
          const tokens = estimateTokenCount(entity.text);
          stats.totalTokens += tokens;
          stats.processed++;
          showProgress(stats.processed + stats.skipped + stats.failed, stats.total, '模拟');
          continue;
        }

        // 实际生成向量
        const embedding = await retryWithBackoff(
          () => vectorClient.generate(entity.text),
          options.retryAttempts,
          entity.id
        );

        const tokens = estimateTokenCount(entity.text);
        stats.totalTokens += tokens;

        // 更新数据库
        const embeddingField =
          table === 'notebooks' ? 'content_embedding_v4' : 'embedding';

        const contentHash = vectorClient.computeContentHash(entity.text);

        const { error: updateError } = await supabase
          .from(table)
          .update({
            [embeddingField]: embedding,
            embedding_generated_at: new Date().toISOString(),
            embedding_hash: contentHash,
          })
          .eq('id', entity.id);

        if (updateError) {
          throw updateError;
        }

        stats.processed++;
        showProgress(stats.processed + stats.skipped + stats.failed, stats.total, '完成');
      } catch (error) {
        stats.failed++;
        stats.errors.push({
          id: entity.id,
          error: (error as Error).message,
        });
        showProgress(stats.processed + stats.skipped + stats.failed, stats.total, '失败');
      }

      // 批次间延迟(避免API限流)
      if (!options.dryRun && (stats.processed + stats.failed) % options.batchSize === 0) {
        await sleep(500);
      }
    }
  }

  // 3. 统计结果
  const duration = ((Date.now() - stats.startTime) / 1000).toFixed(2);
  const cost = estimateEmbeddingCost(stats.totalTokens, 'v4');

  console.log(`\n   ✅ 处理完成:`);
  console.log(`   - 总数: ${stats.total}`);
  console.log(`   - 成功: ${stats.processed}`);
  console.log(`   - 跳过: ${stats.skipped}`);
  console.log(`   - 失败: ${stats.failed}`);
  console.log(`   - 耗时: ${duration}s`);
  console.log(`   - Tokens: ${stats.totalTokens.toLocaleString()}`);
  console.log(`   - 预估成本: ¥${cost.toFixed(4)}`);

  if (stats.errors.length > 0) {
    console.log(`\n   ⚠️  错误详情 (前5个):`);
    stats.errors.slice(0, 5).forEach((error) => {
      console.log(`   - ${error.id}: ${error.error}`);
    });
    if (stats.errors.length > 5) {
      console.log(`   ... 还有 ${stats.errors.length - 5} 个错误未显示`);
    }
  }

  // 4. 写入审计日志
  if (!options.dryRun) {
    await writeAuditLog(table, stats, options);
  }

  return stats;
}

// ============================================================================
// 主函数
// ============================================================================

async function main() {
  const args = process.argv.slice(2);

  // 解析参数
  const options: ScriptOptions = {
    table: 'all',
    dryRun: args.includes('--dry-run'),
    limit: parseInt(args.find((a) => a.startsWith('--limit='))?.split('=')[1] || '100'),
    onlyMissing: args.includes('--only-missing'),
    batchSize: 10,
    retryAttempts: 3,
  };

  // 提取 table 参数
  const tableArg = args.find((a) => a.startsWith('--table='));
  if (tableArg) {
    options.table = tableArg.split('=')[1] as ScriptOptions['table'];
  }

  // 帮助信息
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
📚 Embeddings 生成脚本 V2 (增强版)

用法:
  npx tsx scripts/generate-embeddings-direct-v2.ts [options]

选项:
  --table=<table>       指定表: projects | tasks | notebooks | all (默认: all)
  --limit=<n>           限制处理数量 (默认: 100)
  --dry-run             只模拟,不实际生成 (用于测试)
  --only-missing        只处理缺失 embedding 的记录 (默认: 是)
  --help, -h            显示帮助信息

示例:
  # Dry-run 查看将处理哪些数据
  npx tsx scripts/generate-embeddings-direct-v2.ts --table projects --dry-run

  # 限制处理数量(测试用)
  npx tsx scripts/generate-embeddings-direct-v2.ts --table notebooks --limit 10

  # 处理所有表
  npx tsx scripts/generate-embeddings-direct-v2.ts --table all

  # 只处理缺失 embedding 的记录
  npx tsx scripts/generate-embeddings-direct-v2.ts --table tasks --only-missing

功能特性:
  ✅ Dry-run 模式 - 安全测试
  ✅ 错误重试 - 指数退避
  ✅ 进度条 - 实时显示
  ✅ 审计日志 - 完整记录
  ✅ 成本估算 - 预算控制
  ✅ 批量优化 - 高性能
    `);
    return;
  }

  // 验证参数
  if (!['projects', 'tasks', 'notebooks', 'all'].includes(options.table)) {
    console.error('❌ 无效的 --table 参数，必须是: projects, tasks, notebooks 或 all');
    process.exit(1);
  }

  console.log('🚀 开始 Embeddings 生成任务...\n');
  console.log('⚙️  配置:');
  console.log(`   - 表: ${options.table}`);
  console.log(`   - 模式: ${options.dryRun ? 'Dry-run (只模拟)' : '实际执行'}`);
  console.log(`   - 限制: ${options.limit}`);
  console.log(`   - 只处理缺失: ${options.onlyMissing}`);
  console.log(`   - 批量大小: ${options.batchSize}`);
  console.log(`   - 重试次数: ${options.retryAttempts}`);

  const startTime = Date.now();
  const allStats: ProcessStats[] = [];

  // 处理所有表或单个表
  if (options.table === 'all') {
    for (const table of ['projects', 'tasks', 'notebooks']) {
      const stats = await processTable(table, options);
      allStats.push(stats);
    }
  } else {
    const stats = await processTable(options.table, options);
    allStats.push(stats);
  }

  // 总体统计
  const totalDuration = ((Date.now() - startTime) / 1000).toFixed(2);
  const totalProcessed = allStats.reduce((sum, s) => sum + s.processed, 0);
  const totalFailed = allStats.reduce((sum, s) => sum + s.failed, 0);
  const totalTokens = allStats.reduce((sum, s) => sum + s.totalTokens, 0);
  const totalCost = estimateEmbeddingCost(totalTokens, 'v4');

  console.log(`\n\n🎉 所有任务完成！\n`);
  console.log('📈 总体统计:');
  console.log(`   - 总耗时: ${totalDuration}s`);
  console.log(`   - 成功: ${totalProcessed}`);
  console.log(`   - 失败: ${totalFailed}`);
  console.log(`   - 总 Tokens: ${totalTokens.toLocaleString()}`);
  console.log(`   - 总成本: ¥${totalCost.toFixed(4)}`);

  if (options.dryRun) {
    console.log(`\n⚠️  这是 Dry-run 模式, 未实际写入数据库`);
    console.log(`   移除 --dry-run 参数以实际执行`);
  }
}

// 执行主函数
main().catch((error) => {
  console.error('\n❌ 脚本执行失败:', error);
  process.exit(1);
});
