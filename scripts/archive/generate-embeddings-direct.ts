/**
 * 直接生成 Embeddings 脚本（服务器端，无需 API 认证）
 *
 * 用法：
 * npx tsx scripts/generate-embeddings-direct.ts [entityType] [options]
 *
 * 示例：
 * npx tsx scripts/generate-embeddings-direct.ts projects
 * npx tsx scripts/generate-embeddings-direct.ts tasks --limit=100
 * npx tsx scripts/generate-embeddings-direct.ts notebooks --force
 * npx tsx scripts/generate-embeddings-direct.ts all
 */

import { createClient } from '@supabase/supabase-js';
import { DashScopeClient } from '../lib/ai/dashscope-client';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ 缺少环境变量: NEXT_PUBLIC_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

interface GenerateOptions {
  entityType: 'projects' | 'tasks' | 'notebooks' | 'all';
  limit?: number;
  forceRegenerate?: boolean;
  userId?: string; // 可选：指定用户ID，默认处理所有用户
}

interface Stats {
  processed: number;
  skipped: number;
  errors: string[];
}

/**
 * 生成项目 embeddings
 */
async function generateProjectEmbeddings(
  userId: string | undefined,
  dashScope: DashScopeClient,
  limit: number,
  forceRegenerate: boolean,
  stats: Stats
) {
  // 查询需要生成 embedding 的项目
  let query = supabase
    .from('projects')
    .select('id, name, description, created_by')
    .neq('status', 'deleted')
    .not('description', 'is', null);

  if (userId) {
    query = query.eq('created_by', userId);
  }

  if (!forceRegenerate) {
    query = query.is('description_embedding_v4', null);
  }

  query = query.limit(limit);

  const { data: projects, error } = await query;

  if (error) {
    throw error;
  }

  if (!projects || projects.length === 0) {
    console.log('   ℹ️  没有需要处理的项目');
    return;
  }

  console.log(`   📝 找到 ${projects.length} 个项目需要生成 embedding`);

  // 批量生成 embeddings
  for (let i = 0; i < projects.length; i++) {
    const project = projects[i];
    try {
      // 跳过空描述
      if (!project.description || project.description.trim().length < 10) {
        stats.skipped++;
        continue;
      }

      // 合并名称和描述作为文本
      const text = `${project.name}\n\n${project.description}`;
      const hash = DashScopeClient.calculateHash(text);

      // 生成 embedding
      const embedding = await dashScope.generateEmbedding(text, 'document');

      // 更新数据库
      const { error: updateError } = await supabase
        .from('projects')
        .update({
          description_embedding_v4: JSON.stringify(embedding),
          embedding_generated_at: new Date().toISOString(),
          embedding_hash: hash,
        })
        .eq('id', project.id);

      if (updateError) {
        stats.errors.push(`Project ${project.id}: ${updateError.message}`);
      } else {
        stats.processed++;
        process.stdout.write(`\r   ✓ 已处理: ${stats.processed}/${projects.length}`);
      }
    } catch (error) {
      stats.errors.push(`Project ${project.id}: ${(error as Error).message}`);
    }
  }

  process.stdout.write('\n');
}

/**
 * 生成任务 embeddings
 */
