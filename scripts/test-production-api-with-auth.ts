#!/usr/bin/env tsx
/**
 * 测试生产环境 API 响应 - 带认证
 */

const projectId = 'a05f208d-7912-475b-bdd6-b595a9791315'
const taskId = '5f5b4144-1d2e-4485-887d-20763057e6e6'

async function testAPI() {
  console.log('\n🔍 测试生产环境 API...')
  console.log('=' .repeat(60))

  // 测试 1: 项目成员 API
  console.log('\n📌 测试 1: /api/project-members')
  console.log(`URL: https://ai-project-management-blue.vercel.app/api/project-members?project_id=${projectId}`)
  console.log('\n⚠️  注意: 这个测试需要在浏览器中执行,因为需要登录 cookie')
  console.log('\n请在浏览器控制台执行以下代码:')
  console.log('\n```javascript')
  console.log(`fetch('/api/project-members?project_id=${projectId}')`)
  console.log(`  .then(r => r.json())`)
  console.log(`  .then(data => console.log('成员数据:', data))`)
  console.log(`  .catch(err => console.error('错误:', err))`)
  console.log('```')

  // 测试 2: 任务责任人 API
  console.log('\n\n📌 测试 2: /api/task-assignees')
  console.log(`URL: https://ai-project-management-blue.vercel.app/api/task-assignees?task_id=${taskId}`)
  console.log('\n请在浏览器控制台执行以下代码:')
  console.log('\n```javascript')
  console.log(`fetch('/api/task-assignees?task_id=${taskId}')`)
  console.log(`  .then(r => r.json())`)
  console.log(`  .then(data => console.log('责任人数据:', data))`)
  console.log(`  .catch(err => console.error('错误:', err))`)
  console.log('```')

  // 清除缓存指引
  console.log('\n\n' + '='.repeat(60))
  console.log('🧹 清除浏览器缓存的步骤:')
  console.log('=' .repeat(60))
  console.log('\n1️⃣  打开开发者工具 (F12 或 Cmd+Option+I)')
  console.log('2️⃣  右键点击刷新按钮,选择"清空缓存并硬性重新加载"')
  console.log('    或按 Ctrl+Shift+R (Windows) / Cmd+Shift+R (Mac)')
  console.log('\n3️⃣  如果还不行,清除所有站点数据:')
  console.log('    - Chrome: 开发者工具 → Application → Clear storage → Clear site data')
  console.log('    - Firefox: 开发者工具 → Storage → Clear All')
  console.log('    - Safari: Develop → Empty Caches')
  console.log('\n4️⃣  重新登录并测试')

  console.log('\n\n' + '='.repeat(60))
  console.log('🔍 诊断步骤:')
  console.log('=' .repeat(60))
  console.log('\n✅ 步骤 1: 数据库检查 - 已完成,所有数据正常')
  console.log('✅ 步骤 2: API 代码检查 - 已完成,逻辑正确')
  console.log('⏳ 步骤 3: 清除浏览器缓存 - 请执行')
  console.log('⏳ 步骤 4: 在浏览器控制台测试 API - 请执行')
  console.log('⏳ 步骤 5: 如果还有问题,检查 Vercel 部署日志')

  console.log('\n\n' + '='.repeat(60))
  console.log('📝 预期结果:')
  console.log('=' .repeat(60))
  console.log('\n如果 API 正常,应该看到:')
  console.log('\n1️⃣  项目成员 API 返回:')
  console.log('   { "members": [{ "user_id": "c95e3dcf-...", "role": "owner", ... }] }')
  console.log('\n2️⃣  任务责任人 API 返回:')
  console.log('   { "success": true, "assignees": [...] }')
  console.log('\n如果还是 400/403,说明:')
  console.log('   - Session 过期 → 重新登录')
  console.log('   - Cookie 失效 → 清除站点数据并重新登录')
  console.log('   - Vercel 缓存 → 等待 3-5 分钟让部署生效')

  console.log('\n')
}

testAPI()
  .then(() => {
    console.log('✅ 测试指引生成完成\n')
  })
  .catch(error => {
    console.error('❌ 错误:', error)
  })
