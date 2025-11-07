/**
 * 调试脚本: 检查特定任务的权限问题
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('错误: 缺少环境变量')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function debugTaskPermission(taskId: string) {
  console.log(`🔍 调试任务权限: ${taskId}\n`)

  try {
    // 1. 查询任务信息
    const { data: task, error: taskError } = await supabase
      .from('tasks')
      .select('id, name, project_id, created_by')
      .eq('id', taskId)
      .maybeSingle()

    if (taskError) {
      console.error('❌ 查询任务失败:', taskError.message)
      return
    }

    if (!task) {
      console.error('❌ 任务不存在')
      return
    }

    console.log('📋 任务信息:')
    console.log(`   ID: ${task.id}`)
    console.log(`   名称: ${task.name}`)
    console.log(`   项目ID: ${task.project_id}`)
    console.log(`   创建者: ${task.created_by}\n`)

    // 2. 查询项目信息
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id, name, created_by')
      .eq('id', task.project_id)
      .maybeSingle()

    if (projectError) {
      console.error('❌ 查询项目失败:', projectError.message)
      return
    }

    if (!project) {
      console.error('❌ 项目不存在')
      return
    }

    console.log('📁 项目信息:')
    console.log(`   ID: ${project.id}`)
    console.log(`   名称: ${project.name}`)
    console.log(`   创建者: ${project.created_by}\n`)

    // 3. 查询项目成员
    const { data: members, error: membersError } = await supabase
      .from('project_members')
      .select('user_id, role, joined_at')
      .eq('project_id', task.project_id)

    if (membersError) {
      console.error('❌ 查询成员失败:', membersError.message)
      return
    }

    console.log('👥 项目成员:')
    if (!members || members.length === 0) {
      console.log('   ⚠️  没有成员记录!')
    } else {
      members.forEach((member, index) => {
        console.log(`   ${index + 1}. User: ${member.user_id}, Role: ${member.role}, Joined: ${member.joined_at}`)
      })
    }
    console.log()

    // 4. 查询当前用户
    const { data: users } = await supabase
      .from('users')
      .select('id, email, name')
      .limit(5)

    console.log('👤 系统用户:')
    if (users) {
      users.forEach((user, index) => {
        const isMember = members?.some(m => m.user_id === user.id)
        console.log(`   ${index + 1}. ${user.email} (${user.id}) ${isMember ? '✅ 是成员' : '❌ 不是成员'}`)
      })
    }

  } catch (error) {
    console.error('💥 脚本执行失败:', error)
  }
}

const taskId = process.argv[2] || 'a0e4fd1b-b0a6-474c-8a99-f81bfd7ac65a'
debugTaskPermission(taskId)
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('未处理的错误:', error)
    process.exit(1)
  })
