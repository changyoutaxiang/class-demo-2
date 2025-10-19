#!/usr/bin/env tsx
/**
 * 诊断任务责任人功能问题
 * 测试任务ID: 0369c01b-ef08-42f5-85ce-e73cfe41e408
 */

import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient<Database>(supabaseUrl, supabaseServiceKey)

async function diagnose() {
  const taskId = '0369c01b-ef08-42f5-85ce-e73cfe41e408'
  const userId = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482' // 当前登录用户

  console.log('\n🔍 诊断任务责任人功能问题...')
  console.log('=' .repeat(60))
  console.log(`任务ID: ${taskId}`)
  console.log(`用户ID: ${userId}`)
  console.log('=' .repeat(60))

  // 1. 检查任务是否存在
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

  // 2. 检查项目是否存在
  console.log('\n📌 步骤 2: 检查项目')
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('id, name, created_by')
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

  // 3. 检查用户是否在 public.users 表中
  console.log('\n📌 步骤 3: 检查用户')
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, name, email')
    .eq('id', userId)
    .maybeSingle()

  if (userError) {
    console.error('❌ 查询用户失败:', userError)
    return
  }

  if (!user) {
    console.error('❌ 用户不在 public.users 表中')
    return
  }

  console.log('✅ 用户存在:')
  console.log('   ID:', user.id)
  console.log('   名称:', user.name)
  console.log('   邮箱:', user.email)

  // 4. 检查项目成员记录
  console.log('\n📌 步骤 4: 检查项目成员')
  const { data: members, error: membersError } = await supabase
    .from('project_members')
    .select('user_id, role')
    .eq('project_id', task.project_id)

  if (membersError) {
    console.error('❌ 查询项目成员失败:', membersError)
    return
  }

  if (!members || members.length === 0) {
    console.error('❌ 项目没有任何成员')
    return
  }

  console.log(`✅ 项目有 ${members.length} 个成员:`)
  members.forEach(member => {
    console.log(`   - ${member.user_id} (${member.role})`)
  })

  // 5. 检查当前用户是否是成员
  console.log('\n📌 步骤 5: 检查权限')
  const isUserMember = members.some(m => m.user_id === userId)

  if (!isUserMember) {
    console.error('❌ 当前用户不是项目成员!')
    console.error('   这就是 403 错误的原因')
    return
  }

  console.log('✅ 当前用户是项目成员')

  // 6. 模拟 API 调用
  console.log('\n📌 步骤 6: 模拟 API 调用流程')

  // 6.1 /api/project-members?project_id=xxx
  console.log('\n6.1 模拟 /api/project-members')
  const { data: membersList, error: membersListError } = await supabase
    .from('project_members')
    .select('*')
    .eq('project_id', task.project_id)

  if (membersListError) {
    console.error('   ❌ 查询失败:', membersListError)
  } else {
    const isInList = membersList?.some(m => m.user_id === userId)
    console.log(`   ✅ 查询成功: ${membersList?.length} 个成员`)
    console.log(`   当前用户在列表中: ${isInList ? 'YES' : 'NO'}`)
  }

  // 6.2 /api/task-assignees?task_id=xxx
  console.log('\n6.2 模拟 /api/task-assignees')

  // 先检查任务存在且有权限
  const { data: taskCheck, error: taskCheckError } = await supabase
    .from('tasks')
    .select('project_id, created_by')
    .eq('id', taskId)
    .maybeSingle()

  if (taskCheckError) {
    console.error('   ❌ 查询任务失败:', taskCheckError)
  } else if (!taskCheck) {
    console.error('   ❌ 任务不存在')
  } else {
    console.log('   ✅ 任务存在')

    // 检查权限
    const { data: memberCheck, error: memberCheckError } = await supabase
      .from('project_members')
      .select('user_id')
      .eq('project_id', taskCheck.project_id)
      .eq('user_id', userId)
      .maybeSingle()

    if (memberCheckError) {
      console.error('   ❌ 权限检查失败:', memberCheckError)
    } else if (!memberCheck) {
      console.error('   ❌ 权限检查失败: 用户不是项目成员')
    } else {
      console.log('   ✅ 权限检查通过')
    }
  }

  // 7. 总结
  console.log('\n' + '='.repeat(60))
  console.log('📊 诊断总结')
  console.log('='.repeat(60))

  const checks = {
    '任务存在': !!task,
    '项目存在': !!project,
    '用户在 public.users': !!user,
    '项目有成员': members && members.length > 0,
    '用户是项目成员': isUserMember,
  }

  Object.entries(checks).forEach(([key, value]) => {
    console.log(`${value ? '✅' : '❌'} ${key}`)
  })

  if (Object.values(checks).every(v => v)) {
    console.log('\n✅ 所有检查通过!API 应该能正常工作')
    console.log('如果仍然报错,可能是:')
    console.log('   1. Vercel 部署还没更新(等待3-5分钟)')
    console.log('   2. 浏览器缓存未清除(强制刷新: Ctrl/Cmd + Shift + R)')
    console.log('   3. Session/Cookie 过期(重新登录)')
  } else {
    console.log('\n❌ 发现问题!需要修复未通过的检查项')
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
