#!/usr/bin/env tsx

/**
 * S1.5 批量回填历史数据脚本
 *
 * 功能:
 * - 扫描所有未生成向量的笔记本/项目/任务
 * - 批量创建向量生成任务
 * - 支持分批处理和进度监控
 * - 目标: 将覆盖率从 <15% 提升到 80%+
 */

import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

// 环境变量验证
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
const CONFIG = {
  // 批次大小 (避免一次性创建太多任务)
  BATCH_SIZE: 50,

  // 每批之间的延迟 (ms)
  BATCH_DELAY: 1000,

  // 是否跳过已有失败任务的记录
  SKIP_FAILED: false,

  // 是否强制重新生成 (即使已有向量)
  FORCE_REGENERATE: false,

  // 任务优先级 (1=最高, 5=最低，必须符合数据库 CHECK 约束)
  PRIORITY: {
    notebook: 2,  // 笔记本高优先级
    project: 3,   // 项目普通优先级
    task: 4       // 任务低优先级（历史数据回填）
  }
}

// 统计信息
interface BackfillStats {
  notebooks: { total: number; missing: number; created: number; skipped: number }
  projects: { total: number; missing: number; created: number; skipped: number }
  tasks: { total: number; missing: number; created: number; skipped: number }
  errors: string[]
}

const stats: BackfillStats = {
  notebooks: { total: 0, missing: 0, created: 0, skipped: 0 },
  projects: { total: 0, missing: 0, created: 0, skipped: 0 },
  tasks: { total: 0, missing: 0, created: 0, skipped: 0 },
  errors: []
}

/**
 * 检查实体是否已有向量
 */
async function hasEmbedding(entityType: string, entityId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('vector_embeddings')
    .select('*', { count: 'exact', head: true })
    .eq('entity_type', entityType)
    .eq('entity_id', entityId)

  if (error) {
    console.error(`❌ 检查向量失败 [${entityType}:${entityId}]:`, error)
    return false
  }

  return (count ?? 0) > 0
}

/**
 * 检查是否有待处理或失败的任务
 */
async function hasPendingOrFailedJob(entityType: string, entityId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('embedding_jobs')
    .select('*', { count: 'exact', head: true })
    .eq('entity_type', entityType)
    .eq('entity_id', entityId)
    .in('status', ['pending', 'processing', 'failed'])

  if (error) {
    console.error(`❌ 检查任务失败 [${entityType}:${entityId}]:`, error)
    return false
  }

  return (count ?? 0) > 0
}

/**
 * 生成内容哈希 (SHA-256)
 */
async function generateContentHash(content: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(content)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  return hashHex
}

/**
 * 创建向量生成任务
 */
async function createEmbeddingJob(
  entityType: string,
  entityId: string,
  entityTitle: string,
  createdBy: string | null,
  priority: number
): Promise<boolean> {
  // ✅ 验证 created_by 不为空
  if (!createdBy) {
    const errorMsg = `创建任务失败 [${entityType}:${entityId}]: created_by 为空`
    console.error(`❌ ${errorMsg}`)
    stats.errors.push(errorMsg)
    return false
  }

  // 生成内容 (用于向量生成)
  const content = `[${entityType}] ${entityTitle}`

  // 生成内容哈希 (用于幂等性)
  const contentHash = await generateContentHash(content)

  const { error } = await supabase
    .from('embedding_jobs')
    .insert({
      entity_type: entityType,
      entity_id: entityId,
      status: 'pending',
      priority,
      content,
      content_hash: contentHash,
      created_by: createdBy  // 现在保证不为 null
    })

  if (error) {
    const errorMsg = `创建任务失败 [${entityType}:${entityId}]: ${error.message}`
    console.error(`❌ ${errorMsg}`)
    stats.errors.push(errorMsg)
    return false
  }

  return true
}

/**
 * 批量处理笔记本
 */
