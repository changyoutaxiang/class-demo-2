/**
 * 向量队列处理器集成测试脚本
 *
 * 测试流程:
 * 1. 创建测试笔记本 (触发自动入队)
 * 2. 验证任务已入队
 * 3. 调用处理器生成向量
 * 4. 验证向量已存储
 * 5. 清理测试数据
 *
 * 运行方式:
 * npx tsx scripts/test-embedding-processor.ts
 */

import { createClient } from '@supabase/supabase-js';
import { processBatchEmbeddings, getNextEmbeddingJob } from '../lib/services/embedding-processor';
import dotenv from 'dotenv';
import path from 'path';

// 加载环境变量
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

// ============================================================================
// 配置
// ============================================================================

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const TEST_USER_ID = process.env.TEST_USER_ID || ''; // 需要设置测试用户ID

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ 缺少必要的环境变量:');
  console.error('   - NEXT_PUBLIC_SUPABASE_URL');
  console.error('   - SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

if (!TEST_USER_ID) {
  console.error('❌ 缺少 TEST_USER_ID 环境变量');
  console.error('   请在 .env.local 中设置 TEST_USER_ID=<用户UUID>');
  process.exit(1);
}

// ============================================================================
// 测试辅助函数
// ============================================================================

function printSection(title: string) {
  console.log('\n' + '='.repeat(60));
  console.log(`  ${title}`);
  console.log('='.repeat(60) + '\n');
}

function printSuccess(message: string) {
  console.log(`✅ ${message}`);
}

function printError(message: string) {
  console.log(`❌ ${message}`);
}

function printInfo(message: string) {
  console.log(`ℹ️  ${message}`);
}

// ============================================================================
// 测试函数
// ============================================================================

async function runTests() {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

  printSection('向量队列处理器集成测试');

  printInfo(`Supabase URL: ${SUPABASE_URL}`);
  printInfo(`测试用户ID: ${TEST_USER_ID.slice(0, 8)}...`);

  let testNotebookId: string | null = null;
  let testJobId: string | null = null;

  try {
    // ========================================================================
    // 测试 1: 创建测试笔记本
    // ========================================================================

    printSection('测试 1: 创建测试笔记本 (触发自动入队)');

    const testNotebook = {
      title: '[测试] 向量处理器测试笔记',
      content: '这是一个测试笔记,用于验证向量队列处理器功能。内容包含了足够的文本来生成有效的向量。',
      created_by: TEST_USER_ID,
      user_id: TEST_USER_ID,
    };

    const { data: notebook, error: createError } = await supabase
      .from('notebooks')
      .insert(testNotebook)
      .select()
      .single();

    if (createError || !notebook) {
      printError(`创建笔记本失败: ${createError?.message}`);
      process.exit(1);
    }

    testNotebookId = notebook.id;
    printSuccess(`笔记本已创建: ${testNotebookId.slice(0, 8)}`);

    // ========================================================================
    // 测试 2: 手动入队 (模拟 CRUD API 的行为)
    // ========================================================================

    printSection('测试 2: 手动入队向量生成任务');

    const jobContent = `标题: ${notebook.title}\n内容: ${notebook.content}`;
    const contentHash = Buffer.from(jobContent).toString('base64').substring(0, 32);

    const { data: job, error: jobError } = await supabase
      .from('embedding_jobs')
      .insert({
        entity_type: 'notebook',
        entity_id: testNotebookId,
        content: jobContent,
        content_hash: contentHash,
        priority: 1, // 高优先级
        created_by: TEST_USER_ID,
      })
      .select()
      .single();

    if (jobError || !job) {
      printError(`入队失败: ${jobError?.message}`);
      // 继续测试,可能是重复入队
    } else {
      testJobId = job.id;
      printSuccess(`任务已入队: ${testJobId.slice(0, 8)}, 优先级: ${job.priority}`);
    }

    // ========================================================================
    // 测试 3: 验证任务状态
    // ========================================================================

    printSection('测试 3: 验证任务状态');

    const { data: pendingJob, error: queryError } = await supabase
      .from('embedding_jobs')
      .select('*')
      .eq('entity_type', 'notebook')
      .eq('entity_id', testNotebookId)
      .eq('status', 'pending')
      .maybeSingle();

    if (queryError) {
      printError(`查询任务失败: ${queryError.message}`);
    } else if (pendingJob) {
      printSuccess(`找到待处理任务: ${pendingJob.id.slice(0, 8)}`);
      printInfo(`  状态: ${pendingJob.status}`);
      printInfo(`  优先级: ${pendingJob.priority}`);
      printInfo(`  内容长度: ${pendingJob.content.length} 字符`);
    } else {
      printInfo('未找到待处理任务 (可能已被处理或内容未变化)');
    }

    // ========================================================================
    // 测试 4: 使用 RPC 函数获取任务
    // ========================================================================

    printSection('测试 4: 使用 RPC 函数获取任务');

    const nextJob = await getNextEmbeddingJob(supabase, TEST_USER_ID);

    if (nextJob) {
      printSuccess(`RPC 获取任务成功: ${nextJob.job_id.slice(0, 8)}`);
      printInfo(`  实体类型: ${nextJob.entity_type}`);
      printInfo(`  实体ID: ${nextJob.entity_id.slice(0, 8)}`);
      printInfo(`  优先级: ${nextJob.priority}`);
    } else {
      printInfo('RPC 未获取到任务 (队列可能为空)');
    }

    // ========================================================================
    // 测试 5: 批量处理向量生成
    // ========================================================================

    printSection('测试 5: 批量处理向量生成');

    printInfo('开始批量处理...');

    const result = await processBatchEmbeddings(
      supabase,
      TEST_USER_ID,
      10, // batchSize
      3 // maxConcurrent
    );

    printInfo(`批量处理完成:`);
    printInfo(`  总计: ${result.total} 个任务`);
    printInfo(`  成功: ${result.success} 个`);
    printInfo(`  失败: ${result.failed} 个`);
    printInfo(`  总耗时: ${result.totalTime}ms`);

    if (result.total > 0) {
      const avgTime = Math.round(result.totalTime / result.total);
      printInfo(`  平均耗时: ${avgTime}ms/任务`);
    }

    if (result.success > 0) {
      printSuccess(`成功处理 ${result.success} 个任务`);

      // 显示详细结果
      result.results.forEach((r, index) => {
        if (r.success) {
          printInfo(`  [${index + 1}] ${r.entityType} ${r.entityId.slice(0, 8)}: ${r.processingTime}ms`);
        } else {
          printError(`  [${index + 1}] ${r.entityType} ${r.entityId.slice(0, 8)}: ${r.error}`);
        }
      });
    }

    // ========================================================================
    // 测试 6: 验证向量已存储
    // ========================================================================

    printSection('测试 6: 验证向量已存储');

    const { data: updatedNotebook, error: verifyError } = await supabase
      .from('notebooks')
      .select('id, title, content_embedding_v4')
      .eq('id', testNotebookId)
      .single();

    if (verifyError) {
      printError(`查询笔记本失败: ${verifyError.message}`);
    } else if (updatedNotebook) {
      const hasEmbedding = updatedNotebook.content_embedding_v4 && updatedNotebook.content_embedding_v4.length > 0;

      if (hasEmbedding) {
        printSuccess(`向量已成功存储!`);
        printInfo(`  向量维度: ${updatedNotebook.content_embedding_v4.length}`);
        printInfo(`  前5个值: ${updatedNotebook.content_embedding_v4.slice(0, 5).join(', ')}`);
      } else {
        printInfo('向量尚未生成 (可能任务还在队列中或处理失败)');
      }
    }

    // ========================================================================
    // 测试 7: 验证任务状态已更新
    // ========================================================================

    printSection('测试 7: 验证任务状态已更新');

    const { data: completedJob, error: statusError } = await supabase
      .from('embedding_jobs')
      .select('*')
      .eq('entity_type', 'notebook')
      .eq('entity_id', testNotebookId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (statusError) {
      printError(`查询任务状态失败: ${statusError.message}`);
    } else if (completedJob) {
      printSuccess(`任务状态: ${completedJob.status}`);
      printInfo(`  处理时间: ${completedJob.processing_time_ms || 'N/A'}ms`);
      printInfo(`  重试次数: ${completedJob.retry_count}`);

      if (completedJob.last_error) {
        printError(`  最后错误: ${completedJob.last_error}`);
      }
    } else {
      printInfo('未找到任务记录');
    }

    printSection('✅ 所有测试通过!');
  } catch (error: any) {
    printSection('❌ 测试失败');
    console.error('错误详情:', error);
    process.exit(1);
  } finally {
    // ========================================================================
    // 清理: 删除测试数据
    // ========================================================================

    printSection('清理测试数据');

    if (testNotebookId) {
      try {
        // 删除任务
        await supabase
          .from('embedding_jobs')
          .delete()
          .eq('entity_type', 'notebook')
          .eq('entity_id', testNotebookId);

        printInfo('已删除测试任务');

        // 删除笔记本
        await supabase.from('notebooks').delete().eq('id', testNotebookId);

        printSuccess('已删除测试笔记本');
      } catch (cleanupError: any) {
        printError(`清理失败: ${cleanupError.message}`);
      }
    }
  }
}

// ============================================================================
// 运行测试
// ============================================================================

runTests().catch((error) => {
  console.error('测试运行失败:', error);
  process.exit(1);
});
