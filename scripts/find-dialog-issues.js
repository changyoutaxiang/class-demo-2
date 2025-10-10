/**
 * Dialog 可访问性问题检测脚本
 *
 * 在浏览器控制台运行此脚本,它会检测当前页面上所有 Dialog 组件的可访问性问题
 */

(function() {
  console.log('🔍 开始检测 Dialog 可访问性问题...\n');

  // 查找所有 DialogContent 元素
  const dialogContents = document.querySelectorAll('[data-slot="dialog-content"]');

  if (dialogContents.length === 0) {
    console.log('❌ 未找到任何打开的对话框');
    console.log('提示:请先打开一个对话框,然后再运行此脚本');
    return;
  }

  console.log(`找到 ${dialogContents.length} 个对话框\n`);

  let issueCount = 0;

  dialogContents.forEach((content, index) => {
    console.log(`\n📋 检查对话框 #${index + 1}:`);

    // 检查 DialogTitle
    const hasTitle = content.querySelector('[data-slot="dialog-title"]');
    const titleStatus = hasTitle ? '✅' : '❌';
    console.log(`  ${titleStatus} DialogTitle: ${hasTitle ? '已包含' : '缺失'}`);

    if (!hasTitle) {
      issueCount++;
      console.warn(`    ⚠️ 问题:此对话框缺少 DialogTitle`);
    }

    // 检查 DialogDescription 或 aria-describedby
    const hasDescription = content.querySelector('[data-slot="dialog-description"]');
    const ariaDescribedBy = content.getAttribute('aria-describedby');

    let descriptionStatus = '❌';
    if (hasDescription) {
      descriptionStatus = '✅';
      console.log(`  ${descriptionStatus} DialogDescription: 已包含`);
    } else if (ariaDescribedBy === 'undefined') {
      descriptionStatus = '✅';
      console.log(`  ${descriptionStatus} aria-describedby: 显式设置为 undefined`);
    } else if (ariaDescribedBy) {
      descriptionStatus = '✅';
      console.log(`  ${descriptionStatus} aria-describedby: ${ariaDescribedBy}`);
    } else {
      console.log(`  ${descriptionStatus} DialogDescription: 缺失`);
      console.log(`  ${descriptionStatus} aria-describedby: 未设置`);
      issueCount++;
      console.warn(`    ⚠️ 问题:此对话框缺少 DialogDescription 且未设置 aria-describedby`);
    }

    // 显示对话框的部分 HTML 结构
    const dialogHeader = content.querySelector('[data-slot="dialog-header"]');
    if (dialogHeader) {
      console.log(`  📄 对话框结构:`);
      console.log(`     ${dialogHeader.innerHTML.substring(0, 100)}...`);
    }
  });

  console.log(`\n\n📊 检测结果:`);
  if (issueCount === 0) {
    console.log('✅ 所有对话框都符合可访问性要求!');
  } else {
    console.error(`❌ 发现 ${issueCount} 个可访问性问题`);
    console.log('\n修复建议:');
    console.log('1. 确保每个 DialogContent 包含 DialogTitle');
    console.log('2. 确保每个 DialogContent 包含 DialogDescription 或设置 aria-describedby={undefined}');
    console.log('\n参考文档: docs/dialog-accessibility-fix.md');
  }

  console.log('\n\n💡 提示:');
  console.log('- 如果对话框使用了 sr-only 类,它仍然算作"包含"');
  console.log('- 查看完整的 HTML 结构:点击控制台中的对话框元素');
  console.log('- 要获取组件源代码位置,请使用 React DevTools');
})();
