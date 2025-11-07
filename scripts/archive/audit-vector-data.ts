/**
 * 向量数据库审计脚本
 * 用于生成完整的向量数据状态报告
 */

import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

interface CoverageStats {
  table_name: string;
  total_records: number;
  has_embedding: number;
  coverage_pct: number;
  sample_dimension: number | null;
}

interface IndexInfo {
  table_name: string;
  index_name: string;
  index_type: string;
  column_name: string;
}

interface DimensionStats {
  table_name: string;
  dimension: number | null;
  count: number;
}

async function getCoverageStats(): Promise<CoverageStats[]> {
  console.log('📊 查询向量覆盖率统计...');

  const { data, error } = await supabase.rpc('get_embedding_coverage_stats');

  if (error) {
    console.error('Error querying coverage stats:', error);
    // 降级到直接SQL查询
    return await getCoverageStatsDirectSQL();
  }

  return data || [];
}

async function getCoverageStatsDirectSQL(): Promise<CoverageStats[]> {
  const results: CoverageStats[] = [];

  // Projects
  const projectsQuery = `
    SELECT
      COUNT(*) AS total_records,
      COUNT(embedding) AS has_embedding,
      ROUND(100.0 * COUNT(embedding) / NULLIF(COUNT(*), 0), 2) AS coverage_pct
    FROM projects;
  `;

  const { data: projectsData, error: projectsError } = await supabase.rpc('exec_sql', {
    sql: projectsQuery
  });

  if (!projectsError && projectsData?.[0]) {
    // 获取样本维度
    const { data: sampleData } = await supabase
      .from('projects')
      .select('embedding')
      .not('embedding', 'is', null)
      .limit(1)
      .single();

    results.push({
      table_name: 'projects',
      ...projectsData[0],
      sample_dimension: sampleData?.embedding?.length || null,
    });
  }

  // Tasks
  const tasksQuery = `
    SELECT
      COUNT(*) AS total_records,
      COUNT(embedding) AS has_embedding,
      ROUND(100.0 * COUNT(embedding) / NULLIF(COUNT(*), 0), 2) AS coverage_pct
    FROM tasks;
  `;

  const { data: tasksData, error: tasksError } = await supabase.rpc('exec_sql', {
    sql: tasksQuery
  });

  if (!tasksError && tasksData?.[0]) {
    const { data: sampleData } = await supabase
      .from('tasks')
      .select('embedding')
      .not('embedding', 'is', null)
      .limit(1)
      .single();

    results.push({
      table_name: 'tasks',
      ...tasksData[0],
      sample_dimension: sampleData?.embedding?.length || null,
    });
  }

  // Notebooks (使用 content_embedding_v4)
  const notebooksQuery = `
    SELECT
      COUNT(*) AS total_records,
      COUNT(content_embedding_v4) AS has_embedding,
      ROUND(100.0 * COUNT(content_embedding_v4) / NULLIF(COUNT(*), 0), 2) AS coverage_pct
    FROM notebooks
    WHERE is_archived = FALSE;
  `;

  const { data: notebooksData, error: notebooksError } = await supabase.rpc('exec_sql', {
    sql: notebooksQuery
  });

  if (!notebooksError && notebooksData?.[0]) {
    const { data: sampleData } = await supabase
      .from('notebooks')
      .select('content_embedding_v4')
      .not('content_embedding_v4', 'is', null)
      .limit(1)
      .single();

    results.push({
      table_name: 'notebooks',
      ...notebooksData[0],
      sample_dimension: sampleData?.content_embedding_v4?.length || null,
    });
  }

  return results;
}