async function backfillNotebooks(): Promise<void> {
  console.log('\n📚 开始处理笔记本...')

  const { data: notebooks, error } = await supabase
    .from('notebooks')
    .select('id, created_by, title')
    .order('updated_at', { ascending: false })

  if (error) {
    console.error('❌ 获取笔记本列表失败:', error)
    stats.errors.push(`获取笔记本列表失败: ${error.message}`)
    return
  }

  if (!notebooks || notebooks.length === 0) {
    console.log('ℹ️  没有找到笔记本')
    return
  }

  stats.notebooks.total = notebooks.length
  console.log(`📊 共找到 ${notebooks.length} 个笔记本`)

  // 分批处理
  for (let i = 0; i < notebooks.length; i += CONFIG.BATCH_SIZE) {
    const batch = notebooks.slice(i, i + CONFIG.BATCH_SIZE)
    console.log(`\n🔄 处理批次 ${Math.floor(i / CONFIG.BATCH_SIZE) + 1}/${Math.ceil(notebooks.length / CONFIG.BATCH_SIZE)} (${batch.length} 个)`)

    for (const notebook of batch) {
      // ✅ 检查 created_by 是否为空
      if (!notebook.created_by) {
        console.warn(`⚠️  跳过 created_by 为空的笔记本: ${notebook.id}`)
        stats.notebooks.skipped++
        continue
      }

      // 检查是否已有向量
      if (!CONFIG.FORCE_REGENERATE && await hasEmbedding('notebook', notebook.id)) {
        stats.notebooks.skipped++
        continue
      }

      // 检查是否有待处理任务
      if (!CONFIG.FORCE_REGENERATE && await hasPendingOrFailedJob('notebook', notebook.id)) {
        stats.notebooks.skipped++
        continue
      }

      stats.notebooks.missing++

      // 创建任务
      const success = await createEmbeddingJob(
        'notebook',
        notebook.id,
        notebook.title,
        notebook.created_by,
        CONFIG.PRIORITY.notebook
      )

      if (success) {
        stats.notebooks.created++
        console.log(`  ✓ ${notebook.title}`)
      }
    }

    // 批次间延迟
    if (i + CONFIG.BATCH_SIZE < notebooks.length) {
      await new Promise(resolve => setTimeout(resolve, CONFIG.BATCH_DELAY))
    }
  }

  console.log(`\n📊 笔记本处理完成:`)
  console.log(`  总数: ${stats.notebooks.total}`)
  console.log(`  缺失向量: ${stats.notebooks.missing}`)
  console.log(`  已创建任务: ${stats.notebooks.created}`)
  console.log(`  跳过: ${stats.notebooks.skipped}`)
}

/**
 * 批量处理项目
 */
async function backfillProjects(): Promise<void> {
  console.log('\n📁 开始处理项目...')

  const { data: projects, error } = await supabase
    .from('projects')
    .select('id, created_by, name')
    .order('updated_at', { ascending: false })

  if (error) {
    console.error('❌ 获取项目列表失败:', error)
    stats.errors.push(`获取项目列表失败: ${error.message}`)
    return
  }

  if (!projects || projects.length === 0) {
    console.log('ℹ️  没有找到项目')
    return
  }

  stats.projects.total = projects.length
  console.log(`📊 共找到 ${projects.length} 个项目`)

  // 分批处理
  for (let i = 0; i < projects.length; i += CONFIG.BATCH_SIZE) {
    const batch = projects.slice(i, i + CONFIG.BATCH_SIZE)
    console.log(`\n🔄 处理批次 ${Math.floor(i / CONFIG.BATCH_SIZE) + 1}/${Math.ceil(projects.length / CONFIG.BATCH_SIZE)} (${batch.length} 个)`)

    for (const project of batch) {
      // ✅ 检查 created_by 是否为空
      if (!project.created_by) {
        console.warn(`⚠️  跳过 created_by 为空的项目: ${project.id}`)
        stats.projects.skipped++
        continue
      }

      if (!CONFIG.FORCE_REGENERATE && await hasEmbedding('project', project.id)) {
        stats.projects.skipped++
        continue
      }

      if (!CONFIG.FORCE_REGENERATE && await hasPendingOrFailedJob('project', project.id)) {
        stats.projects.skipped++
        continue
      }

      stats.projects.missing++

      const success = await createEmbeddingJob(
        'project',
        project.id,
        project.name,
        project.created_by,
        CONFIG.PRIORITY.project
      )

      if (success) {
        stats.projects.created++
        console.log(`  ✓ ${project.name}`)
      }
    }

    if (i + CONFIG.BATCH_SIZE < projects.length) {
      await new Promise(resolve => setTimeout(resolve, CONFIG.BATCH_DELAY))
    }
  }

  console.log(`\n📊 项目处理完成:`)
  console.log(`  总数: ${stats.projects.total}`)
  console.log(`  缺失向量: ${stats.projects.missing}`)
  console.log(`  已创建任务: ${stats.projects.created}`)
  console.log(`  跳过: ${stats.projects.skipped}`)
}

/**
 * 批量处理任务
 */
