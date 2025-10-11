/**
 * 测试阿里云 DashScope Embedding API
 *
 * 用法: npx tsx --env-file=.env.local scripts/test-dashscope-embedding.ts
 */

import { generateEmbedding, estimateTokenCount, estimateEmbeddingCost } from '../lib/ai/embeddings';

async function testDashScopeEmbedding() {
  console.log('🧪 测试阿里云 DashScope Embedding API\n');

  // 测试文本
  const testTexts = [
    {
      name: '简单中文',
      text: '这是一个测试文本，用于验证向量生成功能。',
    },
    {
      name: '中英混合',
      text: 'Project Management System - 项目管理系统。这是一个功能强大的项目管理工具。',
    },
    {
      name: '长文本',
      text: `
# 项目管理系统

## 功能介绍
本系统是一个综合性的项目管理平台，支持以下功能：
1. 项目创建和管理
2. 任务分配和跟踪
3. 团队协作
4. 进度可视化
5. AI 智能助手

## 技术栈
- Frontend: Next.js 15 + React 18
- Backend: Supabase (PostgreSQL)
- AI: OpenRouter + DashScope
- UI: Radix UI + Tailwind CSS

## 使用场景
适用于个人项目管理、团队协作、敏捷开发等多种场景。
      `.trim(),
    },
  ];

  for (const test of testTexts) {
    console.log(`\n📝 测试: ${test.name}`);
    console.log(`文本长度: ${test.text.length} 字符`);

    const estimatedTokens = estimateTokenCount(test.text);
    const estimatedCost = estimateEmbeddingCost(estimatedTokens, 'v4');

    console.log(`预估 Tokens: ${estimatedTokens}`);
    console.log(`预估成本: $${estimatedCost.toFixed(6)}`);

    try {
      const startTime = Date.now();

      const result = await generateEmbedding(test.text, {
        model: 'v4',
      });

      const duration = Date.now() - startTime;

      console.log(`✅ 生成成功!`);
      console.log(`   - 模型: ${result.model}`);
      console.log(`   - 维度: ${result.dimensions}`);
      console.log(`   - Token 使用: ${result.token_usage}`);
      console.log(`   - 实际成本: $${estimateEmbeddingCost(result.token_usage, 'v4').toFixed(6)}`);
      console.log(`   - 耗时: ${duration}ms`);
      console.log(`   - 向量样本: [${result.embedding.slice(0, 5).map(v => v.toFixed(4)).join(', ')}...]`);

    } catch (error: any) {
      console.error(`❌ 生成失败: ${error.message}`);
    }
  }

  console.log('\n\n🎯 测试完成!\n');
}

// 主程序
testDashScopeEmbedding().catch(error => {
  console.error('测试失败:', error);
  process.exit(1);
});
