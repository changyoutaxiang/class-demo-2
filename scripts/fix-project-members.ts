/**
 * 修复脚本: 为现有项目补充 project_members 记录
 *
 * 问题: 旧版本创建的项目没有自动添加创建者到 project_members 表
 * 解决: 为所有项目的创建者添加 owner 角色的成员记录
 *
 * 使用方法:
 * npx tsx scripts/fix-project-members.ts
 */

import { createClient } from '@supabase/supabase-js'

// 从环境变量获取配置(确保在项目根目录运行脚本)
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('错误: 缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY 环境变量')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function fixProjectMembers() {
  console.log('🔍 开始检查项目成员数据...\n')

  try {
    // 1. 查询所有项目
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select('id, name, created_by, created_at')
      .not('created_by', 'is', null)

    if (projectsError) {
      throw new Error(`查询项目失败: ${projectsError.message}`)
    }

    console.log(`📊 找到 ${projects?.length || 0} 个项目`)

    if (!projects || projects.length === 0) {
      console.log('✅ 没有需要处理的项目')
      return
    }

    let fixedCount = 0
    let skippedCount = 0
    let errorCount = 0

    // 2. 逐个检查并修复
    for (const project of projects) {
      // 检查是否已存在成员记录
      const { data: existingMember } = await supabase
        .from('project_members')
        .select('id')
        .eq('project_id', project.id)
        .eq('user_id', project.created_by)
        .maybeSingle()

      if (existingMember) {
        skippedCount++
        console.log(`⏭️  跳过 "${project.name}" - 成员记录已存在`)
        continue
      }

      // 添加成员记录
      const { error: insertError } = await supabase
        .from('project_members')
        .insert({
          project_id: project.id,
          user_id: project.created_by,
          role: 'owner',
          joined_at: project.created_at,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })

      if (insertError) {
        errorCount++
        console.error(`❌ 修复失败 "${project.name}": ${insertError.message}`)
      } else {
        fixedCount++
        console.log(`✅ 已修复 "${project.name}" - 添加创建者为 owner`)
      }
    }

    // 3. 输出统计
    console.log('\n' + '='.repeat(50))
    console.log('📈 修复统计:')
    console.log(`   总项目数: ${projects.length}`)
    console.log(`   ✅ 已修复: ${fixedCount}`)
    console.log(`   ⏭️  已跳过: ${skippedCount}`)
    console.log(`   ❌ 失败: ${errorCount}`)
    console.log('='.repeat(50))

    if (fixedCount > 0) {
      console.log('\n🎉 修复完成!现在可以正常使用任务责任人功能了')
    } else {
      console.log('\n✨ 所有项目成员数据正常,无需修复')
    }

  } catch (error) {
    console.error('\n💥 脚本执行失败:', error)
    process.exit(1)
  }
}

// 执行修复
fixProjectMembers()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('未处理的错误:', error)
    process.exit(1)
  })