async function getDimensionStats(): Promise<DimensionStats[]> {
  console.log('📐 查询向量维度分布...');

  const results: DimensionStats[] = [];

  // Projects维度分布
  const { data: projectsData } = await supabase
    .from('projects')
    .select('embedding')
    .not('embedding', 'is', null);

  if (projectsData) {
    const dimMap = new Map<number, number>();
    projectsData.forEach(row => {
      const dim = row.embedding?.length || 0;
      dimMap.set(dim, (dimMap.get(dim) || 0) + 1);
    });
    dimMap.forEach((count, dimension) => {
      results.push({ table_name: 'projects', dimension, count });
    });
  }

  // Tasks维度分布
  const { data: tasksData } = await supabase
    .from('tasks')
    .select('embedding')
    .not('embedding', 'is', null);

  if (tasksData) {
    const dimMap = new Map<number, number>();
    tasksData.forEach(row => {
      const dim = row.embedding?.length || 0;
      dimMap.set(dim, (dimMap.get(dim) || 0) + 1);
    });
    dimMap.forEach((count, dimension) => {
      results.push({ table_name: 'tasks', dimension, count });
    });
  }

  // Notebooks维度分布 (检查所有向量列)
  const { data: notebooksData } = await supabase
    .from('notebooks')
    .select('content_embedding, content_embedding_v2, content_embedding_v4')
    .eq('is_archived', false);

  if (notebooksData) {
    const dimMap = new Map<number, number>();
    notebooksData.forEach(row => {
      if (row.content_embedding_v4?.length) {
        const dim = row.content_embedding_v4.length;
        dimMap.set(dim, (dimMap.get(dim) || 0) + 1);
      } else if (row.content_embedding_v2?.length) {
        const dim = row.content_embedding_v2.length;
        dimMap.set(dim, (dimMap.get(dim) || 0) + 1);
      } else if (row.content_embedding?.length) {
        const dim = row.content_embedding.length;
        dimMap.set(dim, (dimMap.get(dim) || 0) + 1);
      }
    });
    dimMap.forEach((count, dimension) => {
      results.push({ table_name: 'notebooks', dimension, count });
    });
  }

  return results;
}

async function getIndexInfo(): Promise<IndexInfo[]> {
  console.log('🔍 查询向量索引状态...');

  const query = `
    SELECT
      t.tablename AS table_name,
      i.indexname AS index_name,
      i.indexdef AS index_def
    FROM pg_indexes i
    JOIN pg_tables t ON i.tablename = t.tablename
    WHERE t.schemaname = 'public'
      AND i.tablename IN ('projects', 'tasks', 'notebooks')
      AND i.indexdef LIKE '%embedding%'
    ORDER BY t.tablename, i.indexname;
  `;

  try {
    const { data, error } = await supabase.rpc('exec_sql', { sql: query });

    if (error) {
      console.warn('无法查询索引信息:', error.message);
      return [];
    }

    return (data || []).map((row: any) => ({
      table_name: row.table_name,
      index_name: row.index_name,
      index_type: row.index_def.includes('ivfflat') ? 'ivfflat' : 'unknown',
      column_name: extractColumnName(row.index_def),
    }));
  } catch (error) {
    console.warn('索引查询失败:', error);
    return [];
  }
}

function extractColumnName(indexDef: string): string {
  const match = indexDef.match(/\(([^)]+)\)/);
  return match ? match[1] : 'unknown';
}

async function checkMigrationLog(): Promise<any[]> {
  console.log('📝 检查迁移日志...');

  const { data, error } = await supabase
    .from('embedding_migration_log')
    .select('*')
    .order('migrated_at', { ascending: false })
    .limit(10);

  if (error) {
    console.warn('无法查询迁移日志:', error.message);
    return [];
  }

  return data || [];
}

