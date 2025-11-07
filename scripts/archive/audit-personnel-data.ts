#!/usr/bin/env tsx
/**
 * 人员系统数据巡检脚本
 * 用于验证数据完整性、一致性和合规性
 *
 * 检查项:
 * 1. 邮箱唯一性
 * 2. 用户与 auth.users 的关联
 * 3. 项目成员关联完整性
 * 4. 数据约束验证
 * 5. 工作负载合理性
 */

import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ 缺少 Supabase 环境变量')
  process.exit(1)
}

const supabase = createClient<Database>(supabaseUrl, supabaseServiceKey)

interface AuditResult {
  passed: boolean
  message: string
  details?: unknown
}

const auditResults: AuditResult[] = []

function addResult(passed: boolean, message: string, details?: unknown) {
  auditResults.push({ passed, message, details })
  const icon = passed ? '✅' : '❌'
  console.log(`${icon} ${message}`)
  if (details && !passed) {
    console.log('   详情:', JSON.stringify(details, null, 2))
  }
}

async function checkEmailUniqueness() {
  console.log('\n📧 检查邮箱唯一性...')

  const { data, error } = await supabase
    .from('users')
    .select('email')

  if (error) {
    addResult(false, '无法查询用户邮箱', error)
    return
  }

  const emails = data.map(u => u.email)
  const duplicates = emails.filter((email, index) => emails.indexOf(email) !== index)

  if (duplicates.length > 0) {
    addResult(false, `发现重复邮箱: ${duplicates.length} 个`, duplicates)
  } else {
    addResult(true, `所有邮箱唯一 (共 ${emails.length} 个)`)
  }
}

async function checkAuthUserAssociation() {
  console.log('\n🔐 检查与 auth.users 的关联...')

  const { data, error } = await supabase
    .from('users')
    .select('id, name, email, auth_user_id')

  if (error) {
    addResult(false, '无法查询用户数据', error)
    return
  }

  const withAuth = data.filter(u => u.auth_user_id !== null)
  const withoutAuth = data.filter(u => u.auth_user_id === null)

  addResult(
    true,
    `关联统计: ${withAuth.length} 个已关联, ${withoutAuth.length} 个未关联`,
    { total: data.length, withAuth: withAuth.length, withoutAuth: withoutAuth.length }
  )

  if (withoutAuth.length > 0) {
    console.log('   ⚠️  未关联 auth_user_id 的用户:')
    withoutAuth.forEach(u => {
      console.log(`      - ${u.name} (${u.email})`)
    })
  }
}

async function checkProjectMembersIntegrity() {
  console.log('\n🔗 检查项目成员关联完整性...')

  // 检查 project_members 表中的 user_id 是否都存在于 users 表
  const { data: members, error: membersError } = await supabase
    .from('project_members')
    .select('id, user_id, project_id')

  if (membersError) {
    addResult(false, '无法查询项目成员', membersError)
    return
  }

  if (members.length === 0) {
    addResult(true, '项目成员表为空(这是正常的,尚未分配成员)')
    return
  }

  const { data: users, error: usersError } = await supabase
    .from('users')
    .select('id')

  if (usersError) {
    addResult(false, '无法查询用户列表', usersError)
    return
  }

  const userIds = new Set(users.map(u => u.id))
  const invalidMembers = members.filter(m => !userIds.has(m.user_id))

  if (invalidMembers.length > 0) {
    addResult(false, `发现无效的成员关联: ${invalidMembers.length} 个`, invalidMembers)
  } else {
    addResult(true, `所有项目成员关联有效 (共 ${members.length} 个)`)
  }
}

async function checkDataConstraints() {
  console.log('\n📏 检查数据约束...')

  const { data, error } = await supabase
    .from('users')
    .select('id, name, email, hourly_rate, max_weekly_hours')

  if (error) {
    addResult(false, '无法查询用户数据', error)
    return
  }

  let violations = 0
  const details: string[] = []

  data.forEach(user => {
    // 检查 hourly_rate
    if (user.hourly_rate !== null && user.hourly_rate < 0) {
      violations++
      details.push(`${user.name}: 时薪为负数 (${user.hourly_rate})`)
    }

    // 检查 max_weekly_hours
    if (user.max_weekly_hours !== null) {
      if (user.max_weekly_hours <= 0 || user.max_weekly_hours > 168) {
        violations++
        details.push(`${user.name}: 每周最大工时超出合理范围 (${user.max_weekly_hours})`)
      }
    }

    // 检查邮箱格式
    const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
    if (!emailRegex.test(user.email)) {
      violations++
      details.push(`${user.name}: 邮箱格式无效 (${user.email})`)
    }
  })

  if (violations > 0) {
    addResult(false, `发现数据约束违规: ${violations} 个`, details)
  } else {
    addResult(true, `所有数据符合约束规则 (检查了 ${data.length} 条记录)`)
  }
}

async function checkWorkloadReasonability() {
  console.log('\n⏱️  检查工作负载合理性...')

  const { data, error } = await supabase
    .from('project_members')
    .select('id, user_id, project_id, allocated_hours, actual_hours')

  if (error) {
    addResult(false, '无法查询项目成员工时', error)
    return
  }

  if (data.length === 0) {
    addResult(true, '暂无工时数据')
    return
  }

  let violations = 0
  const details: string[] = []

  data.forEach(member => {
    // 检查负数
    if ((member.allocated_hours ?? 0) < 0) {
      violations++
      details.push(`项目成员 ${member.id}: 分配工时为负数`)
    }
    if ((member.actual_hours ?? 0) < 0) {
      violations++
      details.push(`项目成员 ${member.id}: 实际工时为负数`)
    }

    // 检查实际工时是否远超分配工时
    const allocated = member.allocated_hours ?? 0
    const actual = member.actual_hours ?? 0
    if (allocated > 0 && actual > allocated * 2) {
      console.log(`   ⚠️  项目成员 ${member.id}: 实际工时超出分配的200% (分配: ${allocated}h, 实际: ${actual}h)`)
    }
  })

  if (violations > 0) {
    addResult(false, `发现工时数据异常: ${violations} 个`, details)
  } else {
    addResult(true, `工时数据合理 (检查了 ${data.length} 条记录)`)
  }
}

async function generateSummaryReport() {
  console.log('\n' + '='.repeat(60))
  console.log('📊 巡检总结报告')
  console.log('='.repeat(60))

  const totalChecks = auditResults.length
  const passedChecks = auditResults.filter(r => r.passed).length
  const failedChecks = totalChecks - passedChecks

  console.log(`\n总检查项: ${totalChecks}`)
  console.log(`通过: ${passedChecks}`)
  console.log(`失败: ${failedChecks}`)

  if (failedChecks === 0) {
    console.log('\n✅ 所有检查项都通过! 数据完整性良好。')
  } else {
    console.log('\n⚠️  发现问题,请检查上述失败项并修复。')
  }

  console.log('\n' + '='.repeat(60))

  // 返回退出码
  return failedChecks === 0 ? 0 : 1
}

async function runAudit() {
  console.log('🔍 开始人员系统数据巡检...')
  console.log(`时间: ${new Date().toLocaleString('zh-CN')}`)

  await checkEmailUniqueness()
  await checkAuthUserAssociation()
  await checkProjectMembersIntegrity()
  await checkDataConstraints()
  await checkWorkloadReasonability()

  const exitCode = await generateSummaryReport()

  process.exit(exitCode)
}

runAudit()
