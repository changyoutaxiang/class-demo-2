#!/usr/bin/env tsx
/**
 * 诊断特定任务的问题
 * 任务ID: 5f5b4144-1d2e-4485-887d-20763057e6e6
 */

import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient<Database>(supabaseUrl, supabaseServiceKey)

async function diagnose() {
  const taskId = '5f5b4144-1d2e-4485-887d-20763057e6e6'
  const userId = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'

  console.log('\n🔍 诊断任务问题...')
  console.log('=' .repeat(60))
  console.log(`任务ID: ${taskId}`)
  console.log(`用户ID: ${userId}`)
  console.log('=' .repeat(60))

  // 1. 检查任务
  console.log('\n📌 步骤 1: 检查任务')
  const { data: task, error: taskError } = await supabase
    .from('tasks')
    .select('id, name, project_id, created_by')
    .eq('id', taskId)
    .maybeSingle()

  if (taskError) {
    console.error('❌ 查询任务失败:', taskError)
    return
  }

  if (!task) {
    console.error('❌ 任务不存在')
    return
  }

  console.log('✅ 任务存在:')
  console.log('   名称:', task.name)
  console.log('   项目ID:', task.project_id)
  console.log('   创建者:', task.created_by)

  // 2. 检查项目
  console.log('\n📌 步骤 2: 检查项目')
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('id, name, created_by, owner')
    .eq('id', task.project_id)
    .maybeSingle()

  if (projectError) {
    console.error('❌ 查询项目失败:', projectError)
    return
  }

  if (!project) {
    console.error('❌ 项目不存在')
    return
  }

  console.log('✅ 项目存在:')
  console.log('   名称:', project.name)
  console.log('   创建者:', project.created_by)
  console.log('   Owner:', project.owner)

  // 3. 检查项目成员
  console.log('\n📌 步骤 3: 检查项目成员')
  const { data: members, error: membersError } = await supabase
    .from('project_members')
    .select('*')
    .eq('project_id', task.project_id)

  if (membersError) {
    console.error('❌ 查询项目成员失败:', membersError)
    return
  }

  console.log(`项目成员数量: ${members?.length || 0}`)

  if (!members || members.length === 0) {
    console.error('❌ 项目没有任何成员!')
    console.error('   这就是 400/403 错误的根源!')

    // 显示解决方案
    console.log('\n💡 解决方案:')
    console.log('需要执行以下 SQL:')
    console.log('')
    console.log(`INSERT INTO project_members (project_id, user_id, role, joined_at, created_at, updated_at)`)
    console.log(`VALUES (`)
    console.log(`  '${task.project_id}',`)
    console.log(`  '${project.created_by}',`)
    console.log(`  'owner',`)
    console.log(`  NOW(),`)
    console.log(`  NOW(),`)
    console.log(`  NOW()`)
    console.log(`);`)
    return
  }

  console.log('成员列表:')
  members.forEach(member => {
    console.log(`   - ${member.user_id} (${member.role})`)
  })

  // 4. 检查当前用户是否是成员
  console.log('\n📌 步骤 4: 检查当前用户权限')
  const isUserMember = members.some(m => m.user_id === userId)

  if (!isUserMember) {
    console.error('❌ 当前用户不是项目成员!')

    // 显示解决方案
    console.log('\n💡 解决方案:')
    console.log('需要执行以下 SQL:')
    console.log('')
    console.log(`INSERT INTO project_members (project_id, user_id, role, joined_at, created_at, updated_at)`)
    console.log(`VALUES (`)
    console.log(`  '${task.project_id}',`)
    console.log(`  '${userId}',`)
    console.log(`  'owner',`)
    console.log(`  NOW(),`)
    console.log(`  NOW(),`)
    console.log(`  NOW()`)
    console.log(`);`)
    return
  }

  console.log('✅ 当前用户是项目成员')

  // 5. 检查所有项目的成员情况
  console.log('\n📌 步骤 5: 检查所有项目的成员记录')

  const { data: allProjects, error: allProjectsError } = await supabase
    .from('projects')
    .select('id, name, created_by')
    .order('created_at', { ascending: false })
    .limit(10)

  if (!allProjectsError && allProjects) {
    console.log('\n最近10个项目的成员状态:')

    for (const proj of allProjects) {
      const { data: projMembers } = await supabase
        .from('project_members')
        .select('user_id')
        .eq('project_id', proj.id)

      const hasMember = projMembers && projMembers.length > 0
      const hasCreatorAsMember = projMembers?.some(m => m.user_id === proj.created_by)

      console.log(`   ${hasMember ? (hasCreatorAsMember ? '✅' : '⚠️ ') : '❌'} ${proj.name}`)
      console.log(`      成员数: ${projMembers?.length || 0}`)
      if (!hasCreatorAsMember && hasMember) {
        console.log(`      ⚠️  创建者(${proj.created_by})不是成员`)
      }
    }
  }

  console.log('\n' + '='.repeat(60))
}

diagnose()
  .then(() => {
    console.log('✅ 诊断完成\n')
    process.exit(0)
  })
  .catch(error => {
    console.error('❌ 诊断失败:', error)
    process.exit(1)
  })
