#!/usr/bin/env tsx
/**
 * 诊断用户邮箱冲突问题
 *
 * 使用方法:
 * npx tsx scripts/diagnose-user-conflict.ts
 */

import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ 缺少环境变量')
  process.exit(1)
}

const supabase = createClient<Database>(supabaseUrl, supabaseServiceKey)

async function diagnose() {
  console.log('\n🔍 诊断用户邮箱冲突问题...')
  console.log('=' .repeat(60))

  const targetUserId = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'

  // 1. 检查 auth.users 中的用户
  console.log('\n📌 步骤 1: 检查 auth.users 中的目标用户')
  const { data: authUser, error: authError } = await supabase.rpc('get_auth_user_info', {
    user_id: targetUserId
  }).single()

  if (authError) {
    console.log('⚠️  无法通过 RPC 查询,尝试直接查询...')
    // 备用方案:使用 service role 直接访问
    const { data, error } = await supabase.auth.admin.getUserById(targetUserId)

    if (error) {
      console.error('❌ 查询 auth.users 失败:', error)
      return
    }

    if (!data.user) {
      console.error('❌ auth.users 中不存在该用户')
      return
    }

    console.log('✅ auth.users 中的用户信息:')
    console.log('   ID:', data.user.id)
    console.log('   Email:', data.user.email)
    console.log('   Name:', data.user.user_metadata?.name || '(未设置)')
    console.log('   Created:', data.user.created_at)
  }

  // 2. 检查 public.users 中的所有用户
  console.log('\n📌 步骤 2: 检查 public.users 中的所有用户')
  const { data: publicUsers, error: publicError } = await supabase
    .from('users')
    .select('id, email, name, created_at')
    .order('created_at', { ascending: true })

  if (publicError) {
    console.error('❌ 查询 public.users 失败:', publicError)
    return
  }

  console.log(`✅ public.users 中共有 ${publicUsers?.length || 0} 个用户:`)
  publicUsers?.forEach((user, index) => {
    console.log(`   ${index + 1}. ${user.name} (${user.email})`)
    console.log(`      ID: ${user.id}`)
    console.log(`      创建时间: ${user.created_at}`)
  })

  // 3. 检查目标用户ID是否已在 public.users 中
  console.log('\n📌 步骤 3: 检查目标用户是否已在 public.users 中')
  const { data: existingUser, error: existingError } = await supabase
    .from('users')
    .select('id, email, name')
    .eq('id', targetUserId)
    .maybeSingle()

  if (existingError) {
    console.error('❌ 查询失败:', existingError)
    return
  }

  if (existingUser) {
    console.log('✅ 目标用户已存在于 public.users 表中:')
    console.log('   ID:', existingUser.id)
    console.log('   Email:', existingUser.email)
    console.log('   Name:', existingUser.name)
  } else {
    console.log('⚠️  目标用户不在 public.users 表中')
  }

  // 4. 检查邮箱是否被其他用户占用
  console.log('\n📌 步骤 4: 检查邮箱冲突')

  // 先获取 auth.users 中的邮箱
  const { data: authUserData } = await supabase.auth.admin.getUserById(targetUserId)
  const authEmail = authUserData?.user?.email

  if (authEmail) {
    const { data: emailUsers, error: emailError } = await supabase
      .from('users')
      .select('id, email, name')
      .eq('email', authEmail)

    if (emailError) {
      console.error('❌ 查询邮箱冲突失败:', emailError)
      return
    }

    if (emailUsers && emailUsers.length > 0) {
      console.log(`⚠️  邮箱 ${authEmail} 已被以下用户占用:`)
      emailUsers.forEach(user => {
        console.log(`   - ID: ${user.id}`)
        console.log(`     Name: ${user.name}`)
        console.log(`     Is Target User: ${user.id === targetUserId ? 'YES' : 'NO'}`)
      })
    } else {
      console.log('✅ 邮箱无冲突')
    }
  }

  // 5. 检查项目成员记录
  console.log('\n📌 步骤 5: 检查项目成员记录')
  const { data: memberCount, error: memberError } = await supabase
    .from('project_members')
    .select('project_id', { count: 'exact', head: true })
    .eq('user_id', targetUserId)

  if (memberError) {
    console.error('❌ 查询失败:', memberError)
  } else {
    console.log(`✅ 目标用户作为成员的项目数: ${memberCount || 0}`)
  }

  // 6. 检查项目创建者记录
  console.log('\n📌 步骤 6: 检查作为创建者的项目')
  const { data: projectCount, error: projectError } = await supabase
    .from('projects')
    .select('id', { count: 'exact', head: true })
    .eq('created_by', targetUserId)

  if (projectError) {
    console.error('❌ 查询失败:', projectError)
  } else {
    console.log(`✅ 目标用户创建的项目数: ${projectCount || 0}`)
  }

  // 7. 总结建议
  console.log('\n' + '='.repeat(60))
  console.log('📊 诊断总结和建议')
  console.log('='.repeat(60))

  const isInPublicUsers = !!existingUser
  const hasEmailConflict = emailUsers && emailUsers.length > 0 && !emailUsers.some(u => u.id === targetUserId)

  if (isInPublicUsers) {
    console.log('✅ 用户已在 public.users 表中,只需添加项目成员关系')
    console.log('\n建议操作:')
    console.log('   执行 SQL: 将该用户添加为其创建项目的成员')
    console.log('   (跳过同步 auth.users 步骤)')
  } else if (hasEmailConflict) {
    console.log('⚠️  邮箱冲突!同一邮箱已被其他用户ID占用')
    console.log('\n可能的原因:')
    console.log('   1. 之前使用备用用户(王东)填充了项目成员')
    console.log('   2. auth.users 和 public.users 数据不同步')
    console.log('\n建议操作:')
    console.log('   方案A: 使用现有的 public.users 记录(推荐)')
    console.log('   方案B: 修改 auth.users 中的邮箱为唯一值')
    console.log('   方案C: 删除 public.users 中的冲突记录(谨慎)')
  } else {
    console.log('✅ 可以安全地同步 auth.users 到 public.users')
    console.log('\n建议操作:')
    console.log('   1. 同步用户信息')
    console.log('   2. 添加项目成员关系')
  }

  console.log('\n' + '='.repeat(60))
}

diagnose()
  .then(() => {
    console.log('\n✅ 诊断完成')
    process.exit(0)
  })
  .catch(error => {
    console.error('\n❌ 诊断失败:', error)
    process.exit(1)
  })
