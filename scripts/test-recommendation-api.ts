/**
 * 测试相关笔记推荐 API
 * 
 * 运行: npx tsx scripts/test-recommendation-api.ts
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import chalk from 'chalk';

// 加载环境变量
const envPath = resolve(__dirname, '../.env.local');
const envFile = readFileSync(envPath, 'utf-8');
const envVars: Record<string, string> = {};

envFile.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const [key, ...valueParts] = trimmed.split('=');
    if (key && valueParts.length > 0) {
      envVars[key] = valueParts.join('=');
    }
  }
});

const supabaseUrl = envVars.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = envVars.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function testRecommendationAPI() {
  console.log(chalk.bold.cyan('\n🧪 测试相关笔记推荐 API\n'));

  try {
    // 1. 获取一个有 embedding 的笔记
    console.log(chalk.blue('1️⃣ 查找有 embedding 的笔记...'));
    
    const { data: notebooks, error: fetchError } = await supabase
      .from('notebooks')
      .select('id, title')
      .not('content_embedding_v4', 'is', null)
      .limit(1);

    if (fetchError || !notebooks || notebooks.length === 0) {
      console.log(chalk.red('❌ 没有找到有 embedding 的笔记'));
      console.log(chalk.yellow('提示: 请先运行批量迁移脚本生成 embedding'));
      return;
    }

    const testNotebook = notebooks[0];
    console.log(chalk.green(`✅ 找到测试笔记: ${testNotebook.title}`));
    console.log(chalk.gray(`   ID: ${testNotebook.id}\n`));

    // 2. 测试 API（需要认证，这里只是测试结构）
    console.log(chalk.blue('2️⃣ 直接调用数据库函数测试推荐...'));
    
    const { data: recommendations, error: recError } = await supabase
      .rpc('get_related_notebooks_v4', {
        notebook_id: testNotebook.id,
        p_limit: 5,
        similarity_threshold: 0.6,
      });

    if (recError) {
      console.log(chalk.red('❌ 查询失败:'), recError);
      return;
    }

    console.log(chalk.green(`✅ 找到 ${recommendations?.length || 0} 个相关笔记\n`));

    if (recommendations && recommendations.length > 0) {
      console.log(chalk.bold('📊 推荐结果:\n'));
      
      recommendations.forEach((rec: any, index: number) => {
        const similarity = parseFloat(rec.similarity_score);
        const percentage = Math.round(similarity * 100);
        
        // 相似度颜色
        let color = chalk.gray;
        if (similarity >= 0.8) color = chalk.green;
        else if (similarity >= 0.7) color = chalk.yellow;
        
        console.log(color(`  ${index + 1}. ${rec.title}`));
        console.log(color(`     相似度: ${percentage}% (${similarity.toFixed(3)})`));
        console.log();
      });

      // 计算平均相似度
      const avgSimilarity = recommendations.reduce(
        (sum: number, r: any) => sum + parseFloat(r.similarity_score),
        0
      ) / recommendations.length;

      console.log(chalk.gray('─'.repeat(50)));
      console.log(chalk.white(`平均相似度: ${Math.round(avgSimilarity * 100)}%`));
      console.log(chalk.gray('─'.repeat(50)));
    } else {
      console.log(chalk.yellow('⚠️  没有找到相似度足够高的笔记'));
      console.log(chalk.gray('   尝试降低相似度阈值（如 0.5）或创建更多笔记\n'));
    }

    // 3. 提供 API 调用示例
    console.log(chalk.bold.cyan('\n📝 API 调用示例:\n'));
    console.log(chalk.white('使用浏览器或 curl 测试（需要登录）:\n'));
    console.log(chalk.gray('方式 1: 浏览器'));
    console.log(chalk.cyan(`http://localhost:3000/api/ai/recommendations/notebooks/${testNotebook.id}?limit=5&threshold=0.7\n`));
    
    console.log(chalk.gray('方式 2: curl (需要 session cookie)'));
    console.log(chalk.cyan(`curl "http://localhost:3000/api/ai/recommendations/notebooks/${testNotebook.id}?limit=5&threshold=0.7" \\
  -H "Cookie: sb-access-token=YOUR_TOKEN"\n`));

    console.log(chalk.bold.green('✨ 测试完成！\n'));
    
    console.log(chalk.gray('💡 提示:'));
    console.log(chalk.gray('   - API 需要用户认证才能访问'));
    console.log(chalk.gray('   - 建议在前端集成后通过 UI 测试'));
    console.log(chalk.gray('   - 下一步: 创建 RelatedNotebooks 组件\n'));

  } catch (error) {
    console.error(chalk.red('\n❌ 测试失败:'), error);
  }
}

testRecommendationAPI();
