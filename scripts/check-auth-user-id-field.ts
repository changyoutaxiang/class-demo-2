#!/usr/bin/env tsx
/**
 * 检查 users 表的 auth_user_id 字段
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

async function checkAuthUserIdField() {
  console.log('\n🔍 检查 users 表的 auth_user_id 字段...')
  console.log('=' .repeat(60))

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  })

  // 查询所有用户
  const { data: users, error } = await supabase
    .from('users')
    .select('id, email, name, auth_user_id')
    .order('created_at')

  if (error) {
    console.error('❌ 查询错误:', error)
    return
  }

  console.log(`\n找到 ${users?.length || 0} 个用户:\n`)

  users?.forEach((user, i) => {
    console.log(`${i + 1}. ${user.name} (${user.email})`)
    console.log(`   id: ${user.id}`)
    console.log(`   auth_user_id: ${user.auth_user_id || '❌ NULL'}`)
    console.log()
  })

  // 检查问题
  const usersWithoutAuthId = users?.filter(u => !u.auth_user_id) || []

  if (usersWithoutAuthId.length > 0) {
    console.log('=' .repeat(60))
    console.log('🚨 发现问题!')
    console.log('=' .repeat(60))
    console.log(`\n有 ${usersWithoutAuthId.length} 个用户的 auth_user_id 是 NULL!`)
    console.log('\n这会导致 RLS 策略失败,因为策略依赖这个字段:')
    console.log('```sql')
    console.log('WHERE pm.user_id IN (')
    console.log('  SELECT id FROM users WHERE auth_user_id = auth.uid()')
    console.log(')')
    console.log('```')
    console.log('\n💡 解决方案: 将 id 复制到 auth_user_id')
  } else {
    console.log('✅ 所有用户都有 auth_user_id')
  }

  console.log('\n' + '='.repeat(60))
}

checkAuthUserIdField()
  .then(() => {
    console.log('✅ 检查完成\n')
    process.exit(0)
  })
  .catch(error => {
    console.error('❌ 错误:', error)
    process.exit(1)
  })
