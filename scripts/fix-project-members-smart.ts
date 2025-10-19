/**
 * 智能修复脚本: 为现有项目补充 project_members 记录
 *
 * 策略:
 * 1. 如果项目创建者存在于 users 表,使用创建者
 * 2. 如果创建者不存在,使用当前登录的第一个用户
 * 3. 如果都不存在,跳过该项目
 *
 * 使用方法:
 * npx tsx scripts/fix-project-members-smart.ts
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('错误: 缺少环境变量')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function fixProjectMembers() {
  console.log('🔍 开始智能修复项目成员数据...\n')

  try {
    // 1. 获取所有活跃用户
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('id, email, name')
      .limit(100)

    if (usersError || !users || users.length === 0) {
      console.error('❌ 无法获取用户列表')
      return
    }

    console.log(`👥 找到 ${users.length} 个用户`)
    const userIds = new Set(users.map(u => u.id))
    const fallbackUserId = users[0].id // 使用第一个用户作为备用
    console.log(`📌 备用用户: ${users[0].email}\n`)

    // 2. 获取所有项目
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select('id, name, created_by, created_at')

    if (projectsError) {
      throw new Error(`查询项目失败: ${projectsError.message}`)
    }

    console.log(`📊 找到 ${projects?.length || 0} 个项目\n`)

    if (!projects || projects.length === 0) {
      console.log('✅ 没有需要处理的项目')
      return
    }

    let fixedWithCreator = 0
    let fixedWithFallback = 0
    let skippedCount = 0
    let errorCount = 0

    // 3. 逐个修复
    for (const project of projects) {
      // 检查是否已存在任何成员记录
      const { data: existingMembers } = await supabase
        .from('project_members')
        .select('id')
        .eq('project_id', project.id)
        .limit(1)

      if (existingMembers && existingMembers.length > 0) {
        skippedCount++
        continue
      }

      // 决定使用哪个用户ID
      let userIdToUse: string
      let usingFallback = false

      if (project.created_by && userIds.has(project.created_by)) {
        // 创建者存在,使用创建者
        userIdToUse = project.created_by
      } else {
        // 创建者不存在,使用备用用户
        userIdToUse = fallbackUserId
        usingFallback = true
      }

      // 添加成员记录
      const { error: insertError } = await supabase
        .from('project_members')
        .insert({
          project_id: project.id,
          user_id: userIdToUse,
          role: 'owner',
          joined_at: project.created_at || new Date().toISOString(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })

      if (insertError) {
        errorCount++
        console.error(`❌ "${project.name}": ${insertError.message}`)
      } else {
        if (usingFallback) {
          fixedWithFallback++
          console.log(`🔧 "${project.name}" - 使用备用用户`)
        } else {
          fixedWithCreator++
          console.log(`✅ "${project.name}" - 使用原创建者`)
        }
      }
    }

    // 4. 输出统计
    console.log('\n' + '='.repeat(60))
    console.log('📈 修复统计:')
    console.log(`   总项目数: ${projects.length}`)
    console.log(`   ✅ 使用原创建者: ${fixedWithCreator}`)
    console.log(`   🔧 使用备用用户: ${fixedWithFallback}`)
    console.log(`   ⏭️  已跳过: ${skippedCount}`)
    console.log(`   ❌ 失败: ${errorCount}`)
    console.log('='.repeat(60))

    const totalFixed = fixedWithCreator + fixedWithFallback
    if (totalFixed > 0) {
      console.log(`\n🎉 成功修复 ${totalFixed} 个项目!`)
      console.log('现在可以正常使用任务责任人功能了')
    } else {
      console.log('\n✨ 所有项目成员数据正常')
    }

  } catch (error) {
    console.error('\n💥 脚本执行失败:', error)
    process.exit(1)
  }
}

fixProjectMembers()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('未处理的错误:', error)
    process.exit(1)
  })
