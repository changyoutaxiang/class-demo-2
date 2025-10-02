// 测试侧边栏功能
import { chromium } from 'playwright';

async function testSidebar() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // 访问本地开发服务器
    await page.goto('http://localhost:3001');

    // 等待页面加载
    await page.waitForTimeout(2000);

    // 检查侧边栏是否存在
    const sidebar = await page.locator('aside').first();
    const sidebarExists = await sidebar.isVisible();
    console.log('✓ 侧边栏存在:', sidebarExists);

    // 获取初始宽度
    const initialWidth = await sidebar.evaluate(el => el.offsetWidth);
    console.log('✓ 初始宽度:', initialWidth, 'px');

    // 点击折叠按钮
    const collapseButton = await page.locator('button[aria-label*="侧边栏"]').first();
    await collapseButton.click();
    await page.waitForTimeout(500);

    // 获取折叠后宽度
    const collapsedWidth = await sidebar.evaluate(el => el.offsetWidth);
    console.log('✓ 折叠后宽度:', collapsedWidth, 'px');

    // 验证折叠功能
    if (collapsedWidth < initialWidth) {
      console.log('✅ 侧边栏折叠功能正常工作');
    } else {
      console.log('❌ 侧边栏折叠功能异常');
    }

    // 测试键盘快捷键
    await page.keyboard.press('Meta+b');
    await page.waitForTimeout(500);

    const expandedWidth = await sidebar.evaluate(el => el.offsetWidth);
    console.log('✓ 使用快捷键后宽度:', expandedWidth, 'px');

    if (expandedWidth === initialWidth) {
      console.log('✅ 键盘快捷键功能正常');
    } else {
      console.log('❌ 键盘快捷键功能异常');
    }

  } catch (error) {
    console.error('测试出错:', error);
  } finally {
    await browser.close();
  }
}

testSidebar();