async function generateTaskEmbeddings(
  userId: string | undefined,
  dashScope: DashScopeClient,
  limit: number,
  forceRegenerate: boolean,
  stats: Stats
) {
  // 查询需要生成 embedding 的任务
  let query = supabase
    .from('tasks')
    .select('id, name, description, created_by')
    .neq('status', 'deleted')
    .not('description', 'is', null);

  if (userId) {
    query = query.eq('created_by', userId);
  }

  if (!forceRegenerate) {
    query = query.is('description_embedding_v4', null);
  }

  query = query.limit(limit);

  const { data: tasks, error } = await query;

  if (error) {
    throw error;
  }

  if (!tasks || tasks.length === 0) {
    console.log('   ℹ️  没有需要处理的任务');
    return;
  }

  console.log(`   📝 找到 ${tasks.length} 个任务需要生成 embedding`);

  // 批量生成 embeddings
  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];
    try {
      // 跳过空描述
      if (!task.description || task.description.trim().length < 10) {
        stats.skipped++;
        continue;
      }

      // 合并名称和描述作为文本
      const text = `${task.name}\n\n${task.description}`;
      const hash = DashScopeClient.calculateHash(text);

      // 生成 embedding
      const embedding = await dashScope.generateEmbedding(text, 'document');

      // 更新数据库
      const { error: updateError } = await supabase
        .from('tasks')
        .update({
          description_embedding_v4: JSON.stringify(embedding),
          embedding_generated_at: new Date().toISOString(),
          embedding_hash: hash,
        })
        .eq('id', task.id);

      if (updateError) {
        stats.errors.push(`Task ${task.id}: ${updateError.message}`);
      } else {
        stats.processed++;
        process.stdout.write(`\r   ✓ 已处理: ${stats.processed}/${tasks.length}`);
      }
    } catch (error) {
      stats.errors.push(`Task ${task.id}: ${(error as Error).message}`);
    }
  }

  process.stdout.write('\n');
}

/**
 * 生成笔记本 embeddings
 */
async function generateNotebookEmbeddings(
  userId: string | undefined,
  dashScope: DashScopeClient,
  limit: number,
  forceRegenerate: boolean,
  stats: Stats
) {
  // 查询需要生成 embedding 的笔记本
  let query = supabase
    .from('notebooks')
    .select('id, title, content, created_by')
    .eq('is_archived', false)
    .eq('is_template', false)
    .not('content', 'is', null);

  if (userId) {
    query = query.eq('created_by', userId);
  }

  if (!forceRegenerate) {
    query = query.is('content_embedding_v4', null);
  }

  query = query.limit(limit);

  const { data: notebooks, error } = await query;

  if (error) {
    throw error;
  }

  if (!notebooks || notebooks.length === 0) {
    console.log('   ℹ️  没有需要处理的笔记本');
    return;
  }

  console.log(`   📝 找到 ${notebooks.length} 个笔记本需要生成 embedding`);

  // 批量生成 embeddings
  for (let i = 0; i < notebooks.length; i++) {
    const notebook = notebooks[i];
    try {
      // 跳过空内容
      if (!notebook.content || notebook.content.trim().length < 10) {
        stats.skipped++;
        continue;
      }

      // 合并标题和内容作为文本（限制长度避免超出限制）
      const text = `${notebook.title}\n\n${notebook.content.substring(0, 5000)}`;
      const hash = DashScopeClient.calculateHash(text);

      // 生成 embedding
      const embedding = await dashScope.generateEmbedding(text, 'document');

      // 更新数据库
      const { error: updateError } = await supabase
        .from('notebooks')
        .update({
          content_embedding_v4: JSON.stringify(embedding),
          embedding_generated_at: new Date().toISOString(),
          embedding_hash: hash,
        })
        .eq('id', notebook.id);

      if (updateError) {
        stats.errors.push(`Notebook ${notebook.id}: ${updateError.message}`);
      } else {
        stats.processed++;
        process.stdout.write(`\r   ✓ 已处理: ${stats.processed}/${notebooks.length}`);
      }
    } catch (error) {
      stats.errors.push(`Notebook ${notebook.id}: ${(error as Error).message}`);
    }
  }

  process.stdout.write('\n');
}

/**
 * 显示统计信息
 */
