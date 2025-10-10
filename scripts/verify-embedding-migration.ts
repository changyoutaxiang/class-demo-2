/**
 * 验证 3072 维向量迁移状态
 * 
 * 运行: npx tsx scripts/verify-embedding-migration.ts
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// 手动加载 .env.local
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

if (!supabaseUrl || !supabaseKey) {
  console.error('❗ 错误: 缺少必要的环境变量');
  console.error('   请确保 .env.local 文件中包含:');
  console.error('   - NEXT_PUBLIC_SUPABASE_URL');
  console.error('   - SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function verifyMigration() {
  console.log('🔍 检查 3072 维向量迁移状态...\n');

  try {
    // 1. 检查新字段是否存在
    console.log('1️⃣ 检查数据库结构...');
    const { data: columns, error: columnError } = await supabase
      .from('information_schema.columns')
      .select('column_name, data_type')
      .eq('table_name', 'notebooks')
      .in('column_name', ['content_embedding', 'content_embedding_v2']);

    if (columnError) {
      console.error('❌ 检查字段失败:', columnError);
    } else {
      console.log('✅ 找到以下向量字段:');
      columns?.forEach(col => {
        console.log(`   - ${col.column_name}: ${col.data_type}`);
      });
    }

    // 2. 查询统计信息
    console.log('\n2️⃣ 查询嵌入统计信息...');
    const { data: stats, error: statsError } = await supabase
      .rpc('get_migration_progress');

    if (statsError) {
      console.error('❌ 查询统计失败:', statsError);
    } else if (stats && stats.length > 0) {
      const s = stats[0];
      console.log('✅ 当前状态:');
      console.log(`   总笔记数: ${s.total_notebooks}`);
      console.log(`   已迁移到 3072D: ${s.migrated_count} (${s.progress_percent}%)`);
      console.log(`   迁移成功: ${s.success_count}`);
      console.log(`   迁移失败: ${s.failed_count}`);
      console.log(`   预计剩余时间: ${s.estimated_time_hours} 小时`);
    }

    // 3. 检查视图
    console.log('\n3️⃣ 查询详细统计视图...');
    const { data: viewStats, error: viewError } = await supabase
      .from('notebook_embedding_stats_v2')
      .select('*')
      .single();

    if (viewError) {
      console.error('❌ 查询视图失败:', viewError);
    } else if (viewStats) {
      console.log('✅ 详细统计:');
      console.log(`   总笔记数: ${viewStats.total_notebooks}`);
      console.log(`   有 1536D 向量: ${viewStats.notebooks_with_1536d}`);
      console.log(`   有 3072D 向量: ${viewStats.notebooks_with_3072d}`);
      console.log(`   3072D 覆盖率: ${viewStats.v2_coverage_percent}%`);
      console.log(`   最近 7 天生成: ${viewStats.recently_generated}`);
      console.log(`   需要生成向量: ${viewStats.needs_embedding}`);
    }

    // 4. 测试函数
    console.log('\n4️⃣ 测试辅助函数...');
    
    // 获取一个测试笔记 ID
    const { data: notebooks, error: notebooksError } = await supabase
      .from('notebooks')
      .select('id')
      .limit(1);

    if (notebooksError) {
      console.error('❌ 获取测试笔记失败:', notebooksError);
    } else if (notebooks && notebooks.length > 0) {
      const testId = notebooks[0].id;
      
      // 测试维度检测函数
      const { data: dimension, error: dimError } = await supabase
        .rpc('get_notebook_embedding_dimension', { notebook_id: testId });

      if (dimError) {
        console.error('❌ 测试维度检测失败:', dimError);
      } else {
        console.log(`✅ 测试笔记 ${testId} 的向量维度: ${dimension}D`);
      }

      // 测试迁移判断函数
      const { data: shouldMigrate, error: migrateError } = await supabase
        .rpc('should_migrate_to_v2', { p_notebook_id: testId });

      if (migrateError) {
        console.error('❌ 测试迁移判断失败:', migrateError);
      } else {
        console.log(`✅ 该笔记是否需要迁移: ${shouldMigrate ? '是' : '否'}`);
      }
    }

    console.log('\n✨ 验证完成！');
    console.log('\n📋 下一步:');
    console.log('   1. 测试 embedding API: curl http://localhost:3000/api/ai/embeddings/notebooks/[id] -X POST');
    console.log('   2. 查看迁移进度: SELECT * FROM notebook_embedding_stats_v2;');
    console.log('   3. 开始批量迁移: npm run migrate:embeddings (需要先创建该脚本)');

  } catch (error) {
    console.error('❌ 验证过程出错:', error);
    process.exit(1);
  }
}

verifyMigration();
