/**
 * 记事本数据备份脚本
 * 用于在重构前备份所有记事本数据
 */

import { createClient } from '@supabase/supabase-js';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ 缺少 Supabase 环境变量');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function backupNotebooks() {
  console.log('🔄 开始备份记事本数据...\n');

  try {
    // 1. 备份 notebooks 表
    console.log('📦 备份 notebooks 表...');
    const { data: notebooks, error: notebooksError } = await supabase
      .from('notebooks')
      .select('*')
      .order('created_at', { ascending: true });

    if (notebooksError) {
      throw new Error(`获取 notebooks 失败: ${notebooksError.message}`);
    }

    console.log(`   ✅ 获取到 ${notebooks?.length || 0} 条记事本记录`);

    // 2. 备份 notebook_versions 表
    console.log('📦 备份 notebook_versions 表...');
    const { data: versions, error: versionsError } = await supabase
      .from('notebook_versions')
      .select('*')
      .order('created_at', { ascending: true });

    if (versionsError) {
      throw new Error(`获取 notebook_versions 失败: ${versionsError.message}`);
    }

    console.log(`   ✅ 获取到 ${versions?.length || 0} 条版本记录`);

    // 3. 备份 notebook_templates 表
    console.log('📦 备份 notebook_templates 表...');
    const { data: templates, error: templatesError } = await supabase
      .from('notebook_templates')
      .select('*')
      .order('created_at', { ascending: true });

    if (templatesError) {
      console.warn(`⚠️  获取 notebook_templates 失败: ${templatesError.message}`);
    }

    console.log(`   ✅ 获取到 ${templates?.length || 0} 条模板记录`);

    // 4. 创建备份目录
    const backupDir = join(process.cwd(), 'backups');
    try {
      mkdirSync(backupDir, { recursive: true });
    } catch (error) {
      // 目录可能已存在，忽略错误
    }

    // 5. 生成备份文件名（使用当前日期时间）
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const backupFile = join(backupDir, `notebooks-backup-${timestamp}.json`);

    // 6. 构建备份数据
    const backupData = {
      backup_time: new Date().toISOString(),
      backup_version: '1.0.0',
      description: '记事本系统 Tiptap 重构前数据备份',
      statistics: {
        notebooks_count: notebooks?.length || 0,
        versions_count: versions?.length || 0,
        templates_count: templates?.length || 0,
      },
      data: {
        notebooks: notebooks || [],
        notebook_versions: versions || [],
        notebook_templates: templates || [],
      },
    };

    // 7. 写入备份文件
    writeFileSync(backupFile, JSON.stringify(backupData, null, 2), 'utf-8');

    console.log('\n✅ 备份完成！');
    console.log(`📁 备份文件: ${backupFile}`);
    console.log(`📊 备份统计:`);
    console.log(`   - 记事本: ${notebooks?.length || 0} 条`);
    console.log(`   - 版本历史: ${versions?.length || 0} 条`);
    console.log(`   - 模板: ${templates?.length || 0} 条`);
    console.log(`\n💡 提示: 请妥善保管备份文件，重构过程中如遇问题可用于恢复数据`);

    // 8. 同时创建一个最新备份的符号链接
    const latestLink = join(backupDir, 'notebooks-backup-latest.json');
    try {
      writeFileSync(latestLink, JSON.stringify(backupData, null, 2), 'utf-8');
      console.log(`📋 同时保存到: notebooks-backup-latest.json\n`);
    } catch (error) {
      console.warn(`⚠️  无法创建 latest 备份: ${error}`);
    }

    return backupData;
  } catch (error) {
    console.error('\n❌ 备份失败:', error);
    process.exit(1);
  }
}

// 运行备份
backupNotebooks()
  .then(() => {
    console.log('🎉 备份脚本执行完毕\n');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ 备份脚本执行失败:', error);
    process.exit(1);
  });