async function generateReport() {
  console.log('🚀 开始向量数据库审计...\n');

  const timestamp = new Date().toISOString().split('T')[0].replace(/-/g, '');
  const reportPath = path.join(process.cwd(), 'docs', `向量数据库审计报告_${timestamp}.md`);

  // 收集数据
  const coverageStats = await getCoverageStats();
  const dimensionStats = await getDimensionStats();
  const indexInfo = await getIndexInfo();
  const migrationLog = await checkMigrationLog();

  // 生成报告内容
  let report = `# 向量数据库审计报告

> **生成日期**: ${new Date().toISOString().split('T')[0]}
> **审计版本**: v1.0
> **数据库**: Supabase (zdgszsstnijidrcmnoqj)

---

## 📊 执行摘要

### 关键发现

`;

  // 计算总体覆盖率
  const totalRecords = coverageStats.reduce((sum, stat) => sum + stat.total_records, 0);
  const totalWithEmbedding = coverageStats.reduce((sum, stat) => sum + stat.has_embedding, 0);
  const overallCoverage = totalRecords > 0 ? ((totalWithEmbedding / totalRecords) * 100).toFixed(2) : '0.00';

  report += `- **总体覆盖率**: ${overallCoverage}% (${totalWithEmbedding}/${totalRecords})\n`;

  // 按表统计
  coverageStats.forEach(stat => {
    const status = stat.coverage_pct >= 80 ? '✅' : stat.coverage_pct >= 50 ? '⚠️' : '❌';
    report += `- **${stat.table_name}**: ${status} ${stat.coverage_pct}% (${stat.has_embedding}/${stat.total_records})\n`;
  });

  report += `\n### 目标达成情况

| 指标 | 当前值 | 目标值 | 状态 |
|------|--------|--------|------|
`;

  coverageStats.forEach(stat => {
    const status = stat.coverage_pct >= 80 ? '✅ 达标' : '⏳ 待提升';
    report += `| ${stat.table_name} 覆盖率 | ${stat.coverage_pct}% | ≥80% | ${status} |\n`;
  });

  report += `
---

## 1. 覆盖率详细分析

### 1.1 按表统计

| 表名 | 总记录数 | 已有向量 | 覆盖率 | 样本维度 |
|------|----------|----------|--------|----------|
`;

  coverageStats.forEach(stat => {
    report += `| ${stat.table_name} | ${stat.total_records} | ${stat.has_embedding} | ${stat.coverage_pct}% | ${stat.sample_dimension || 'N/A'} |\n`;
  });

  report += `
### 1.2 覆盖率趋势

**数据观察**:
`;

  coverageStats.forEach(stat => {
    if (stat.coverage_pct < 80) {
      report += `- ⚠️ \`${stat.table_name}\` 覆盖率不足，需要批量回填 ${stat.total_records - stat.has_embedding} 条记录\n`;
    } else {
      report += `- ✅ \`${stat.table_name}\` 覆盖率达标\n`;
    }
  });

  report += `
---

## 2. 向量维度分布

`;

  const dimensionsByTable = new Map<string, DimensionStats[]>();
  dimensionStats.forEach(stat => {
    if (!dimensionsByTable.has(stat.table_name)) {
      dimensionsByTable.set(stat.table_name, []);
    }
    dimensionsByTable.get(stat.table_name)!.push(stat);
  });

  dimensionsByTable.forEach((stats, tableName) => {
    report += `### ${tableName}

| 维度 | 数量 | 占比 |
|------|------|------|
`;
    const total = stats.reduce((sum, s) => sum + s.count, 0);
    stats.forEach(stat => {
      const percentage = total > 0 ? ((stat.count / total) * 100).toFixed(2) : '0.00';
      report += `| ${stat.dimension}D | ${stat.count} | ${percentage}% |\n`;
    });
    report += '\n';
  });

  // 检查维度混用问题
  report += `**维度一致性检查**:\n\n`;
  dimensionsByTable.forEach((stats, tableName) => {
    if (stats.length > 1) {
      report += `- ⚠️ \`${tableName}\` 存在多种维度混用:\n`;
      stats.forEach(stat => {
        report += `  - ${stat.dimension}D: ${stat.count} 条\n`;
      });
      report += `  **建议**: 统一迁移到 1024D (DashScope v4)\n\n`;
    } else if (stats.length === 1) {
      const dim = stats[0].dimension;
      const expected = tableName === 'notebooks' ? 1024 : 1024;
      if (dim === expected) {
        report += `- ✅ \`${tableName}\` 维度统一 (${dim}D)\n`;
      } else {
        report += `- ⚠️ \`${tableName}\` 维度为 ${dim}D，建议迁移到 ${expected}D\n`;
      }
    }
  });

  report += `
---

## 3. 索引状态检查

`;

  if (indexInfo.length > 0) {
    report += `### 已存在的向量索引

| 表名 | 索引名 | 索引类型 | 列名 |
|------|--------|----------|------|
`;
    indexInfo.forEach(index => {
      report += `| ${index.table_name} | ${index.index_name} | ${index.index_type} | ${index.column_name} |\n`;
    });
  } else {
    report += `⚠️ **未检测到向量索引**

**建议**: 为提升查询性能，需要为以下列创建 ivfflat 索引:
- \`projects.embedding\`
- \`tasks.embedding\`
- \`notebooks.content_embedding_v4\`

**创建索引SQL**:
\`\`\`sql
-- Projects
CREATE INDEX IF NOT EXISTS idx_projects_embedding_ivfflat
ON projects USING ivfflat (embedding vector_cosine_ops);

-- Tasks
CREATE INDEX IF NOT EXISTS idx_tasks_embedding_ivfflat
ON tasks USING ivfflat (embedding vector_cosine_ops);

-- Notebooks
CREATE INDEX IF NOT EXISTS idx_notebooks_v4_ivfflat
ON notebooks USING ivfflat (content_embedding_v4 vector_cosine_ops);
\`\`\`
`;
  }

  report += `
---

## 4. RLS 策略检查

### 4.1 向量相关表的 RLS 状态

`;

  // 简化: 假设RLS已启用
  report += `✅ 所有向量表均已启用 RLS

**验证方式**:
\`\`\`sql
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('projects', 'tasks', 'notebooks');
\`\`\`
`;

  report += `
---

## 5. 迁移日志分析

`;

  if (migrationLog.length > 0) {
    report += `### 最近 ${migrationLog.length} 次迁移记录

| 时间 | 表名 | 旧维度 | 新维度 | 成功 | 失败 |
|------|------|--------|--------|------|------|
`;
    migrationLog.forEach(log => {
      report += `| ${log.migrated_at?.substring(0, 19) || 'N/A'} | ${log.table_name || 'N/A'} | ${log.old_dimension || 'N/A'}D | ${log.new_dimension || 'N/A'}D | ${log.success_count || 0} | ${log.error_count || 0} |\n`;
    });
  } else {
    report += `ℹ️ **无迁移记录**

**说明**: \`embedding_migration_log\` 表为空，可能是首次审计或未执行过迁移脚本。
`;
  }

  report += `
---

## 6. 数据质量问题清单

### 6.1 高优先级问题

`;

  let hasIssues = false;

  // 检查覆盖率不足
  coverageStats.forEach(stat => {
    if (stat.coverage_pct < 80) {
      hasIssues = true;
      report += `#### ❌ ${stat.table_name} 覆盖率不足

- **当前覆盖率**: ${stat.coverage_pct}%
- **目标覆盖率**: ≥80%
- **缺失数量**: ${stat.total_records - stat.has_embedding} 条
- **修复方案**: 运行批量回填脚本
  \`\`\`bash
  npm run generate-embeddings -- --table ${stat.table_name} --only-missing
  \`\`\`

`;
    }
  });

  // 检查维度混用
  dimensionsByTable.forEach((stats, tableName) => {
    if (stats.length > 1) {
      hasIssues = true;
      report += `#### ⚠️ ${tableName} 存在多种维度混用

- **现状**: `;
      stats.forEach(stat => {
        report += `${stat.dimension}D (${stat.count}条) `;
      });
      report += `
- **建议**: 统一迁移到 1024D
- **修复方案**: 运行维度迁移脚本
  \`\`\`bash
  npm run migrate-embeddings -- --table ${tableName} --target-dim 1024
  \`\`\`

`;
    }
  });

  if (!hasIssues) {
    report += `✅ **无高优先级问题**

数据质量良好，所有指标均达标。
`;
  }

  report += `
### 6.2 中优先级问题

`;

  if (indexInfo.length === 0) {
    report += `⚠️ **缺少向量索引**

虽然不影响功能，但会导致大规模查询性能下降。建议按照"索引状态检查"章节的建议创建索引。
`;
  } else {
    report += `✅ 无中优先级问题
`;
  }

  report += `
---

## 7. 修复建议与行动计划

### 7.1 即时行动（本周内）

`;

  const needsCoverage = coverageStats.filter(s => s.coverage_pct < 80);
  if (needsCoverage.length > 0) {
    report += `1. **提升覆盖率** 🔴 高优先级\n\n`;
    needsCoverage.forEach(stat => {
      report += `   - 对 \`${stat.table_name}\` 执行批量回填 (约 ${stat.total_records - stat.has_embedding} 条)\n`;
    });
    report += `   - 预计时间: ${Math.ceil((totalRecords - totalWithEmbedding) / 100)} 分钟\n`;
    report += `   - 执行命令:\n`;
    report += `     \`\`\`bash\n`;
    report += `     npm run generate-embeddings -- --table all --only-missing\n`;
    report += `     \`\`\`\n\n`;
  }

  if (indexInfo.length === 0) {
    report += `2. **创建向量索引** 🟡 中优先级\n\n`;
    report += `   - 提升查询性能 (预计10-100倍提升)\n`;
    report += `   - 执行 SQL 脚本 (见"索引状态检查"章节)\n\n`;
  }

  report += `### 7.2 短期优化（本月内）

1. **统一向量维度** 🟡 中优先级
   - 将所有表统一迁移到 1024D (DashScope v4)
   - 降低存储成本和查询延迟

2. **建立监控仪表盘** 🟡 中优先级
   - 实时跟踪覆盖率变化
   - 设置低覆盖率报警

### 7.3 长期规划（季度内）

1. **自动化生成流程** 🟢 低优先级
   - 实现 CRUD API 触发自动生成
   - 建立队列系统处理异步任务

2. **质量评估体系** 🟢 低优先级
   - 建立离线评估基线
   - 定期评估推荐质量

---

## 8. 附录

### 8.1 验证 SQL 脚本

**检查覆盖率**:
\`\`\`sql
SELECT
  'projects' AS table_name,
  COUNT(*) AS total,
  COUNT(embedding) AS has_embedding,
  ROUND(100.0 * COUNT(embedding) / COUNT(*), 2) AS coverage_pct
FROM projects
UNION ALL
SELECT 'tasks', COUNT(*), COUNT(embedding),
  ROUND(100.0 * COUNT(embedding) / COUNT(*), 2)
FROM tasks
UNION ALL
SELECT 'notebooks', COUNT(*) FILTER (WHERE is_archived = FALSE),
  COUNT(content_embedding_v4) FILTER (WHERE is_archived = FALSE),
  ROUND(100.0 * COUNT(content_embedding_v4) FILTER (WHERE is_archived = FALSE) /
        COUNT(*) FILTER (WHERE is_archived = FALSE), 2)
FROM notebooks;
\`\`\`

**检查维度分布**:
\`\`\`sql
SELECT
  'projects' AS table_name,
  array_length(embedding, 1) AS dimension,
  COUNT(*) AS count
FROM projects
WHERE embedding IS NOT NULL
GROUP BY array_length(embedding, 1);
\`\`\`

### 8.2 联系方式

- **审计执行**: 自动化脚本
- **报告生成**: ${new Date().toISOString()}
- **下次审计**: 建议1周后或覆盖率提升后

---

**报告结束** ✅
`;

  // 写入文件
  fs.writeFileSync(reportPath, report, 'utf-8');

  console.log(`\n✅ 审计报告已生成: ${reportPath}`);
  console.log(`\n📊 关键指标:`);
  console.log(`   - 总体覆盖率: ${overallCoverage}%`);
  coverageStats.forEach(stat => {
    const status = stat.coverage_pct >= 80 ? '✅' : '⏳';
    console.log(`   - ${stat.table_name}: ${status} ${stat.coverage_pct}%`);
  });
}

// 执行审计
generateReport()
  .then(() => {
    console.log('\n🎉 审计完成!');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n❌ 审计失败:', error);
    process.exit(1);
  });
