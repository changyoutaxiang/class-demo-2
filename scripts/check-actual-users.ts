#!/usr/bin/env tsx
/**
 * 检查 public.users 表的实际用户数据
 */

import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient<Database>(supabaseUrl, supabaseServiceKey)

async function checkUsers() {
  console.log('\n🔍 检查 public.users 表实际数据...')
  console.log('=' .repeat(60))

  // 1. 查询所有用户
  const { data: users, error } = await supabase
    .from('users')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) {
    console.error('❌ 查询失败:', error)
    return
  }

  if (!users || users.length === 0) {
    console.log('⚠️  public.users 表是空的!')
    return
  }

  console.log(`✅ public.users 表中共有 ${users.length} 个用户:\n`)

  users.forEach((user, index) => {
    console.log(`${index + 1}. ${user.name || '(无名称)'}`)
    console.log(`   ID: ${user.id}`)
    console.log(`   Email: ${user.email}`)
    console.log(`   Role: ${user.role || 'member'}`)
    console.log(`   Status: ${user.status || 'active'}`)
    console.log(`   Created: ${user.created_at}`)
    console.log(`   Auth User ID: ${user.auth_user_id || '(未关联)'}`)
    console.log('')
  })

  // 2. 检查项目成员表中使用的用户ID
  console.log('=' .repeat(60))
  console.log('📌 检查 project_members 表中的用户ID...\n')

  const { data: memberUserIds } = await supabase
    .from('project_members')
    .select('user_id')
    .order('user_id', { ascending: true })

  if (memberUserIds) {
    const uniqueUserIds = [...new Set(memberUserIds.map(m => m.user_id))]
    console.log(`project_members 表中使用了 ${uniqueUserIds.length} 个不同的用户ID:\n`)

    for (const userId of uniqueUserIds) {
      const userExists = users.some(u => u.id === userId)
      const user = users.find(u => u.id === userId)

      console.log(`- ${userId}`)
      console.log(`  存在于 public.users: ${userExists ? '✓' : '✗'}`)
      if (user) {
        console.log(`  用户名: ${user.name} (${user.email})`)
      }
      console.log('')
    }
  }

  // 3. 检查 auth.users 表
  console.log('=' .repeat(60))
  console.log('📌 检查 auth.users 表...\n')

  const { data: authData } = await supabase.auth.admin.listUsers()

  if (authData && authData.users) {
    console.log(`auth.users 表中共有 ${authData.users.length} 个用户:\n`)

    authData.users.forEach((authUser, index) => {
      const publicUser = users.find(u => u.id === authUser.id || u.auth_user_id === authUser.id)

      console.log(`${index + 1}. ${authUser.email}`)
      console.log(`   ID: ${authUser.id}`)
      console.log(`   Created: ${authUser.created_at}`)
      console.log(`   在 public.users 中: ${publicUser ? '✓' : '✗'}`)
      if (publicUser) {
        console.log(`   对应的 public.users.id: ${publicUser.id}`)
        console.log(`   对应的 public.users.name: ${publicUser.name}`)
      }
      console.log('')
    })
  }

  console.log('=' .repeat(60))
}

checkUsers()
  .then(() => {
    console.log('✅ 检查完成\n')
    process.exit(0)
  })
  .catch(error => {
    console.error('❌ 检查失败:', error)
    process.exit(1)
  })
