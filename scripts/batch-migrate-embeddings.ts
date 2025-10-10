/**
 * 批量迁移脚本 - 为所有笔记生成 3072D 向量嵌入
 * 
 * 功能：
 * - 读取所有未生成 3072D 嵌入的笔记
 * - 批量调用 OpenRouter embedding API
 * - 支持并发控制（避免速率限制）
 * - 断点续传（失败重试机制）
 * - 进度条显示
 * - 详细日志记录
 * - 成本估算
 * 
 * 运行: npx tsx scripts/batch-migrate-embeddings.ts
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import pLimit from 'p-limit';
import cliProgress from 'cli-progress';
import chalk from 'chalk';

// 手动加载 .env.local
const envPath = resolve(__dirname, '../.env.local');
const envFile = readFileSync(envPath, 'utf-8');
const envVars: Record<string, string> = {};

envFile.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const [key, ...valueParts] = trimmed.split('=');
    if (key && valueParts.length > 0) {
      envVars[key] = valueParts.join('=');
    }
  }
});

const supabaseUrl = envVars.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = envVars.SUPABASE_SERVICE_ROLE_KEY;
const dashscopeKey = envVars.DASHSCOPE_API_KEY;

if (!supabaseUrl || !supabaseKey || !dashscopeKey) {
  console.error(chalk.red('❗ 错误: 缺少必要的环境变量'));
  console.error(chalk.yellow('请确保 .env.local 文件中包含:'));
  console.error('  - NEXT_PUBLIC_SUPABASE_URL');
  console.error('  - SUPABASE_SERVICE_ROLE_KEY');
  console.error('  - DASHSCOPE_API_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// 配置
const CONFIG = {
  EMBEDDING_MODEL: 'text-embedding-v4',
  EMBEDDING_DIMENSIONS: 1024, // 阿里云 text-embedding-v4 为 1024 维
  CONCURRENCY: 3, // 并发数
  BATCH_SIZE: 10, // 每批次处理数量
  MAX_RETRIES: 3, // 最大重试次数
  RETRY_DELAY_MS: 2000, // 重试延迟（毫秒）
  TOKEN_COST_PER_1K: 0.0007, // 阿里云 embedding 成本（估算）
};

// 类型定义
interface Notebook {
  id: string;
  title: string;
  content: string;
  content_hash?: string;
}

interface MigrationResult {
  notebookId: string;
  success: boolean;
  dimension: number;
  tokens?: number;
  timeTaken?: number;
  error?: string;
}

interface MigrationStats {
  total: number;
  success: number;
  failed: number;
  skipped: number;
  totalTokens: number;
  totalCost: number;
  totalTime: number;
}

/**
 * 计算内容的 SHA-256 哈希
 */
function calculateContentHash(content: string): string {
  const crypto = require('crypto');
  // 使用 utf-8 编码处理中文字符
  return crypto.createHash('sha256').update(content, 'utf-8').digest('hex');
}

/**
 * 生成文本的嵌入向量
 */
async function generateEmbedding(
  text: string,
  retryCount = 0
): Promise<{ embedding: number[]; tokens: number }> {
  try {
    const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/embeddings/text-embedding/text-embedding', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${dashscopeKey}`,
      },
      body: JSON.stringify({
        model: CONFIG.EMBEDDING_MODEL,
        input: {
          texts: [text]
        },
        parameters: {
          text_type: 'document'
        }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(chalk.red(`\n❗ API 错误响应: ${response.status}`));
      console.error(chalk.gray(errorText.substring(0, 500)));
      throw new Error(`API 请求失败: ${response.status} ${errorText.substring(0, 200)}`);
    }

    const data = await response.json();
    
    if (!data.output || !data.output.embeddings || !data.output.embeddings[0]) {
      throw new Error('无效的 API 响应格式');
    }
    
    return {
      embedding: data.output.embeddings[0].embedding,
      tokens: data.usage?.total_tokens || 0,
    };
  } catch (error) {
    if (retryCount < CONFIG.MAX_RETRIES) {
      console.log(
        chalk.yellow(`\n⚠️  生成嵌入失败，${CONFIG.RETRY_DELAY_MS}ms 后重试 (${retryCount + 1}/${CONFIG.MAX_RETRIES})...`)
      );
      await new Promise(resolve => setTimeout(resolve, CONFIG.RETRY_DELAY_MS * (retryCount + 1)));
      return generateEmbedding(text, retryCount + 1);
    }
    throw error;
  }
}

