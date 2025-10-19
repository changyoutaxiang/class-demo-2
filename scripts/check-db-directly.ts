#!/usr/bin/env tsx
/**
 * 直接连接数据库检查 project_members 表
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

async function checkDatabase() {
  console.log('\n🔍 直接检查数据库...')
  console.log('=' .repeat(60))

  // 使用 service role key 绕过 RLS
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  })

  const projectId = 'a05f208d-7912-475b-bdd6-b595a9791315'
  const userId = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'

  // 检查 1: project_members 表结构
  console.log('\n📌 检查 1: project_members 表是否存在')
  const { data: tables, error: tablesError } = await supabase
    .from('project_members')
    .select('*')
    .limit(1)

  if (tablesError) {
    console.error('❌ 表不存在或无法访问:', tablesError.message)
    return
  }

  console.log('✅ 表存在')

  // 检查 2: 查询指定项目的成员
  console.log('\n📌 检查 2: 查询项目成员')
  console.log('   项目 ID:', projectId)

  const { data: members, error: membersError } = await supabase
    .from('project_members')
    .select('*')
    .eq('project_id', projectId)

  if (membersError) {
    console.error('❌ 查询错误:')
    console.error(JSON.stringify(membersError, null, 2))
    return
  }

  console.log('✅ 查询成功')
  console.log('   成员数量:', members?.length || 0)

  if (members && members.length > 0) {
    console.log('\n   成员列表:')
    members.forEach((m, i) => {
      console.log(`   ${i + 1}. user_id: ${m.user_id}`)
      console.log(`      role: ${m.role}`)
      console.log(`      joined_at: ${m.joined_at}`)
    })

    // 检查当前用户
    const currentUserMember = members.find(m => m.user_id === userId)
    if (currentUserMember) {
      console.log('\n✅ 当前用户是项目成员:')
      console.log('   user_id:', currentUserMember.user_id)
      console.log('   role:', currentUserMember.role)
    } else {
      console.log('\n❌ 当前用户不是项目成员')
      console.log('   当前用户 ID:', userId)
      console.log('   成员 IDs:', members.map(m => m.user_id).join(', '))
    }
  } else {
    console.log('\n❌ 项目没有成员!')
  }

  // 检查 3: 检查用户是否在 users 表
  console.log('\n📌 检查 3: 用户是否在 users 表')
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, email, name')
    .eq('id', userId)
    .single()

  if (userError || !user) {
    console.log('❌ 用户不在 users 表:', userId)
  } else {
    console.log('✅ 用户存在:')
    console.log('   ID:', user.id)
    console.log('   邮箱:', user.email)
    console.log('   姓名:', user.name)
  }

  // 检查 4: 检查 auth.users
  console.log('\n📌 检查 4: 检查 auth.users')
  const { data: authData, error: authError } = await supabase.auth.admin.getUserById(userId)

  if (authError || !authData.user) {
    console.log('❌ 用户不在 auth.users:', userId)
  } else {
    console.log('✅ 用户存在于 auth.users:')
    console.log('   ID:', authData.user.id)
    console.log('   邮箱:', authData.user.email)
  }

  // 检查 5: 检查项目本身
  console.log('\n📌 检查 5: 检查项目')
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('id, name, created_by, owner')
    .eq('id', projectId)
    .single()

  if (projectError || !project) {
    console.log('❌ 项目不存在:', projectId)
  } else {
    console.log('✅ 项目存在:')
    console.log('   ID:', project.id)
    console.log('   名称:', project.name)
    console.log('   创建者:', project.created_by)
    console.log('   Owner:', project.owner)
    console.log('   创建者 = 当前用户?', project.created_by === userId ? '✅' : '❌')
  }

  console.log('\n' + '='.repeat(60))
}

checkDatabase()
  .then(() => {
    console.log('✅ 检查完成\n')
    process.exit(0)
  })
  .catch(error => {
    console.error('❌ 错误:', error)
    process.exit(1)
  })
