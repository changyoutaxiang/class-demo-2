#!/usr/bin/env tsx
/**
 * 检查项目成员数据
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

async function checkProjectMembers() {
  console.log('\n🔍 检查项目成员数据...')
  console.log('=' .repeat(60))

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  })

  // 查询所有用户
  const { data: users, error: usersError } = await supabase
    .from('users')
    .select('id, email, name, status')
    .order('created_at')

  if (usersError) {
    console.error('❌ 查询用户失败:', usersError)
    return
  }

  console.log(`\n找到 ${users?.length || 0} 个用户:\n`)
  users?.forEach((user, i) => {
    console.log(`${i + 1}. ${user.name} (${user.email})`)
    console.log(`   ID: ${user.id}`)
    console.log(`   状态: ${user.status}`)
    console.log()
  })

  // 查询示例项目的成员
  const projectId = 'a05f208d-7912-475b-bdd6-b595a9791315'

  console.log('=' .repeat(60))
  console.log(`检查项目成员 (项目ID: ${projectId})`)
  console.log('=' .repeat(60))

  const { data: members, error: membersError } = await supabase
    .from('project_members')
    .select(`
      id,
      project_id,
      user_id,
      role,
      joined_at,
      user:user_id (
        id,
        name,
        email,
        status
      )
    `)
    .eq('project_id', projectId)

  if (membersError) {
    console.error('❌ 查询项目成员失败:', membersError)
    return
  }

  console.log(`\n项目有 ${members?.length || 0} 个成员:\n`)
  members?.forEach((member, i) => {
    console.log(`${i + 1}. ${member.user?.name} (${member.user?.email})`)
    console.log(`   用户ID: ${member.user_id}`)
    console.log(`   角色: ${member.role}`)
    console.log(`   状态: ${member.user?.status}`)
    console.log(`   加入时间: ${member.joined_at}`)
    console.log()
  })

  // 检查所有项目
  console.log('=' .repeat(60))
  console.log('检查所有项目的成员数量')
  console.log('=' .repeat(60))

  const { data: projects, error: projectsError } = await supabase
    .from('projects')
    .select('id, name, created_by')
    .order('created_at', { ascending: false })
    .limit(10)

  if (projectsError) {
    console.error('❌ 查询项目失败:', projectsError)
    return
  }

  console.log('\n最近10个项目:\n')

  for (const project of projects || []) {
    const { data: projectMembers } = await supabase
      .from('project_members')
      .select('user_id, role')
      .eq('project_id', project.id)

    console.log(`📁 ${project.name}`)
    console.log(`   项目ID: ${project.id}`)
    console.log(`   创建者: ${project.created_by}`)
    console.log(`   成员数: ${projectMembers?.length || 0}`)

    if (projectMembers && projectMembers.length > 0) {
      projectMembers.forEach(m => {
        console.log(`     - ${m.user_id} (${m.role})`)
      })
    }
    console.log()
  }

  console.log('=' .repeat(60))
}

checkProjectMembers()
  .then(() => {
    console.log('✅ 检查完成\n')
    process.exit(0)
  })
  .catch(error => {
    console.error('❌ 错误:', error)
    process.exit(1)
  })
