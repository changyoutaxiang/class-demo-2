#!/usr/bin/env tsx

/**
 * 重置卡住的任务 (processing 状态超过 5 分钟的)
 */

import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

async function resetStuckJobs() {
  console.log('🔄 重置卡住的任务...\n')

  // 找出 processing 状态超过 5 分钟的任务
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()

  const { data: stuckJobs } = await supabase
    .from('embedding_jobs')
    .select('id, entity_type, entity_id, updated_at')
    .eq('status', 'processing')
    .lt('updated_at', fiveMinutesAgo)

  if (!stuckJobs || stuckJobs.length === 0) {
    console.log('✅ 没有发现卡住的任务')

    // 但是检查所有 processing 任务
    const { data: allProcessing } = await supabase
      .from('embedding_jobs')
      .select('id, entity_type, updated_at')
      .eq('status', 'processing')

    if (allProcessing && allProcessing.length > 0) {
      console.log(`\n⚠️  发现 ${allProcessing.length} 个 processing 任务:`)
      allProcessing.forEach(job => {
        console.log(`   - ${job.entity_type} | 更新于 ${job.updated_at}`)
      })

      console.log('\n是否重置所有 processing 任务? (不管时间)')
      console.log('执行: UPDATE embedding_jobs SET status = \'pending\' WHERE status = \'processing\'')

      // 直接重置所有 processing
      const { error } = await supabase
        .from('embedding_jobs')
        .update({ status: 'pending', updated_at: new Date().toISOString() })
        .eq('status', 'processing')

      if (error) {
        console.error('❌ 重置失败:', error)
      } else {
        console.log(`✅ 成功重置 ${allProcessing.length} 个任务`)
      }
    }
    return
  }

  console.log(`找到 ${stuckJobs.length} 个卡住的任务:`)
  stuckJobs.forEach(job => {
    console.log(`   - ${job.entity_type}/${job.entity_id}`)
    console.log(`     最后更新: ${job.updated_at}`)
  })

  // 重置为 pending
  const { error } = await supabase
    .from('embedding_jobs')
    .update({ status: 'pending', updated_at: new Date().toISOString() })
    .eq('status', 'processing')
    .lt('updated_at', fiveMinutesAgo)

  if (error) {
    console.error('❌ 重置失败:', error)
    return
  }

  console.log(`\n✅ 成功重置 ${stuckJobs.length} 个卡住的任务`)
}

resetStuckJobs()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('❌ 错误:', err)
    process.exit(1)
  })
