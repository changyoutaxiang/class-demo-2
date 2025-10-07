/**
 * API 性能测试脚本
 * 测试 Day 11 优化后的 API 性能提升
 */

import { v4 as uuidv4 } from 'uuid';

// 测试配置
const API_BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const TEST_USER_TOKEN = process.env.TEST_USER_TOKEN || '';
const TEST_ITERATIONS = 10;

interface PerformanceResult {
  endpoint: string;
  method: string;
  avgResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  successRate: number;
  totalRequests: number;
  errors: string[];
}

/**
 * 发送 HTTP 请求并测量响应时间
 */
async function measureRequest(
  url: string,
  options: RequestInit = {}
): Promise<{ responseTime: number; success: boolean; error?: string }> {
  const startTime = performance.now();

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${TEST_USER_TOKEN}`,
        ...options.headers,
      },
    });

    const endTime = performance.now();
    const responseTime = endTime - startTime;

    if (!response.ok) {
      return {
        responseTime,
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    // 读取响应体以完整测量时间
    await response.json();

    return { responseTime, success: true };
  } catch (error) {
    const endTime = performance.now();
    return {
      responseTime: endTime - startTime,
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * 运行性能测试
 */
async function runPerformanceTest(
  endpoint: string,
  method: string = 'GET',
  body?: any
): Promise<PerformanceResult> {
  console.log(`\n🔍 测试: ${method} ${endpoint}`);

  const results: { responseTime: number; success: boolean; error?: string }[] = [];
  const errors: string[] = [];

  for (let i = 0; i < TEST_ITERATIONS; i++) {
    const result = await measureRequest(`${API_BASE_URL}${endpoint}`, {
      method,
      body: body ? JSON.stringify(body) : undefined,
    });

    results.push(result);

    if (!result.success && result.error) {
      errors.push(result.error);
    }

    // 显示进度
    process.stdout.write(`\r   进度: ${i + 1}/${TEST_ITERATIONS}`);

    // 短暂延迟避免过载
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  console.log(); // 换行

  const responseTimes = results.map(r => r.responseTime);
  const successCount = results.filter(r => r.success).length;

  return {
    endpoint,
    method,
    avgResponseTime: responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length,
    minResponseTime: Math.min(...responseTimes),
    maxResponseTime: Math.max(...responseTimes),
    successRate: (successCount / TEST_ITERATIONS) * 100,
    totalRequests: TEST_ITERATIONS,
    errors: [...new Set(errors)], // 去重
  };
}

/**
 * 格式化性能结果
 */
function formatResult(result: PerformanceResult): void {
  console.log(`\n📊 ${result.method} ${result.endpoint}`);
  console.log(`   ✅ 成功率: ${result.successRate.toFixed(1)}%`);
  console.log(`   ⚡ 平均响应时间: ${result.avgResponseTime.toFixed(2)}ms`);
  console.log(`   🚀 最快: ${result.minResponseTime.toFixed(2)}ms`);
  console.log(`   🐌 最慢: ${result.maxResponseTime.toFixed(2)}ms`);

  if (result.errors.length > 0) {
    console.log(`   ❌ 错误:`);
    result.errors.forEach(error => console.log(`      - ${error}`));
  }
}

/**
 * 主测试函数
 */
async function main() {
  console.log('🚀 开始 API 性能测试');
  console.log(`📍 API Base URL: ${API_BASE_URL}`);
  console.log(`🔢 测试迭代次数: ${TEST_ITERATIONS}`);

  if (!TEST_USER_TOKEN) {
    console.error('\n❌ 错误: 未设置 TEST_USER_TOKEN 环境变量');
    console.log('请先设置测试用户的 JWT token:');
    console.log('export TEST_USER_TOKEN="your-jwt-token-here"');
    process.exit(1);
  }

  const results: PerformanceResult[] = [];

  // =====================================================
  // 1. 测试 Projects API
  // =====================================================
  console.log('\n\n═══════════════════════════════════════');
  console.log('📦 测试 Projects API');
  console.log('═══════════════════════════════════════');

  // GET /api/projects
  results.push(await runPerformanceTest('/api/projects'));

  // GET /api/projects/:id
  const projectId = uuidv4(); // 使用假 ID 测试 404 性能
  results.push(await runPerformanceTest(`/api/projects/${projectId}`));

  // =====================================================
  // 2. 测试 Tasks API
  // =====================================================
  console.log('\n\n═══════════════════════════════════════');
  console.log('✅ 测试 Tasks API');
  console.log('═══════════════════════════════════════');

  // GET /api/tasks
  results.push(await runPerformanceTest('/api/tasks'));

  // =====================================================
  // 3. 测试 Notebooks API
  // =====================================================
  console.log('\n\n═══════════════════════════════════════');
  console.log('📓 测试 Notebooks API');
  console.log('═══════════════════════════════════════');

  // GET /api/notebooks
  results.push(await runPerformanceTest('/api/notebooks'));

  // =====================================================
  // 4. 测试 AI API
  // =====================================================
  console.log('\n\n═══════════════════════════════════════');
  console.log('🤖 测试 AI API');
  console.log('═══════════════════════════════════════');

  // GET /api/ai/conversations
  results.push(await runPerformanceTest('/api/ai/conversations'));

  // =====================================================
  // 5. 显示综合结果
  // =====================================================
  console.log('\n\n═══════════════════════════════════════');
  console.log('📈 综合性能报告');
  console.log('═══════════════════════════════════════');

  results.forEach(formatResult);

  // 计算总体统计
  const totalAvgTime = results.reduce((sum, r) => sum + r.avgResponseTime, 0) / results.length;
  const totalSuccessRate = results.reduce((sum, r) => sum + r.successRate, 0) / results.length;

  console.log('\n\n═══════════════════════════════════════');
  console.log('🎯 总体统计');
  console.log('═══════════════════════════════════════');
  console.log(`   ✅ 平均成功率: ${totalSuccessRate.toFixed(1)}%`);
  console.log(`   ⚡ 平均响应时间: ${totalAvgTime.toFixed(2)}ms`);
  console.log(`   🔢 总请求数: ${results.length * TEST_ITERATIONS}`);

  // 性能评级
  console.log('\n\n═══════════════════════════════════════');
  console.log('🏆 性能评级');
  console.log('═══════════════════════════════════════');

  const getRating = (avgTime: number): string => {
    if (avgTime < 100) return '🥇 优秀 (< 100ms)';
    if (avgTime < 200) return '🥈 良好 (100-200ms)';
    if (avgTime < 500) return '🥉 一般 (200-500ms)';
    return '🐌 需要优化 (> 500ms)';
  };

  results.forEach(result => {
    console.log(`   ${result.endpoint}: ${getRating(result.avgResponseTime)}`);
  });

  console.log('\n✅ 性能测试完成！\n');
}

// 运行测试
main().catch(error => {
  console.error('\n❌ 测试失败:', error);
  process.exit(1);
});
