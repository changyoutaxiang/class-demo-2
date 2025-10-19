#!/usr/bin/env tsx

/**
 * 直接测试 RPC 函数
 */

import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

async function testRPC() {
  console.log('🔍 测试 RPC 函数调用...\n')

  // 1. 测试 get_next_embedding_job
  console.log('1️⃣ 测试 get_next_embedding_job()...')
  const { data, error } = await supabase.rpc('get_next_embedding_job', {
    p_user_id: null
  })

  if (error) {
    console.error('❌ RPC 调用失败:', error)
    console.error('   错误代码:', error.code)
    console.error('   错误消息:', error.message)
    console.error('   错误详情:', error.details)
    console.error('   错误提示:', error.hint)
  } else {
    console.log('✅ RPC 调用成功')
    console.log('   返回数据:', JSON.stringify(data, null, 2))
  }

  console.log('\n2️⃣ 检查队列状态...')
  const { data: stats } = await supabase
    .from('embedding_jobs')
    .select('status, count:id.count()', { count: 'exact' })
    .eq('status', 'pending')
    .single()

  console.log('   pending 任务数:', stats)

  // 3. 直接查询一个 pending 任务
  console.log('\n3️⃣ 直接查询 pending 任务...')
  const { data: pendingJobs } = await supabase
    .from('embedding_jobs')
    .select('*')
    .eq('status', 'pending')
    .order('priority', { ascending: true })
    .order('created_at', { ascending: true })
    .limit(1)

  if (pendingJobs && pendingJobs.length > 0) {
    console.log('   找到任务:', {
      id: pendingJobs[0].id,
      entity_type: pendingJobs[0].entity_type,
      priority: pendingJobs[0].priority,
      created_by: pendingJobs[0].created_by
    })
  } else {
    console.log('   ⚠️  没有找到 pending 任务')
  }
}

testRPC()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('❌ 错误:', err)
    process.exit(1)
  })
