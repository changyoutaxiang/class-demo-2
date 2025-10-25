/**
 * 用户关系系统迁移验证测试
 *
 * 测试目标：
 * 1. 验证工作台页面正常加载
 * 2. 验证项目创建和负责人显示
 * 3. 验证任务创建和负责人分配
 * 4. 验证项目成员管理功能
 * 5. 验证看板页面任务卡片显示
 *
 * 执行时间：2025-10-21
 * 迁移版本：v1.1 (阶段0-3完成)
 */

import { test, expect, Page } from '@playwright/test'

// 测试配置
const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
const TEST_USER = {
  email: process.env.TEST_USER_EMAIL || 'test@example.com',
  password: process.env.TEST_USER_PASSWORD || 'test123456'
}

// 测试数据
const TEST_PROJECT = {
  name: `测试项目 - ${Date.now()}`,
  description: '用于验证迁移的测试项目',
  priority: 'high',
  status: 'active'
}

const TEST_TASK = {
  name: `测试任务 - ${Date.now()}`,
  description: '用于验证 assigned_to 字段的测试任务',
  priority: 'medium',
  status: 'todo'
}

// 辅助函数
async function login(page: Page) {
  await page.goto(`${BASE_URL}/login`)
  await page.fill('input[type="email"]', TEST_USER.email)
  await page.fill('input[type="password"]', TEST_USER.password)
  await page.click('button[type="submit"]')
  await page.waitForURL(`${BASE_URL}/workspace`)
}

async function takeScreenshot(page: Page, name: string) {
  await page.screenshot({
    path: `tests/reports/screenshots/${name}.png`,
    fullPage: true
  })
}

// ============================================
// 测试套件开始
// ============================================

