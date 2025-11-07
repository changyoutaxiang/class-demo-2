/**
 * Notebooks API 性能优化测试脚本
 *
 * 用途：验证 include_content 参数和搜索功能是否正常工作
 *
 * 使用方法：
 * ```bash
 * # 启动开发服务器
 * npm run dev
 *
 * # 在另一个终端运行测试
 * npx tsx scripts/test-notebooks-api.ts
 * ```
 */

const API_BASE_URL = 'http://localhost:3000';

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  duration?: number;
  dataSize?: number;
}

const results: TestResult[] = [];

// 测试辅助函数
async function testApi(testName: string, testFn: () => Promise<void>) {
  const startTime = performance.now();
  try {
    await testFn();
    const duration = performance.now() - startTime;
    results.push({
      name: testName,
      passed: true,
      message: 'Pass',
      duration,
    });
  } catch (error: any) {
    results.push({
      name: testName,
      passed: false,
      message: error.message,
    });
  }
}

// 计算数据大小
function getDataSize(data: any): number {
  return new Blob([JSON.stringify(data)]).size;
}

// 测试用例
async function runTests() {
  console.log('🧪 开始测试 Notebooks API 性能优化...\n');

  // Test 1: 默认行为（向后兼容）
  await testApi('默认行为应包含 content 字段', async () => {
    const response = await fetch(`${API_BASE_URL}/api/notebooks?limit=5`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();

    // 验证响应结构
    if (!data.data?.notebooks) {
      throw new Error('响应格式错误：缺少 data.notebooks');
    }

    // 验证 meta 对象
    if (!data.data.meta) {
      throw new Error('响应格式错误：缺少 meta 对象');
    }

    if (!data.data.meta.includesContent) {
      throw new Error('默认应该包含 content（meta.includesContent 应为 true）');
    }

    // 验证第一条记录是否有 content 字段
    if (data.data.notebooks.length > 0 && !('content' in data.data.notebooks[0])) {
      throw new Error('第一条记录缺少 content 字段');
    }

    const size = getDataSize(data);
    results[results.length - 1].dataSize = size;
  });

  // Test 2: 显式设置 include_content=false
  await testApi('include_content=false 应不包含 content 字段', async () => {
    const response = await fetch(`${API_BASE_URL}/api/notebooks?limit=5&include_content=false`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();

    // 验证 meta.includesContent 为 false
    if (data.data.meta.includesContent !== false) {
      throw new Error('meta.includesContent 应为 false');
    }

    // 验证记录中不应有 content 字段（如果有记录的话）
    if (data.data.notebooks.length > 0 && 'content' in data.data.notebooks[0]) {
      throw new Error('记录中不应包含 content 字段');
    }

    const size = getDataSize(data);
    results[results.length - 1].dataSize = size;
  });

  // Test 3: 搜索应强制包含 content
  await testApi('搜索时应强制包含 content（即使 include_content=false）', async () => {
    const response = await fetch(
      `${API_BASE_URL}/api/notebooks?limit=5&search=test&include_content=false`
    );
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();

    // 验证 meta.includesContent 为 true（被强制包含）
    if (!data.data.meta.includesContent) {
      throw new Error('搜索时应强制 meta.includesContent 为 true');
    }

    // 验证 meta.appliedFilters.search 为 true
    if (!data.data.meta.appliedFilters.search) {
      throw new Error('meta.appliedFilters.search 应为 true');
    }

    // 验证记录中应有 content 字段（如果有记录的话）
    if (data.data.notebooks.length > 0 && !('content' in data.data.notebooks[0])) {
      throw new Error('搜索结果应包含 content 字段');
    }
  });

  // Test 4: 验证 meta.appliedFilters
  await testApi('meta.appliedFilters 应正确反映过滤条件', async () => {
    const response = await fetch(
      `${API_BASE_URL}/api/notebooks?limit=5&is_favorite=true&is_archived=false`
    );
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();

    const { appliedFilters } = data.data.meta;

    // 验证 isFavorite
    if (appliedFilters.isFavorite !== true) {
      throw new Error('appliedFilters.isFavorite 应为 true');
    }

    // 验证 isArchived
    if (appliedFilters.isArchived !== false) {
      throw new Error('appliedFilters.isArchived 应为 false');
    }

    // 验证 search（未设置应为 false）
    if (appliedFilters.search !== false) {
      throw new Error('appliedFilters.search 应为 false（未设置搜索）');
    }
  });

  // Test 5: 性能对比测试（如果有数据的话）
  await testApi('性能对比：include_content=false 应显著减少数据量', async () => {
    // 获取包含 content 的数据
    const withContentRes = await fetch(`${API_BASE_URL}/api/notebooks?limit=20`);
    if (!withContentRes.ok) {
      throw new Error(`HTTP ${withContentRes.status}: ${withContentRes.statusText}`);
    }
    const withContentData = await withContentRes.json();
    const sizeWithContent = getDataSize(withContentData);

    // 获取不包含 content 的数据
    const withoutContentRes = await fetch(`${API_BASE_URL}/api/notebooks?limit=20&include_content=false`);
    if (!withoutContentRes.ok) {
      throw new Error(`HTTP ${withoutContentRes.status}: ${withoutContentRes.statusText}`);
    }
    const withoutContentData = await withoutContentRes.json();
    const sizeWithoutContent = getDataSize(withoutContentData);

    // 如果有数据，验证数据量减少
    if (withContentData.data.notebooks.length > 0) {
      const reduction = ((sizeWithContent - sizeWithoutContent) / sizeWithContent) * 100;

      console.log(`\n📊 性能数据:`);
      console.log(`   - 包含 content:    ${(sizeWithContent / 1024).toFixed(2)} KB`);
      console.log(`   - 不包含 content:  ${(sizeWithoutContent / 1024).toFixed(2)} KB`);
      console.log(`   - 数据量减少:      ${reduction.toFixed(1)}%\n`);

      // 期望至少减少 30%（实际应该在 80-90%）
      if (reduction < 30) {
        throw new Error(`数据量减少不足：仅 ${reduction.toFixed(1)}%（期望 ≥ 30%）`);
      }
    } else {
      console.log('\n⚠️  数据库无数据，跳过性能对比测试\n');
    }
  });
}

// 运行测试并输出结果
async function main() {
  try {
    await runTests();

    console.log('━'.repeat(80));
    console.log('📋 测试结果汇总\n');

    let passedCount = 0;
    let failedCount = 0;

    results.forEach((result, index) => {
      const status = result.passed ? '✅' : '❌';
      const duration = result.duration ? ` (${result.duration.toFixed(0)}ms)` : '';
      const size = result.dataSize ? ` - ${(result.dataSize / 1024).toFixed(2)} KB` : '';

      console.log(`${status} [Test ${index + 1}] ${result.name}${duration}${size}`);

      if (!result.passed) {
        console.log(`   ❌ 错误: ${result.message}`);
        failedCount++;
      } else {
        passedCount++;
      }
    });

    console.log('\n' + '━'.repeat(80));
    console.log(`\n总计: ${passedCount} 个通过, ${failedCount} 个失败\n`);

    if (failedCount > 0) {
      console.log('❌ 部分测试失败，请检查上方错误信息');
      process.exit(1);
    } else {
      console.log('✅ 所有测试通过！代码可以安全上线。');
      process.exit(0);
    }
  } catch (error: any) {
    console.error('\n❌ 测试运行失败:', error.message);
    console.error('\n请确保：');
    console.error('  1. 开发服务器已启动（npm run dev）');
    console.error('  2. API 端点 /api/notebooks 可访问');
    console.error('  3. 数据库连接正常');
    process.exit(1);
  }
}

// 执行测试
main();
