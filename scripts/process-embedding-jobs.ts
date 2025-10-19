#!/usr/bin/env tsx

/**
 * S1.3 Embedding Job Processor
 *
 * 功能:
 * - 从队列获取 pending 任务（按优先级排序）
 * - 调用 AI API 生成向量嵌入
 * - 存储向量到 vector_embeddings 表
 * - 更新任务状态（completed/failed）
 * - 支持错误重试和批量处理
 *
 * 用法:
 * npm run process-embeddings           # 处理所有待处理任务
 * npm run process-embeddings -- --limit 10     # 只处理 10 个任务
 * npm run process-embeddings -- --continuous   # 持续运行（守护进程模式）
 */

import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'
import { vectorClient } from '@/lib/ai/vector-client'

// ============================================================================
// 配置和环境变量
// ============================================================================

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ 缺少必要的环境变量:')
  console.error('  NEXT_PUBLIC_SUPABASE_URL:', SUPABASE_URL ? '✓' : '✗')
  console.error('  SUPABASE_SERVICE_ROLE_KEY:', SUPABASE_SERVICE_KEY ? '✓' : '✗')
  process.exit(1)
}

// 使用 Service Role Key (绕过 RLS)
const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_KEY)

// 配置参数
interface ProcessorConfig {
  limit: number | null           // 处理数量限制（null = 无限制）
  continuous: boolean            // 持续运行模式
  batchSize: number             // 批次大小
  pollInterval: number          // 轮询间隔（ms）
  maxRetries: number            // 最大重试次数
  processingTimeout: number     // 单个任务超时（ms）
}

const CONFIG: ProcessorConfig = {
  limit: null,
  continuous: false,
  batchSize: 10,
  pollInterval: 5000,  // 5秒
  maxRetries: 3,
  processingTimeout: 30000  // 30秒
}

// 统计信息
interface ProcessorStats {
  total: number
  successful: number
  failed: number
  skipped: number
  totalTokens: number
  totalCost: number
  startTime: number
  errors: Array<{ jobId: string; error: string }>
}

const stats: ProcessorStats = {
  total: 0,
  successful: 0,
  failed: 0,
  skipped: 0,
  totalTokens: 0,
  totalCost: 0,
  startTime: Date.now(),
  errors: []
}

// ============================================================================
// 核心处理函数
// ============================================================================

/**
 * 获取下一个待处理任务
 */
async function getNextJob() {
  const { data, error } = await supabase.rpc('get_next_embedding_job', {
    p_user_id: null  // Service role key bypasses RLS
  })

  if (error) {
    throw new Error(`获取任务失败: ${error.message}`)
  }

  // RPC 返回的是数组,取第一个元素
  return data && data.length > 0 ? data[0] : null
}

/**
 * 生成向量嵌入
 */
