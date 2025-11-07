#!/usr/bin/env tsx
/**
 * 诊断生产环境项目成员API问题
 *
 * 使用方法:
 * npx tsx scripts/diagnose-production-issue.ts a05f208d-7912-475b-bdd6-b595a9791315
 */

import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ 缺少环境变量: NEXT_PUBLIC_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient<Database>(supabaseUrl, supabaseServiceKey)

async function diagnose(projectId: string) {
  console.log('\n🔍 开始诊断生产环境问题...')
  console.log('=' .repeat(60))
  console.log(`📋 项目ID: ${projectId}`)
  console.log('=' .repeat(60))

  // 1. 检查项目是否存在
  console.log('\n📌 步骤 1: 检查项目是否存在')
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('id, name, created_by, created_at')
    .eq('id', projectId)
    .maybeSingle()

  if (projectError) {
    console.error('❌ 查询项目失败:', projectError)
    return
  }

  if (!project) {
    console.error('❌ 项目不存在')
    return
  }

  console.log('✅ 项目存在:', {
    name: project.name,
    created_by: project.created_by,
    created_at: project.created_at
  })

  // 2. 检查项目创建者是否在 public.users 表中
  console.log('\n📌 步骤 2: 检查项目创建者')
  if (project.created_by) {
    const { data: creator, error: creatorError } = await supabase
      .from('users')
      .select('id, name, email')
      .eq('id', project.created_by)
      .maybeSingle()

    if (creatorError) {
      console.error('❌ 查询创建者失败:', creatorError)
    } else if (!creator) {
      console.warn('⚠️  创建者不存在于 public.users 表')
      console.warn('   创建者ID:', project.created_by)
    } else {
      console.log('✅ 创建者存在:', {
        id: creator.id,
        name: creator.name,
        email: creator.email
      })
    }
  }

  // 3. 检查项目成员记录
  console.log('\n📌 步骤 3: 检查项目成员记录')
  const { data: members, error: membersError } = await supabase
    .from('project_members')
    .select('user_id, role, joined_at')
    .eq('project_id', projectId)

  if (membersError) {
    console.error('❌ 查询项目成员失败:', membersError)
    return
  }

  if (!members || members.length === 0) {
    console.error('❌ 项目没有任何成员记录!')
    console.error('   这就是400错误的根源!')
    console.error('   需要执行 SQL 修复脚本添加成员记录')
    return
  }

  console.log(`✅ 找到 ${members.length} 个项目成员:`)
  for (const member of members) {
    // 查询用户信息
    const { data: user } = await supabase
      .from('users')
      .select('name, email')
      .eq('id', member.user_id)
      .maybeSingle()

    console.log(`   - ${user?.name || '未知'} (${user?.email || '未知'})`)
    console.log(`     角色: ${member.role}, 加入时间: ${member.joined_at}`)
  }

  // 4. 检查当前用户的访问权限(模拟API调用)
  console.log('\n📌 步骤 4: 模拟权限检查')
  console.log('假设当前用户是项目创建者:', project.created_by)

  const isCreatorMember = members.some(m => m.user_id === project.created_by)
  if (!isCreatorMember) {
    console.warn('⚠️  创建者不在项目成员列表中!')
    console.warn('   这会导致403错误')
  } else {
    console.log('✅ 创建者是项目成员,权限检查通过')
  }

  // 5. 总结诊断结果
  console.log('\n' + '='.repeat(60))
  console.log('📊 诊断总结')
  console.log('='.repeat(60))

  const issues: string[] = []

  if (!members || members.length === 0) {
    issues.push('❌ 致命问题: 项目没有成员记录 (会导致400错误)')
  }

  if (project.created_by) {
    const { data: creator } = await supabase
      .from('users')
      .select('id')
      .eq('id', project.created_by)
      .maybeSingle()

    if (!creator) {
      issues.push('⚠️  警告: 创建者不在 public.users 表中')
    }
  }

  if (!isCreatorMember && members && members.length > 0) {
    issues.push('⚠️  警告: 创建者不是项目成员 (会导致403错误)')
  }

  if (issues.length === 0) {
    console.log('✅ 所有检查通过!项目成员配置正常')
  } else {
    console.log('发现以下问题:')
    issues.forEach(issue => console.log(`  ${issue}`))
  }

  console.log('\n' + '='.repeat(60))
}

// 获取命令行参数
const projectId = process.argv[2]

if (!projectId) {
  console.error('❌ 用法: npx tsx scripts/diagnose-production-issue.ts <project_id>')
  console.error('\n示例:')
  console.error('  npx tsx scripts/diagnose-production-issue.ts a05f208d-7912-475b-bdd6-b595a9791315')
  process.exit(1)
}

// 执行诊断
diagnose(projectId)
  .then(() => {
    console.log('\n✅ 诊断完成')
    process.exit(0)
  })
  .catch(error => {
    console.error('\n❌ 诊断过程中发生错误:', error)
    process.exit(1)
  })