async function backfillTasks(): Promise<void> {
  console.log('\n✓ 开始处理任务...')

  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('id, created_by, name')
    .order('updated_at', { ascending: false })

  if (error) {
    console.error('❌ 获取任务列表失败:', error)
    stats.errors.push(`获取任务列表失败: ${error.message}`)
    return
  }

  if (!tasks || tasks.length === 0) {
    console.log('ℹ️  没有找到任务')
    return
  }

  stats.tasks.total = tasks.length
  console.log(`📊 共找到 ${tasks.length} 个任务`)

  // 分批处理
  for (let i = 0; i < tasks.length; i += CONFIG.BATCH_SIZE) {
    const batch = tasks.slice(i, i + CONFIG.BATCH_SIZE)
    console.log(`\n🔄 处理批次 ${Math.floor(i / CONFIG.BATCH_SIZE) + 1}/${Math.ceil(tasks.length / CONFIG.BATCH_SIZE)} (${batch.length} 个)`)

    for (const task of batch) {
      // ✅ 检查 created_by 是否为空
      if (!task.created_by) {
        console.warn(`⚠️  跳过 created_by 为空的任务: ${task.id}`)
        stats.tasks.skipped++
        continue
      }

      if (!CONFIG.FORCE_REGENERATE && await hasEmbedding('task', task.id)) {
        stats.tasks.skipped++
        continue
      }

      if (!CONFIG.FORCE_REGENERATE && await hasPendingOrFailedJob('task', task.id)) {
        stats.tasks.skipped++
        continue
      }

      stats.tasks.missing++

      const success = await createEmbeddingJob(
        'task',
        task.id,
        task.name,
        task.created_by,
        CONFIG.PRIORITY.task
      )

      if (success) {
        stats.tasks.created++
        console.log(`  ✓ ${task.name}`)
      }
    }

    if (i + CONFIG.BATCH_SIZE < tasks.length) {
      await new Promise(resolve => setTimeout(resolve, CONFIG.BATCH_DELAY))
    }
  }

  console.log(`\n📊 任务处理完成:`)
  console.log(`  总数: ${stats.tasks.total}`)
  console.log(`  缺失向量: ${stats.tasks.missing}`)
  console.log(`  已创建任务: ${stats.tasks.created}`)
  console.log(`  跳过: ${stats.tasks.skipped}`)
}

/**
 * 打印最终统计
 */
function printFinalStats(): void {
  console.log('\n' + '='.repeat(80))
  console.log('📊 批量回填完成统计')
  console.log('='.repeat(80))

  const totalEntities = stats.notebooks.total + stats.projects.total + stats.tasks.total
  const totalMissing = stats.notebooks.missing + stats.projects.missing + stats.tasks.missing
  const totalCreated = stats.notebooks.created + stats.projects.created + stats.tasks.created
  const totalSkipped = stats.notebooks.skipped + stats.projects.skipped + stats.tasks.skipped

  console.log('\n实体统计:')
  console.log(`  笔记本: ${stats.notebooks.total} 个 (缺失 ${stats.notebooks.missing}, 创建 ${stats.notebooks.created}, 跳过 ${stats.notebooks.skipped})`)
  console.log(`  项目:   ${stats.projects.total} 个 (缺失 ${stats.projects.missing}, 创建 ${stats.projects.created}, 跳过 ${stats.projects.skipped})`)
  console.log(`  任务:   ${stats.tasks.total} 个 (缺失 ${stats.tasks.missing}, 创建 ${stats.tasks.created}, 跳过 ${stats.tasks.skipped})`)

  console.log('\n汇总:')
  console.log(`  总实体数:    ${totalEntities}`)
  console.log(`  缺失向量:    ${totalMissing} (${((totalMissing / totalEntities) * 100).toFixed(1)}%)`)
  console.log(`  已创建任务:  ${totalCreated}`)
  console.log(`  跳过:        ${totalSkipped}`)

  if (stats.errors.length > 0) {
    console.log('\n⚠️  错误列表:')
    stats.errors.forEach((err, idx) => {
      console.log(`  ${idx + 1}. ${err}`)
    })
  }

  // 计算预期覆盖率
  const expectedCoverage = ((totalEntities - totalMissing + totalCreated) / totalEntities) * 100
  console.log(`\n🎯 预期向量覆盖率: ${expectedCoverage.toFixed(1)}% (目标 80%+)`)

  console.log('\n' + '='.repeat(80))
}

/**
 * 主函数
 */
async function main(): Promise<void> {
  console.log('🚀 开始批量回填历史数据...')
  console.log(`\n配置:`)
  console.log(`  批次大小: ${CONFIG.BATCH_SIZE}`)
  console.log(`  批次延迟: ${CONFIG.BATCH_DELAY}ms`)
  console.log(`  跳过失败: ${CONFIG.SKIP_FAILED}`)
  console.log(`  强制重新生成: ${CONFIG.FORCE_REGENERATE}`)

  const startTime = Date.now()

  try {
    // 按优先级顺序处理
    await backfillNotebooks()
    await backfillProjects()
    await backfillTasks()

    const endTime = Date.now()
    const duration = ((endTime - startTime) / 1000).toFixed(2)

    printFinalStats()
    console.log(`\n⏱️  总耗时: ${duration}s`)
    console.log('\n✅ 批量回填完成!')
    console.log('\n💡 提示: 使用 `npm run test:embedding-jobs` 监控任务执行状态')

  } catch (error) {
    console.error('\n❌ 批量回填失败:', error)
    process.exit(1)
  }
}

// 运行脚本
main()
