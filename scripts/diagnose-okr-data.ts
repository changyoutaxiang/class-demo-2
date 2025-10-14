/**
 * OKR 数据诊断脚本
 * 检查项目的 okr_key_results 数据结构是否正确
 */

import { createClient } from '@/lib/supabase/server';

async function diagnoseOKRData() {
  console.log('🔍 开始诊断 OKR 数据...\n');

  const supabase = await createClient();

  // 获取所有项目的 OKR 数据
  const { data: projects, error } = await supabase
    .from('projects')
    .select('id, name, okr_key_results')
    .not('okr_key_results', 'is', null)
    .limit(10);

  if (error) {
    console.error('❌ 查询失败:', error);
    return;
  }

  if (!projects || projects.length === 0) {
    console.log('⚠️  没有找到包含 OKR 数据的项目');
    return;
  }

  console.log(`✅ 找到 ${projects.length} 个包含 OKR 的项目\n`);

  // 检查每个项目的数据结构
  for (const project of projects) {
    console.log(`📊 项目: ${project.name} (${project.id})`);

    const keyResults = project.okr_key_results as any;

    if (!Array.isArray(keyResults)) {
      console.log('  ❌ okr_key_results 不是数组类型');
      continue;
    }

    if (keyResults.length === 0) {
      console.log('  ⚠️  okr_key_results 数组为空');
      continue;
    }

    keyResults.forEach((kr: any, index: number) => {
      console.log(`  📌 关键结果 ${index + 1}:`);
      console.log(`     - id: ${kr.id || '❌ 缺失'}`);
      console.log(`     - title: ${kr.title || '❌ 缺失'}`);
      console.log(`     - isAchieved: ${kr.isAchieved ?? '❌ 缺失'}`);

      // 检查问题
      const issues = [];
      if (!kr.id) issues.push('缺少 id 字段');
      if (!kr.title) issues.push('缺少 title 字段');
      if (kr.isAchieved === undefined) issues.push('缺少 isAchieved 字段');

      if (issues.length > 0) {
        console.log(`     ⚠️  问题: ${issues.join(', ')}`);
      } else {
        console.log(`     ✅ 数据结构正常`);
      }
    });

    console.log('');
  }

  console.log('🎯 诊断完成！');
}

diagnoseOKRData().catch(console.error);
