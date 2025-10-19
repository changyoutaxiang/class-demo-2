#!/usr/bin/env tsx
/**
 * 测试 RLS 策略是否正常工作
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

async function testRLS() {
  console.log('\n🔍 测试 RLS 策略...')
  console.log('=' .repeat(60))

  const projectId = 'a05f208d-7912-475b-bdd6-b595a9791315'
  const userId = 'c95e3dcf-bec0-4d56-a9e0-11e2bc17b482'

  // 测试 1: 使用 service role (绕过 RLS)
  console.log('\n📌 测试 1: Service Role (绕过 RLS)')
  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  })

  const { data: adminData, error: adminError } = await supabaseAdmin
    .from('project_members')
    .select('*')
    .eq('project_id', projectId)

  if (adminError) {
    console.error('❌ Service Role 查询失败:', adminError)
  } else {
    console.log('✅ Service Role 查询成功')
    console.log('   成员数量:', adminData?.length || 0)
    adminData?.forEach(m => {
      console.log(`   - ${m.user_id} (${m.role})`)
    })
  }

  // 测试 2: 使用 anon key + 用户 session (受 RLS 限制)
  console.log('\n📌 测试 2: Anon Key + User Session (受 RLS 限制)')

  // 首先需要获取用户的 access token
  // 这需要从浏览器或者用登录接口获取
  console.log('\n⚠️  注意: 这个测试需要真实的 access_token')
  console.log('\n请在浏览器控制台执行以下代码获取 token:')
  console.log('\n```javascript')
  console.log('// 获取当前用户的 session')
  console.log('const { data: { session } } = await (await import("@/lib/supabase/client")).supabase.auth.getSession()')
  console.log('console.log("Access Token:", session?.access_token)')
  console.log('```')
  console.log('\n然后用这个 token 测试:')
  console.log('\n```bash')
  console.log(`curl 'https://zdgszsstnijidrcmnoqj.supabase.co/rest/v1/project_members?project_id=eq.${projectId}&select=*' \\`)
  console.log(`  -H "apikey: ${supabaseAnonKey}" \\`)
  console.log(`  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"`)
  console.log('```')

  // 测试 3: 直接测试 SQL 查询
  console.log('\n📌 测试 3: 直接测试 RLS 策略 SQL')
  console.log('\n请在 Supabase SQL Editor 中执行:')
  console.log('\n```sql')
  console.log(`-- 设置当前用户上下文`)
  console.log(`SET request.jwt.claims = '{"sub": "${userId}"}';`)
  console.log(``)
  console.log(`-- 查询应该返回结果`)
  console.log(`SELECT * FROM project_members`)
  console.log(`WHERE project_id = '${projectId}';`)
  console.log(``)
  console.log(`-- 检查策略条件`)
  console.log(`SELECT`)
  console.log(`  pm.project_id,`)
  console.log(`  pm.user_id,`)
  console.log(`  pm.role,`)
  console.log(`  EXISTS (`)
  console.log(`    SELECT 1 FROM project_members pm2`)
  console.log(`    WHERE pm2.project_id = pm.project_id`)
  console.log(`    AND pm2.user_id = '${userId}'`)
  console.log(`  ) as is_member`)
  console.log(`FROM project_members pm`)
  console.log(`WHERE project_id = '${projectId}';`)
  console.log('```')

  console.log('\n' + '='.repeat(60))
}

testRLS()
  .then(() => {
    console.log('✅ 测试完成\n')
    process.exit(0)
  })
  .catch(error => {
    console.error('❌ 错误:', error)
    process.exit(1)
  })
