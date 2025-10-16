#!/usr/bin/env tsx
/**
 * 查看 users 表的数据结构和内容
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function inspectUsers() {
  console.log('🔍 查看 users 表数据...\n')

  const { data, error } = await supabase
    .from('users')
    .select('*')
    .limit(5)

  if (error) {
    console.error('❌ 错误:', error)
    return
  }

  console.log('📊 前 5 条记录:')
  console.table(data?.map(user => ({
    id: user.id.substring(0, 8) + '...',
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    department: user.department,
    position: user.position,
    auth_user_id: user.auth_user_id ? user.auth_user_id.substring(0, 8) + '...' : null
  })))

  console.log(`\n✅ 总共 ${data?.length ?? 0} 条记录`)
}

inspectUsers()
