/**
 * 批量生成 Embeddings 脚本
 *
 * 用法：
 * npx tsx scripts/generate-embeddings.ts [entityType] [options]
 *
 * 示例：
 * npx tsx scripts/generate-embeddings.ts projects
 * npx tsx scripts/generate-embeddings.ts tasks --limit=100
 * npx tsx scripts/generate-embeddings.ts notebooks --force
 * npx tsx scripts/generate-embeddings.ts all
 */

const NEXT_PUBLIC_APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

interface GenerateOptions {
  entityType: 'projects' | 'tasks' | 'notebooks' | 'all';
  limit?: number;
  forceRegenerate?: boolean;
}

async function generateEmbeddings(options: GenerateOptions) {
  const { entityType, limit = 50, forceRegenerate = false } = options;

  // 如果是 all，递归调用所有类型
  if (entityType === 'all') {
    console.log('🚀 开始为所有实体生成 embeddings...\n');

    await generateEmbeddings({ ...options, entityType: 'projects' });
    console.log(''); // 空行
    await generateEmbeddings({ ...options, entityType: 'tasks' });
    console.log(''); // 空行
    await generateEmbeddings({ ...options, entityType: 'notebooks' });

    console.log('\n✅ 所有实体的 embeddings 生成完成！');
    return;
  }

  console.log(`📊 开始为 ${entityType} 生成 embeddings...`);
  console.log(`   - Limit: ${limit}`);
  console.log(`   - Force Regenerate: ${forceRegenerate}`);

  try {
    const response = await fetch(`${NEXT_PUBLIC_APP_URL}/api/embeddings/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        entityType,
        limit,
        forceRegenerate,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to generate embeddings');
    }

    const result = await response.json();

    console.log(`\n✅ ${entityType} embeddings 生成完成：`);
    console.log(`   - 已处理: ${result.processed}`);
    console.log(`   - 已跳过: ${result.skipped}`);
    console.log(`   - 错误数: ${result.errors.length}`);

    if (result.errors.length > 0) {
      console.log('\n⚠️  错误详情：');
      result.errors.forEach((error: string) => {
        console.log(`   - ${error}`);
      });
    }
  } catch (error) {
    console.error(`\n❌ ${entityType} embeddings 生成失败:`, (error as Error).message);
    throw error;
  }
}

async function showStats() {
  console.log('📊 查询 embedding 覆盖率统计...\n');

  try {
    const response = await fetch(`${NEXT_PUBLIC_APP_URL}/api/embeddings/stats`);

    if (!response.ok) {
      throw new Error('Failed to get stats');
    }

    const stats = await response.json();

    console.log('📈 项目 (Projects):');
    console.log(`   - 总数: ${stats.projects.total_projects || 0}`);
    console.log(`   - 已生成: ${stats.projects.projects_with_embedding || 0}`);
    console.log(`   - 覆盖率: ${stats.projects.embedding_coverage_percent || 0}%`);
    console.log(`   - 需要生成: ${stats.projects.needs_embedding || 0}`);

    console.log('\n📋 任务 (Tasks):');
    console.log(`   - 总数: ${stats.tasks.total_tasks || 0}`);
    console.log(`   - 已生成: ${stats.tasks.tasks_with_embedding || 0}`);
    console.log(`   - 覆盖率: ${stats.tasks.embedding_coverage_percent || 0}%`);
    console.log(`   - 需要生成: ${stats.tasks.needs_embedding || 0}`);

    console.log('\n📓 笔记本 (Notebooks):');
    console.log(`   - 总数: ${stats.notebooks.total_notebooks || 0}`);
    console.log(`   - 已生成: ${stats.notebooks.notebooks_with_embedding || 0}`);
    console.log(`   - 覆盖率: ${stats.notebooks.embedding_coverage_percent || 0}%`);
    console.log(`   - 需要生成: ${stats.notebooks.needs_embedding || 0}`);
  } catch (error) {
    console.error('❌ 获取统计失败:', (error as Error).message);
  }
}

// 主函数
async function main() {
  const args = process.argv.slice(2);

  // 解析参数
  const entityType = (args[0] || 'all') as GenerateOptions['entityType'];
  const limitArg = args.find((arg) => arg.startsWith('--limit='));
  const limit = limitArg ? parseInt(limitArg.split('=')[1]) : 50;
  const forceRegenerate = args.includes('--force');

  // 显示帮助
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
批量生成 Embeddings 脚本

用法：
  npx tsx scripts/generate-embeddings.ts [entityType] [options]

参数：
  entityType       实体类型: projects | tasks | notebooks | all (默认: all)

选项：
  --limit=N        每次处理数量 (默认: 50)
  --force          强制重新生成已有的 embeddings
  --stats          只显示统计信息，不生成
  --help, -h       显示帮助信息

示例：
  npx tsx scripts/generate-embeddings.ts projects
  npx tsx scripts/generate-embeddings.ts tasks --limit=100
  npx tsx scripts/generate-embeddings.ts notebooks --force
  npx tsx scripts/generate-embeddings.ts all
  npx tsx scripts/generate-embeddings.ts --stats
    `);
    return;
  }

  // 只显示统计
  if (args.includes('--stats')) {
    await showStats();
    return;
  }

  // 生成 embeddings
  if (!['projects', 'tasks', 'notebooks', 'all'].includes(entityType)) {
    console.error('❌ 无效的 entityType，必须是: projects, tasks, notebooks 或 all');
    process.exit(1);
  }

  await generateEmbeddings({ entityType, limit, forceRegenerate });

  // 完成后显示统计
  console.log('\n');
  await showStats();
}

main().catch((error) => {
  console.error('❌ 脚本执行失败:', error);
  process.exit(1);
});
