#!/usr/bin/env tsx
/**
 * 检查生产数据库中 projects.owner 字段的实际数据格式
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function checkOwnerData() {
  console.log('\n🔍 检查 projects.owner 字段数据格式...')
  console.log('=' .repeat(60))

  // 查询前5个项目的 owner 字段
  const { data: projects, error } = await supabase
    .from('projects')
    .select('id, name, owner, created_by')
    .order('created_at', { ascending: false })
    .limit(5)

  if (error) {
    console.error('❌ 查询失败:', error)
    return
  }

  if (!projects || projects.length === 0) {
    console.log('⚠️  没有找到项目')
    return
  }

  console.log(`✅ 找到 ${projects.length} 个项目:\n`)

  projects.forEach((project, index) => {
    console.log(`${index + 1}. ${project.name}`)
    console.log(`   项目ID: ${project.id}`)
    console.log(`   created_by: ${project.created_by}`)
    console.log(`   owner 字段:`)
    console.log(`     - 类型: ${typeof project.owner}`)
    console.log(`     - 值: ${JSON.stringify(project.owner, null, 2)}`)

    // 尝试解析
    if (typeof project.owner === 'string') {
      try {
        const parsed = JSON.parse(project.owner)
        console.log(`     - JSON解析结果: ${JSON.stringify(parsed, null, 2)}`)
      } catch {
        console.log(`     - JSON解析失败(普通字符串)`)
      }
    }

    console.log('')
  })

  console.log('=' .repeat(60))
}

checkOwnerData()
  .then(() => {
    console.log('\n✅ 检查完成')
    process.exit(0)
  })
  .catch(error => {
    console.error('\n❌ 检查失败:', error)
    process.exit(1)
  })