async function generateEmbedding(content: string): Promise<number[]> {
  try {
    // 使用 vectorClient 生成向量
    // 不指定 provider，让 vectorClient 根据环境变量自动选择
    // (USE_HIGH_PERFORMANCE_EMBEDDINGS=true 时使用 dashscope，否则使用 openai)
    const embedding = await vectorClient.generate(content)

    return embedding
  } catch (error) {
    throw new Error(`生成向量失败: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * 存储向量到数据库
 */
async function storeEmbedding(
  entityType: string,
  entityId: string,
  embedding: number[],
  contentHash: string,
  createdBy: string
): Promise<void> {
  const { error } = await supabase
    .from('vector_embeddings')
    .insert({
      entity_type: entityType,
      entity_id: entityId,
      embedding: `[${embedding.join(',')}]` as any,  // pgvector 格式
      model: 'text-embedding-3-small',
      content_hash: contentHash,
      created_by: createdBy
    })

  if (error) {
    // 如果是唯一约束冲突，更新现有记录
    if (error.code === '23505') {
      const { error: updateError } = await supabase
        .from('vector_embeddings')
        .update({
          embedding: `[${embedding.join(',')}]` as any,
          content_hash: contentHash,
          updated_at: new Date().toISOString()
        })
        .eq('entity_type', entityType)
        .eq('entity_id', entityId)

      if (updateError) {
        throw new Error(`更新向量失败: ${updateError.message}`)
      }
    } else {
      throw new Error(`存储向量失败: ${error.message}`)
    }
  }
}

/**
 * 标记任务完成
 */
async function completeJob(jobId: string, processingTime: number): Promise<void> {
  const { error } = await supabase.rpc('complete_embedding_job', {
    p_job_id: jobId,
    p_processing_time_ms: processingTime
  })

  if (error) {
    throw new Error(`标记任务完成失败: ${error.message}`)
  }
}

/**
 * 标记任务失败
 */
async function failJob(jobId: string, errorMessage: string): Promise<void> {
  const { error } = await supabase.rpc('fail_embedding_job', {
    p_job_id: jobId,
    p_error_message: errorMessage
  })

  if (error) {
    console.error(`⚠️  标记任务失败失败: ${error.message}`)
  }
}

/**
 * 处理单个任务
 */
async function processJob(job: any): Promise<boolean> {
  const startTime = Date.now()

  try {
    console.log(`\n🔄 处理任务: ${job.entity_type}/${job.entity_id}`)
    console.log(`   优先级: ${job.priority}, 内容: ${job.content.substring(0, 50)}...`)

    // 1. 生成向量
    const embedding = await generateEmbedding(job.content)
    console.log(`   ✅ 向量生成成功 (${embedding.length} 维)`)

    // 2. 存储向量
    await storeEmbedding(
      job.entity_type,
      job.entity_id,
      embedding,
      job.content_hash,
      job.created_by
    )
    console.log(`   ✅ 向量存储成功`)

    // 3. 标记任务完成
    const processingTime = Date.now() - startTime
    await completeJob(job.id, processingTime)
    console.log(`   ✅ 任务完成 (耗时: ${processingTime}ms)`)

    // 更新统计
    stats.successful++

    return true
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    console.error(`   ❌ 任务处理失败: ${errorMessage}`)

    // 记录错误
    stats.errors.push({
      jobId: job.id,
      error: errorMessage
    })

    // 标记任务失败（会自动触发重试逻辑）
    await failJob(job.id, errorMessage)

    stats.failed++
    return false
  }
}

/**
 * 处理批次任务
 */
async function processBatch(): Promise<number> {
  let processedCount = 0

  for (let i = 0; i < CONFIG.batchSize; i++) {
    // 检查是否达到限制
    if (CONFIG.limit && stats.total >= CONFIG.limit) {
      console.log(`\n⚠️  已达到处理限制: ${CONFIG.limit}`)
      break
    }

    // 获取下一个任务
    const job = await getNextJob()

    if (!job || !job.id) {
      console.log(`\nℹ️  没有更多待处理任务`)
      break
    }

    stats.total++

    // 处理任务
    await processJob(job)
    processedCount++
  }

  return processedCount
}

/**
 * 主处理循环
 */
async function processLoop(): Promise<void> {
  console.log('╔════════════════════════════════════════════════╗')
  console.log('║  Embedding Job Processor                      ║')
  console.log('╚════════════════════════════════════════════════╝\n')

  console.log('📋 配置:')
  console.log(`   批次大小: ${CONFIG.batchSize}`)
  console.log(`   处理限制: ${CONFIG.limit || '无限制'}`)
  console.log(`   持续模式: ${CONFIG.continuous ? '是' : '否'}`)
  console.log(`   轮询间隔: ${CONFIG.pollInterval}ms`)

  do {
    const processedCount = await processBatch()

    // 如果是持续模式且本批次处理了任务，继续下一批次
    if (CONFIG.continuous && processedCount > 0) {
      console.log(`\n⏸️  等待 ${CONFIG.pollInterval}ms 后继续...`)
      await new Promise(resolve => setTimeout(resolve, CONFIG.pollInterval))
    } else if (processedCount === 0) {
      // 没有任务了
      break
    }

  } while (CONFIG.continuous)

  // 打印统计信息
  printStats()
}

/**
 * 打印统计信息
 */
function printStats(): void {
  const duration = ((Date.now() - stats.startTime) / 1000).toFixed(2)

  console.log('\n╔════════════════════════════════════════════════╗')
  console.log('║  处理完成统计                                  ║')
  console.log('╚════════════════════════════════════════════════╝\n')

  console.log(`📊 任务统计:`)
  console.log(`   总处理数: ${stats.total}`)
  console.log(`   成功: ${stats.successful} ✅`)
  console.log(`   失败: ${stats.failed} ❌`)
  console.log(`   跳过: ${stats.skipped} ⏭️`)

  console.log(`\n⏱️  性能统计:`)
  console.log(`   总耗时: ${duration}s`)
  console.log(`   平均速度: ${(stats.total / parseFloat(duration)).toFixed(2)} 任务/秒`)

  if (stats.errors.length > 0) {
    console.log(`\n⚠️  错误列表 (前10个):`)
    stats.errors.slice(0, 10).forEach((err, index) => {
      console.log(`   ${index + 1}. ${err.jobId.slice(0, 8)}...: ${err.error}`)
    })
  }

  console.log(`\n✅ 处理完成!`)
}

/**
 * 解析命令行参数
 */
function parseArgs(): void {
  const args = process.argv.slice(2)

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]

    if (arg === '--limit' && i + 1 < args.length) {
      CONFIG.limit = parseInt(args[i + 1])
      i++
    } else if (arg === '--continuous') {
      CONFIG.continuous = true
    } else if (arg === '--batch-size' && i + 1 < args.length) {
      CONFIG.batchSize = parseInt(args[i + 1])
      i++
    }
  }
}

// ============================================================================
// 主函数
// ============================================================================

async function main(): Promise<void> {
  try {
    // 解析命令行参数
    parseArgs()

    // 运行处理循环
    await processLoop()

    process.exit(0)
  } catch (error) {
    console.error('\n❌ 处理器执行失败:', error)
    process.exit(1)
  }
}

// 处理 SIGINT (Ctrl+C)
process.on('SIGINT', () => {
  console.log('\n\n⚠️  收到中断信号，正在优雅退出...')
  printStats()
  process.exit(0)
})

// 启动
main()
