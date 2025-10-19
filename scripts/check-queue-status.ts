#!/usr/bin/env tsx

/**
 * 检查队列状态脚本
 */

import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

async function checkQueueStatus() {
  console.log('📊 检查队列状态...\n')

  // 1. 统计各状态任务数量
  const { data: stats, error: statsError } = await supabase
    .from('embedding_jobs')
    .select('status', { count: 'exact' })

  if (statsError) {
    console.error('❌ 查询统计失败:', statsError)
    return
  }

  // 按状态分组统计
  const { data: groupedStats, error: groupError } = await supabase
    .from('embedding_jobs')
    .select('status')
    .then(result => {
      if (result.error) return { data: null, error: result.error }

      const groups = result.data.reduce((acc, row) => {
        acc[row.status] = (acc[row.status] || 0) + 1
        return acc
      }, {} as Record<string, number>)

      return { data: groups, error: null }
    })

  if (groupError) {
    console.error('❌ 分组统计失败:', groupError)
    return
  }

  console.log('📈 状态统计:')
  console.log(`   pending: ${groupedStats?.pending || 0}`)
  console.log(`   processing: ${groupedStats?.processing || 0}`)
  console.log(`   completed: ${groupedStats?.completed || 0}`)
  console.log(`   failed: ${groupedStats?.failed || 0}`)
  console.log(`   总计: ${Object.values(groupedStats || {}).reduce((a, b) => a + b, 0)}`)
  console.log('')

  // 2. 显示优先级分布
  const { data: priorityDist } = await supabase
    .from('embedding_jobs')
    .select('priority, status')

  if (priorityDist) {
    const priorityGroups = priorityDist.reduce((acc, row) => {
      const key = `P${row.priority}`
      acc[key] = (acc[key] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    console.log('🎯 优先级分布:')
    Object.entries(priorityGroups)
      .sort()
      .forEach(([priority, count]) => {
        console.log(`   ${priority}: ${count}`)
      })
    console.log('')
  }

  // 3. 显示实体类型分布
  const { data: entityDist } = await supabase
    .from('embedding_jobs')
    .select('entity_type, status')

  if (entityDist) {
    const entityGroups = entityDist.reduce((acc, row) => {
      acc[row.entity_type] = (acc[row.entity_type] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    console.log('📦 实体类型分布:')
    Object.entries(entityGroups).forEach(([type, count]) => {
      console.log(`   ${type}: ${count}`)
    })
    console.log('')
  }

  // 4. 显示最新的几个任务
  const { data: recentJobs } = await supabase
    .from('embedding_jobs')
    .select('id, entity_type, status, priority, created_at')
    .order('created_at', { ascending: false })
    .limit(5)

  if (recentJobs && recentJobs.length > 0) {
    console.log('🕐 最近创建的任务:')
    recentJobs.forEach(job => {
      console.log(`   ${job.entity_type} | ${job.status} | P${job.priority} | ${job.created_at}`)
    })
    console.log('')
  }

  // 5. 检查是否有 pending 任务
  const { data: pendingJobs, count: pendingCount } = await supabase
    .from('embedding_jobs')
    .select('*', { count: 'exact' })
    .eq('status', 'pending')
    .limit(3)

  console.log(`📋 待处理任务: ${pendingCount || 0} 个`)
  if (pendingJobs && pendingJobs.length > 0) {
    console.log('前3个待处理任务:')
    pendingJobs.forEach(job => {
      console.log(`   - ${job.entity_type}/${job.entity_id} (P${job.priority})`)
    })
  }
}

checkQueueStatus()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('❌ 错误:', err)
    process.exit(1)
  })
