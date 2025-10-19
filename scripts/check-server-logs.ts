#!/usr/bin/env tsx
/**
 * 检查服务器端可能的错误原因
 */

import { createClient } from '@/lib/supabase/server'

async function checkServerSide() {
  console.log('\n🔍 模拟服务器端查询...')
  console.log('=' .repeat(60))

  try {
    const supabase = await createClient()

    // 测试 1: 获取当前用户
    console.log('\n📌 步骤 1: 获取当前用户')
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError) {
      console.error('❌ 认证错误:', authError)
      return
    }

    if (!user) {
      console.log('❌ 未登录')
      return
    }

    console.log('✅ 用户 ID:', user.id)
    console.log('   邮箱:', user.email)

    // 测试 2: 查询项目成员
    const projectId = 'a05f208d-7912-475b-bdd6-b595a9791315'
    console.log('\n📌 步骤 2: 查询项目成员')
    console.log('   项目 ID:', projectId)

    const { data: members, error: membersError } = await supabase
      .from('project_members')
      .select('*')
      .eq('project_id', projectId)
      .order('role', { ascending: true })
      .order('joined_at', { ascending: true })

    if (membersError) {
      console.error('❌ 数据库查询错误:')
      console.error(JSON.stringify(membersError, null, 2))

      // 详细错误信息
      console.log('\n🔍 错误详情:')
      console.log('   code:', membersError.code)
      console.log('   message:', membersError.message)
      console.log('   details:', membersError.details)
      console.log('   hint:', membersError.hint)

      // 可能的原因
      console.log('\n💡 可能的原因:')
      console.log('   1. RLS 策略阻止了查询')
      console.log('   2. project_members 表不存在')
      console.log('   3. 字段名错误')
      console.log('   4. 索引问题')

      return
    }

    console.log('✅ 查询成功')
    console.log('   成员数量:', members?.length || 0)

    if (members && members.length > 0) {
      console.log('\n   成员列表:')
      members.forEach((m, i) => {
        console.log(`   ${i + 1}. user_id: ${m.user_id}, role: ${m.role}`)
      })

      // 检查当前用户是否是成员
      const isCurrentUserMember = members.some(m => m.user_id === user.id)
      console.log('\n   当前用户是成员?', isCurrentUserMember ? '✅ 是' : '❌ 否')
    }

    // 测试 3: 检查 RLS 策略
    console.log('\n📌 步骤 3: 检查 RLS 策略')
    const { data: policies, error: policyError } = await supabase
      .rpc('get_policies_for_table', { table_name: 'project_members' })
      .single()

    if (policyError) {
      console.log('⚠️  无法获取 RLS 策略 (这是正常的,需要超级用户权限)')
    } else {
      console.log('✅ RLS 策略:', policies)
    }

  } catch (error) {
    console.error('\n❌ 执行错误:', error)
    if (error instanceof Error) {
      console.error('   消息:', error.message)
      console.error('   堆栈:', error.stack)
    }
  }

  console.log('\n' + '='.repeat(60))
  console.log('✅ 检查完成')
  console.log('=' .repeat(60))
}

checkServerSide()