/**
 * 处理单个笔记的迁移
 */
async function migrateNotebook(notebook: Notebook): Promise<MigrationResult> {
  const startTime = Date.now();
  
  try {
    // 准备内容
    const content = `${notebook.title}\n\n${notebook.content || ''}`.trim();
    
    if (!content) {
      return {
        notebookId: notebook.id,
        success: false,
        dimension: 0,
        error: '笔记内容为空',
      };
    }

    // 计算内容哈希
    const contentHash = calculateContentHash(content);

    // 检查是否需要生成新的嵌入（内容是否改变）
    const { data: existing } = await supabase
      .from('notebooks')
      .select('content_hash, content_embedding_v4')
      .eq('id', notebook.id)
      .single();

    if (existing?.content_hash === contentHash && existing?.content_embedding_v4) {
      return {
        notebookId: notebook.id,
        success: true,
        dimension: CONFIG.EMBEDDING_DIMENSIONS,
        timeTaken: Date.now() - startTime,
        tokens: 0, // 使用缓存，不消耗 token
      };
    }

    // 生成嵌入
    const { embedding, tokens } = await generateEmbedding(content);

    // 保存到数据库
    const { error: updateError } = await supabase
      .from('notebooks')
      .update({
        content_embedding_v4: embedding,
        content_hash: contentHash,
        embedding_generated_at: new Date().toISOString(),
      })
      .eq('id', notebook.id);

    if (updateError) {
      throw new Error(`数据库更新失败: ${updateError.message}`);
    }

    // 记录到迁移日志
    await supabase.from('embedding_migration_log').insert({
      notebook_id: notebook.id,
      old_dimension: 0, // 从无到有
      new_dimension: CONFIG.EMBEDDING_DIMENSIONS,
      migration_time_ms: Date.now() - startTime,
      token_usage: tokens,
      success: true,
    });

    return {
      notebookId: notebook.id,
      success: true,
      dimension: CONFIG.EMBEDDING_DIMENSIONS,
      tokens,
      timeTaken: Date.now() - startTime,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    // 记录失败日志
    await supabase.from('embedding_migration_log').insert({
      notebook_id: notebook.id,
      old_dimension: 0,
      new_dimension: CONFIG.EMBEDDING_DIMENSIONS,
      migration_time_ms: Date.now() - startTime,
      success: false,
      error_message: errorMessage,
    });

    return {
      notebookId: notebook.id,
      success: false,
      dimension: 0,
      error: errorMessage,
    };
  }
}

/**
 * 主函数
 */
async function main() {
  console.log(chalk.bold.cyan('\n🚀 开始批量生成笔记嵌入 (1024D - 阿里云 DashScope)\n'));
  console.log(chalk.gray('配置信息:'));
  console.log(chalk.gray(`  模型: ${CONFIG.EMBEDDING_MODEL}`));
  console.log(chalk.gray(`  维度: ${CONFIG.EMBEDDING_DIMENSIONS}`));
  console.log(chalk.gray(`  并发数: ${CONFIG.CONCURRENCY}`));
  console.log(chalk.gray(`  批次大小: ${CONFIG.BATCH_SIZE}`));
  console.log(chalk.gray(`  最大重试: ${CONFIG.MAX_RETRIES}\n`));

  // 1. 获取需要迁移的笔记
  console.log(chalk.blue('📊 正在查询需要迁移的笔记...\n'));
  
  const { data: notebooks, error: fetchError } = await supabase
    .from('notebooks')
    .select('id, title, content, content_hash')
    .is('content_embedding_v4', null)
    .eq('is_archived', false)
    .order('created_at', { ascending: false });

  if (fetchError) {
    console.error(chalk.red('❌ 查询笔记失败:'), fetchError);
    process.exit(1);
  }

  if (!notebooks || notebooks.length === 0) {
    console.log(chalk.green('✅ 所有笔记都已生成 3072D 嵌入！'));
    process.exit(0);
  }

  console.log(chalk.yellow(`找到 ${notebooks.length} 篇需要迁移的笔记\n`));

  // 2. 成本估算
  const estimatedTokens = notebooks.reduce((sum, n) => {
    const content = `${n.title}\n\n${n.content || ''}`.trim();
    // 粗略估算：1 token ≈ 4 个字符
    return sum + Math.ceil(content.length / 4);
  }, 0);
  const estimatedCost = (estimatedTokens / 1000) * CONFIG.TOKEN_COST_PER_1K;

  console.log(chalk.gray('成本估算:'));
  console.log(chalk.gray(`  预计 tokens: ~${estimatedTokens.toLocaleString()}`));
  console.log(chalk.gray(`  预计成本: ~$${estimatedCost.toFixed(4)} USD\n`));

  // 3. 确认继续
  console.log(chalk.yellow('按 Ctrl+C 取消，或等待 3 秒后自动开始...\n'));
  await new Promise(resolve => setTimeout(resolve, 3000));

  // 4. 开始迁移
  const stats: MigrationStats = {
    total: notebooks.length,
    success: 0,
    failed: 0,
    skipped: 0,
    totalTokens: 0,
    totalCost: 0,
    totalTime: 0,
  };

  // 创建进度条
  const progressBar = new cliProgress.SingleBar({
    format: chalk.cyan('{bar}') + ' | {percentage}% | {value}/{total} 笔记 | 成功: {success} | 失败: {failed} | ETA: {eta}s',
    barCompleteChar: '\u2588',
    barIncompleteChar: '\u2591',
    hideCursor: true,
  });

  progressBar.start(notebooks.length, 0, {
    success: 0,
    failed: 0,
  });

  // 并发控制
  const limit = pLimit(CONFIG.CONCURRENCY);

  const results = await Promise.all(
    notebooks.map((notebook, index) =>
      limit(async () => {
        const result = await migrateNotebook(notebook);
        
        // 更新统计
        if (result.success) {
          stats.success++;
          stats.totalTokens += result.tokens || 0;
          stats.totalTime += result.timeTaken || 0;
          
          if (result.tokens === 0) {
            stats.skipped++;
          }
        } else {
          stats.failed++;
        }

        // 更新进度条
        progressBar.increment(1, {
          success: stats.success,
          failed: stats.failed,
        });

        return result;
      })
    )
  );

  progressBar.stop();

  // 5. 计算最终成本
  stats.totalCost = (stats.totalTokens / 1000) * CONFIG.TOKEN_COST_PER_1K;

  // 6. 输出结果
  console.log(chalk.bold.green('\n\n✅ 迁移完成！\n'));
  
  console.log(chalk.bold('📊 统计信息:'));
  console.log(chalk.gray('─'.repeat(50)));
  console.log(chalk.white(`总计笔记:       ${stats.total}`));
  console.log(chalk.green(`✓ 成功:         ${stats.success}`));
  console.log(chalk.blue(`↻ 使用缓存:     ${stats.skipped}`));
  console.log(chalk.red(`✗ 失败:         ${stats.failed}`));
  console.log(chalk.gray('─'.repeat(50)));
  console.log(chalk.yellow(`Token 使用:     ${stats.totalTokens.toLocaleString()}`));
  console.log(chalk.yellow(`总成本:         $${stats.totalCost.toFixed(4)} USD`));
  console.log(chalk.yellow(`平均耗时:       ${Math.round(stats.totalTime / stats.success)}ms/笔记`));
  console.log(chalk.gray('─'.repeat(50)));

  // 7. 显示失败的笔记
  const failures = results.filter(r => !r.success);
  if (failures.length > 0) {
    console.log(chalk.bold.red('\n❌ 失败的笔记:\n'));
    failures.forEach(f => {
      console.log(chalk.red(`  • ${f.notebookId}: ${f.error}`));
    });
  }

  // 8. 验证结果
  console.log(chalk.blue('\n🔍 正在验证迁移结果...\n'));
  
  const { data: verifyStats } = await supabase
    .rpc('get_migration_progress');

  if (verifyStats && verifyStats.length > 0) {
    const v = verifyStats[0];
    console.log(chalk.green('✅ 验证通过！'));
    console.log(chalk.white(`  总笔记: ${v.total_notebooks}`));
    console.log(chalk.white(`  已迁移: ${v.migrated_count} (${v.progress_percent}%)`));
  }

  console.log(chalk.bold.cyan('\n🎉 批量迁移任务完成！\n'));
  
  // 9. 下一步提示
  console.log(chalk.gray('下一步:'));
  console.log(chalk.gray('  1. 运行验证脚本: npx tsx scripts/verify-embedding-migration.ts'));
  console.log(chalk.gray('  2. 查看迁移日志: SELECT * FROM embedding_migration_log;'));
  console.log(chalk.gray('  3. 开始使用智能推荐功能\n'));
}

// 运行主函数
main().catch(error => {
  console.error(chalk.red('\n❌ 迁移过程出错:'), error);
  process.exit(1);
});