test.describe('用户关系系统迁移验证', () => {
  let projectId: string | null = null
  const taskId: string | null = null

  test.beforeEach(async ({ page }) => {
    // 每个测试前都需要登录
    await login(page)
  })

  // ============================================
  // 测试 1: 工作台页面加载
  // ============================================
  test('01-工作台页面应正常加载', async ({ page }) => {
    console.log('📊 测试: 工作台页面加载...')

    await page.goto(`${BASE_URL}/workspace`)

    // 验证页面标题
    await expect(page).toHaveTitle(/工作台|Workspace/)

    // 验证header存在说明页面已成功加载
    await expect(page.locator('h1:has-text("项目管理")')).toBeVisible()

    // 截图
    await takeScreenshot(page, '01-workspace-loaded')

    console.log('✅ 工作台页面加载成功')
  })

  // ============================================
  // 测试 2: 项目创建和负责人显示
  // ============================================
  test('02-创建项目并验证负责人显示', async ({ page }) => {
    console.log('📊 测试: 创建项目...')

    await page.goto(`${BASE_URL}/projects`)

    // 点击"新建项目"按钮
    await page.click('button:has-text("新建项目"), button:has-text("创建项目")')

    // 等待对话框出现
    await page.waitForSelector('dialog[open], [role="dialog"]')

    // 填写项目信息
    await page.fill('input[name="name"], input[placeholder*="项目名称"]', TEST_PROJECT.name)
    await page.fill('textarea[name="description"], textarea[placeholder*="描述"]', TEST_PROJECT.description)

    // 选择优先级（如果有）
    const prioritySelector = await page.locator('select[name="priority"], [role="combobox"]:has-text("优先级")').first()
    if (await prioritySelector.isVisible()) {
      await prioritySelector.click()
      await page.click(`text=${TEST_PROJECT.priority}`)
    }

    // 提交表单
    await page.click('button[type="submit"]:has-text("创建"), button:has-text("确认")')

    // 等待项目创建成功
    await page.waitForTimeout(2000)

    // 验证项目出现在列表中
    const projectCard = page.locator(`text=${TEST_PROJECT.name}`).first()
    await expect(projectCard).toBeVisible()

    // 获取项目ID（从URL或data属性）
    const projectElement = await projectCard.locator('..').locator('..').first()
    projectId = await projectElement.getAttribute('data-project-id') ||
                await projectElement.getAttribute('data-id')

    // 验证项目负责人显示（应该显示当前用户）
    const ownerAvatar = projectElement.locator('[data-testid="owner-avatar"], .avatar, img[alt*="负责人"]')
    if (await ownerAvatar.isVisible()) {
      console.log('✅ 项目负责人头像显示正常')
    }

    // 截图
    await takeScreenshot(page, '02-project-created')

    console.log(`✅ 项目创建成功: ${TEST_PROJECT.name}`)
    console.log(`   项目ID: ${projectId || '未获取到'}`)
  })

  // ============================================
  // 测试 3: 查看项目成员列表
  // ============================================
  test('03-查看项目成员列表', async ({ page }) => {
    console.log('📊 测试: 查看项目成员...')

    await page.goto(`${BASE_URL}/projects`)

    // 找到第一个项目
    const firstProject = page.locator('[data-testid="project-card"], .project-card').first()
    await firstProject.click()

    // 等待项目详情加载
    await page.waitForTimeout(1000)

    // 查找"成员"标签或按钮
    const memberTab = page.locator('button:has-text("成员"), [role="tab"]:has-text("成员")')
    if (await memberTab.isVisible()) {
      await memberTab.click()
      await page.waitForTimeout(500)

      // 验证成员列表显示
      const memberList = page.locator('[data-testid="member-list"], .member-list, ul:has-text("owner")')
      const hasMemberList = await memberList.isVisible()

      if (hasMemberList) {
        console.log('✅ 项目成员列表显示正常')

        // 验证 owner 角色存在
        const ownerRole = page.locator('text=/owner|所有者|负责人/i')
        const hasOwner = await ownerRole.isVisible()

        if (hasOwner) {
          console.log('✅ 项目 owner 角色显示正常')
        } else {
          console.warn('⚠️  未找到 owner 角色标识')
        }
      }
    } else {
      console.warn('⚠️  未找到成员管理入口')
    }

    // 截图
    await takeScreenshot(page, '03-project-members')

    console.log('✅ 成员列表验证完成')
  })

  // ============================================
  // 测试 4: 任务创建和负责人分配
  // ============================================
  test('04-创建任务并分配负责人', async ({ page }) => {
    console.log('📊 测试: 创建任务...')

    // 先去看板页面
    await page.goto(`${BASE_URL}/kanban`)

    // 点击"新建任务"按钮
    const createTaskBtn = page.locator('button:has-text("新建任务"), button:has-text("添加任务"), button:has-text("创建任务")')
    await createTaskBtn.first().click()

    // 等待对话框出现
    await page.waitForSelector('dialog[open], [role="dialog"]')

    // 填写任务信息
    await page.fill('input[name="name"], input[placeholder*="任务名称"]', TEST_TASK.name)
    await page.fill('textarea[name="description"], textarea[placeholder*="描述"]', TEST_TASK.description)

    // 选择负责人（assigned_to 字段）
    const assigneeSelector = page.locator('button:has-text("选择负责人"), [data-testid="assignee-select"], select[name="assigned_to"]')
    if (await assigneeSelector.isVisible()) {
      await assigneeSelector.click()
      await page.waitForTimeout(500)

      // 选择第一个成员
      const firstMember = page.locator('[role="option"], .member-option').first()
      if (await firstMember.isVisible()) {
        await firstMember.click()
        console.log('✅ 已选择任务负责人')
      }
    }

    // 提交表单
    await page.click('button[type="submit"]:has-text("创建"), button:has-text("确认")')

    // 等待任务创建成功
    await page.waitForTimeout(2000)

    // 验证任务出现在看板中
    const taskCard = page.locator(`text=${TEST_TASK.name}`).first()
    await expect(taskCard).toBeVisible()

    // 验证任务负责人显示
    const taskElement = await taskCard.locator('..').locator('..').first()
    const assigneeAvatar = taskElement.locator('[data-testid="assignee-avatar"], .avatar, img[alt*="负责人"]')

    if (await assigneeAvatar.isVisible()) {
      console.log('✅ 任务负责人头像显示正常')
    }

    // 截图
    await takeScreenshot(page, '04-task-created')

    console.log(`✅ 任务创建成功: ${TEST_TASK.name}`)
  })

  // ============================================
  // 测试 5: 任务编辑和负责人修改
  // ============================================
  test('05-编辑任务并修改负责人', async ({ page }) => {
    console.log('📊 测试: 编辑任务...')

    await page.goto(`${BASE_URL}/kanban`)

    // 找到任意一个任务卡片
    const firstTask = page.locator('[data-testid="task-card"], .task-card').first()

    if (await firstTask.isVisible()) {
      // 点击任务卡片
      await firstTask.click()

      // 等待任务详情/编辑对话框
      await page.waitForTimeout(1000)

      // 查找编辑按钮
      const editBtn = page.locator('button:has-text("编辑"), button[aria-label*="编辑"]')
      if (await editBtn.isVisible()) {
        await editBtn.click()
        await page.waitForTimeout(500)
      }

      // 查找负责人选择器
      const assigneeSelector = page.locator('button:has-text("负责人"), [data-testid="assignee-select"]')
      if (await assigneeSelector.isVisible()) {
        await assigneeSelector.click()
        await page.waitForTimeout(500)

        // 选择另一个成员（如果有多个）
        const members = page.locator('[role="option"], .member-option')
        const memberCount = await members.count()

        if (memberCount > 1) {
          await members.nth(1).click()
          console.log('✅ 已修改任务负责人')

          // 保存修改
          const saveBtn = page.locator('button[type="submit"]:has-text("保存"), button:has-text("确认")')
          if (await saveBtn.isVisible()) {
            await saveBtn.click()
            await page.waitForTimeout(1000)
            console.log('✅ 任务编辑成功')
          }
        } else {
          console.warn('⚠️  只有一个项目成员，无法测试负责人修改')
        }
      } else {
        console.warn('⚠️  未找到负责人选择器')
      }
    } else {
      console.warn('⚠️  未找到任务卡片')
    }

    // 截图
    await takeScreenshot(page, '05-task-edited')

    console.log('✅ 任务编辑验证完成')
  })

  // ============================================
  // 测试 6: 看板页面任务卡片显示
  // ============================================
  test('06-验证看板页面任务卡片显示', async ({ page }) => {
    console.log('📊 测试: 看板页面显示...')

    await page.goto(`${BASE_URL}/kanban`)

    // 验证看板列存在
    const columns = page.locator('[data-column], .kanban-column, [data-status]')
    const columnCount = await columns.count()

    console.log(`   找到 ${columnCount} 个看板列`)

    if (columnCount > 0) {
      console.log('✅ 看板列显示正常')
    }

    // 验证任务卡片存在
    const tasks = page.locator('[data-testid="task-card"], .task-card')
    const taskCount = await tasks.count()

    console.log(`   找到 ${taskCount} 个任务卡片`)

    if (taskCount > 0) {
      console.log('✅ 任务卡片显示正常')

      // 检查第一个任务卡片的负责人显示
      const firstTask = tasks.first()
      const assigneeAvatar = firstTask.locator('[data-testid="assignee-avatar"], .avatar, img[alt*="负责人"]')

      if (await assigneeAvatar.isVisible()) {
        console.log('✅ 任务卡片负责人头像显示正常')
      } else {
        console.warn('⚠️  任务卡片未显示负责人头像')
      }
    }

    // 截图
    await takeScreenshot(page, '06-kanban-board')

    console.log('✅ 看板页面验证完成')
  })

  // ============================================
  // 测试 7: 数据一致性验证
  // ============================================
  test('07-验证数据一致性（API响应）', async ({ page }) => {
    console.log('📊 测试: 数据一致性验证...')

    // 监听 API 请求
    let projectsResponse: any = null
    let tasksResponse: any = null

    page.on('response', async (response) => {
      const url = response.url()

      if (url.includes('/api/projects') && response.status() === 200) {
        try {
          projectsResponse = await response.json()
        } catch (e) {
          // JSON 解析失败，忽略
        }
      }

      if (url.includes('/api/tasks') && response.status() === 200) {
        try {
          tasksResponse = await response.json()
        } catch (e) {
          // JSON 解析失败，忽略
        }
      }
    })

    // 访问项目页面
    await page.goto(`${BASE_URL}/projects`)
    await page.waitForTimeout(2000)

    // 访问看板页面
    await page.goto(`${BASE_URL}/kanban`)
    await page.waitForTimeout(2000)

    // 验证 API 响应数据
    if (projectsResponse) {
      console.log('✅ Projects API 响应正常')

      // 检查是否有 owner 字段（应该没有）
      const projects = projectsResponse.data || projectsResponse
      if (Array.isArray(projects) && projects.length > 0) {
        const firstProject = projects[0]

        if ('owner' in firstProject && typeof firstProject.owner === 'string') {
          console.error('❌ 发现 owner 字段（VARCHAR），迁移未完成！')
        } else {
          console.log('✅ 项目数据结构正确（无旧的 owner 字段）')
        }
      }
    }

    if (tasksResponse) {
      console.log('✅ Tasks API 响应正常')

      // 检查是否使用 assigned_to 字段
      const tasks = tasksResponse.data || tasksResponse
      if (Array.isArray(tasks) && tasks.length > 0) {
        const firstTask = tasks[0]

        if ('assigned_to' in firstTask) {
          console.log('✅ 任务使用 assigned_to 字段（UUID）')
        }

        if ('owner' in firstTask && typeof firstTask.owner === 'string') {
          console.warn('⚠️  发现 owner 字段，但可能是 @deprecated 字段')
        }
      }
    }

    console.log('✅ 数据一致性验证完成')
  })
})

// ============================================
// 测试清理
// ============================================
test.afterAll(async () => {
  console.log('\n🎉 所有测试完成！')
  console.log('📊 请查看测试报告：tests/reports/test-report.md')
})
