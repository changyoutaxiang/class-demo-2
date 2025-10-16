#!/usr/bin/env tsx
/**
 * 人员系统数据库表检查脚本
 * 用于验证 users 和 project_members 表的存在性和结构
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ 缺少 Supabase 环境变量')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function checkTables() {
  console.log('🔍 检查人员系统数据库表...\n')

  try {
    // 检查 users 表
    console.log('📋 检查 users 表...')
    const { data: usersData, error: usersError } = await supabase
      .from('users')
      .select('*')
      .limit(1)

    if (usersError) {
      console.log('❌ users 表不存在或无法访问')
      console.log('   错误信息:', usersError.message)
    } else {
      console.log('✅ users 表存在')
      const { count } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true })
      console.log(`   当前记录数: ${count ?? 0}`)
    }

    // 检查 project_members 表
    console.log('\n📋 检查 project_members 表...')
    const { data: membersData, error: membersError } = await supabase
      .from('project_members')
      .select('*')
      .limit(1)

    if (membersError) {
      console.log('❌ project_members 表不存在或无法访问')
      console.log('   错误信息:', membersError.message)
    } else {
      console.log('✅ project_members 表存在')
      const { count } = await supabase
        .from('project_members')
        .select('*', { count: 'exact', head: true })
      console.log(`   当前记录数: ${count ?? 0}`)
    }

    // 检查 RLS 策略
    console.log('\n🔒 检查 RLS 策略...')
    const { data: rlsData, error: rlsError } = await supabase.rpc('exec_sql', {
      sql: `
        SELECT
          schemaname,
          tablename,
          policyname,
          permissive,
          roles,
          cmd
        FROM pg_policies
        WHERE tablename IN ('users', 'project_members')
        ORDER BY tablename, policyname;
      `
    })

    if (rlsError) {
      console.log('⚠️  无法检查 RLS 策略 (这是正常的,需要特殊权限)')
    } else if (rlsData && rlsData.length > 0) {
      console.log('✅ RLS 策略已配置')
      console.log(`   策略数量: ${rlsData.length}`)
    }

    // 总结
    console.log('\n' + '='.repeat(60))
    console.log('📊 检查总结:')
    if (!usersError && !membersError) {
      console.log('✅ 所有必需的表都已存在,可以继续下一步')
    } else {
      console.log('⚠️  需要执行迁移脚本创建缺失的表')
      console.log('   运行命令: npm run migrate:personnel')
    }
    console.log('='.repeat(60))

  } catch (error) {
    console.error('❌ 检查过程中发生错误:', error)
    process.exit(1)
  }
}

checkTables()