async function showStats() {
  console.log('\n📊 Embedding 覆盖率统计:\n');

  try {
    // 项目统计
    const { data: projectStats } = await supabase
      .from('project_embedding_stats')
      .select('*')
      .single();

    console.log('📈 项目 (Projects):');
    console.log(`   - 总数: ${projectStats?.total_projects || 0}`);
    console.log(`   - 已生成: ${projectStats?.projects_with_embedding || 0}`);
    console.log(
      `   - 覆盖率: ${projectStats?.embedding_coverage_percent || 0}%`
    );
    console.log(`   - 需要生成: ${projectStats?.needs_embedding || 0}`);

    // 任务统计
    const { data: taskStats } = await supabase.from('task_embedding_stats').select('*').single();

    console.log('\n📋 任务 (Tasks):');
    console.log(`   - 总数: ${taskStats?.total_tasks || 0}`);
    console.log(`   - 已生成: ${taskStats?.tasks_with_embedding || 0}`);
    console.log(`   - 覆盖率: ${taskStats?.embedding_coverage_percent || 0}%`);
    console.log(`   - 需要生成: ${taskStats?.needs_embedding || 0}`);

    // 笔记本统计
    const { data: notebookStats } = await supabase
      .from('notebook_embedding_stats')
      .select('*')
      .single();

    console.log('\n📓 笔记本 (Notebooks):');
    console.log(`   - 总数: ${notebookStats?.total_notebooks || 0}`);
    console.log(`   - 已生成: ${notebookStats?.notebooks_with_embedding || 0}`);
    console.log(
      `   - 覆盖率: ${notebookStats?.embedding_coverage_percent || 0}%`
    );
    console.log(`   - 需要生成: ${notebookStats?.needs_embedding || 0}`);
  } catch (error) {
    console.error('❌ 获取统计失败:', (error as Error).message);
  }
}

/**
 * 生成 embeddings
 */
async function generateEmbeddings(options: GenerateOptions) {
  const { entityType, limit = 50, forceRegenerate = false, userId } = options;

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
  if (userId) {
    console.log(`   - User ID: ${userId}`);
  }

  const dashScope = new DashScopeClient();
  const stats: Stats = {
    processed: 0,
    skipped: 0,
    errors: [],
  };

  try {
    if (entityType === 'projects') {
      await generateProjectEmbeddings(userId, dashScope, limit, forceRegenerate, stats);
    } else if (entityType === 'tasks') {
      await generateTaskEmbeddings(userId, dashScope, limit, forceRegenerate, stats);
    } else if (entityType === 'notebooks') {
      await generateNotebookEmbeddings(userId, dashScope, limit, forceRegenerate, stats);
    }

    console.log(`\n✅ ${entityType} embeddings 生成完成：`);
    console.log(`   - 已处理: ${stats.processed}`);
    console.log(`   - 已跳过: ${stats.skipped}`);
    console.log(`   - 错误数: ${stats.errors.length}`);

    if (stats.errors.length > 0) {
      console.log('\n⚠️  错误详情：');
      stats.errors.slice(0, 10).forEach((error: string) => {
        console.log(`   - ${error}`);
      });
      if (stats.errors.length > 10) {
        console.log(`   ... 还有 ${stats.errors.length - 10} 个错误未显示`);
      }
    }
  } catch (error) {
    console.error(`\n❌ ${entityType} embeddings 生成失败:`, (error as Error).message);
    throw error;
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
  const userIdArg = args.find((arg) => arg.startsWith('--user='));
  const userId = userIdArg ? userIdArg.split('=')[1] : undefined;

  // 显示帮助
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
批量生成 Embeddings 脚本（直接数据库版本）

用法：
  npx tsx scripts/generate-embeddings-direct.ts [entityType] [options]

参数：
  entityType       实体类型: projects | tasks | notebooks | all (默认: all)

选项：
  --limit=N        每次处理数量 (默认: 50)
  --force          强制重新生成已有的 embeddings
  --user=UUID      只处理指定用户的数据
  --stats          只显示统计信息，不生成
  --help, -h       显示帮助信息

示例：
  npx tsx scripts/generate-embeddings-direct.ts projects
  npx tsx scripts/generate-embeddings-direct.ts tasks --limit=100
  npx tsx scripts/generate-embeddings-direct.ts notebooks --force
  npx tsx scripts/generate-embeddings-direct.ts all --user=xxx-xxx-xxx
  npx tsx scripts/generate-embeddings-direct.ts --stats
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

  await generateEmbeddings({ entityType, limit, forceRegenerate, userId });

  // 完成后显示统计
  await showStats();
}

main().catch((error) => {
  console.error('❌ 脚本执行失败:', error);
  process.exit(1);
});
