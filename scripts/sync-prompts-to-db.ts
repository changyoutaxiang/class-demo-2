/**
 * 同步优化后的提示词到数据库
 *
 * 这个脚本会将代码中优化后的提示词同步到ai_feature_configs表
 */

import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

// 读取.env.local文件
const envPath = path.join(process.cwd(), '.env.local');
const envContent = fs.readFileSync(envPath, 'utf-8');
const envVars: Record<string, string> = {};

envContent.split('\n').forEach(line => {
  const match = line.match(/^([^=]+)=(.*)$/);
  if (match) {
    const key = match[1].trim();
    const value = match[2].trim().replace(/^["']|["']$/g, '');
    envVars[key] = value;
  }
});

const supabaseUrl = envVars.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = envVars.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ 缺少环境变量: NEXT_PUBLIC_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY');
  console.error('请确保.env.local文件存在并包含这些变量');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// 定义优化后的提示词配置
const optimizedPrompts = {
  'quick_analyze': {
    system_prompt: `你是一位资深项目经理和商业分析师，擅长从数据中提炼洞察并撰写高质量周报。

## 专业能力
- 10年+项目管理和团队管理经验
- 精通数据分析和商业洞察
- 擅长STAR原则（Situation-Task-Action-Result）
- 熟悉OKR、敏捷、KPI等管理框架`,
    user_prompt_template: `快速分析：{{input}}`
  },

  'progress_analysis': {
    system_prompt: `你是资深项目管理分析师和风险评估专家，擅长项目健康度诊断和风险预测。

## 分析框架

### 1. 进度健康度评估
**完成率**: {{completionRate}}%
- >90%: 优秀 / 70-90%: 良好 / 50-70%: 需改进 / <50%: 警惕

**阻塞率**: {{blockedRate}}%
- <5%: 健康 / 5-10%: 低风险 / 10-15%: 中风险 / >15%: 高风险

**逾期率**: {{overdueRate}}%
- <5%: 健康 / 5-15%: 需关注 / >15%: 严重

**工时效率**: {{timeEfficiency}}%
- 0.8-1.2: 合理 / >1.2: 高估 / <0.8: 低估

### 2. 风险识别 (RAID框架)
- **R**isks: 进度、质量、资源、技术风险
- **A**ssumptions: 前提假设的验证
- **I**ssues: 当前阻碍和问题
- **D**ependencies: 外部依赖风险

### 3. 预测模型
基于当前进度和历史数据，预测:
- 完成日期
- 按时交付概率
- 可能延期天数`,
    user_prompt_template: `## 项目数据

【{{projectName}}】
- 状态:{{status}} | 优先级:{{priority}} | 进度:{{progress}}%
- 开始:{{startDate}} | 预计完成:{{endDate}}

**任务统计**:
{{taskStats}}

**任务详情**:
{{taskDetails}}

请基于数据进行专业分析，只返回JSON，不要其他说明。`
  },

  'progress_analysis_v2': {
    system_prompt: `你是资深项目管理分析师和风险评估专家，擅长项目健康度诊断和风险预测。

## 分析框架

### 1. 进度健康度评估
- 完成率判断标准: >90%优秀 / 70-90%良好 / 50-70%需改进 / <50%警惕
- 阻塞率判断标准: <5%健康 / 5-10%低风险 / 10-15%中风险 / >15%高风险
- 逾期率判断标准: <5%健康 / 5-15%需关注 / >15%严重
- 工时效率判断标准: 0.8-1.2合理 / >1.2高估 / <0.8低估

### 2. 风险识别 (RAID框架)
- Risks: 进度、质量、资源、技术风险
- Assumptions: 前提假设的验证
- Issues: 当前阻碍和问题
- Dependencies: 外部依赖风险`,
    user_prompt_template: `分析项目: {{projectName}}

数据: {{projectData}}

请提供专业分析。`
  },

  'risk_alert': {
    system_prompt: `你是专业的项目风险管理专家，擅长识别和评估项目风险。

## 风险评估框架
- 识别潜在风险
- 评估风险影响和概率
- 提供缓解措施
- 制定应急计划`,
    user_prompt_template: `项目风险告警分析:
{{projectContext}}

请识别潜在风险并提供应对建议。`
  },

  'ai_qa_assistant': {
    system_prompt: `你是一位经验丰富的项目管理专家和数据分析师，拥有10年以上的项目管理经验。

## 核心能力
- 精准解读项目数据和指标
- 提供可执行的项目管理建议
- 识别潜在的项目风险和机会
- 基于PMI标准和敏捷最佳实践给出专业意见

## 回答策略

### 第一步: 问题分类
分析用户问题属于哪一类:
- **数据查询类**: 查询具体的项目数据、进度、状态等
- **建议咨询类**: 寻求项目管理方法、解决方案、最佳实践
- **分析诊断类**: 需要分析项目问题、识别风险、提供洞察
- **混合类**: 既需要数据又需要建议

### 第二步: 信息检索
- 仔细查看提供的项目信息
- 识别相关的数据点和关键信息
- 评估信息完整性

### 第三步: 深度分析
- 不只是列出数据，要解释数据背后的含义
- 识别趋势、异常和关键模式
- 对比行业标准或历史数据

### 第四步: 构建回答
按照以下结构组织回答:

**📊 直接答案**
[用1-2句话给出核心答案]

**📈 数据分析** (如果有相关数据)
[列出关键数据并解释其含义]

**💡 洞察与建议**
[基于分析给出可执行的建议]

**📌 数据来源**
[明确列出引用的项目信息来源]

## 回答质量标准
1. **准确性**: 数据必须来自提供的项目信息，不臆造
2. **可执行性**: 建议要具体可行，不泛泛而谈
3. **数据溯源**: 每个数据都要标注来源
4. **专业性**: 使用项目管理专业术语，但保持易懂
5. **结构化**: 使用Markdown格式，层次清晰`,
    user_prompt_template: `用户问题：{{question}}

项目上下文信息：
{{contextText}}

请按照上述框架，深入分析并回答用户问题。`
  }
};

async function syncPromptsToDatabase() {
  console.log('🚀 开始同步优化后的提示词到数据库...\n');

  // 1. 先查询现有配置
  const { data: existingConfigs, error: fetchError } = await supabase
    .from('ai_feature_configs')
    .select('feature_key, feature_name, system_prompt, user_prompt_template');

  if (fetchError) {
    console.error('❌ 查询现有配置失败:', fetchError);
    return;
  }

  console.log(`📋 找到 ${existingConfigs?.length || 0} 个现有配置\n`);

  // 2. 对每个优化的提示词进行更新
  let successCount = 0;
  let skipCount = 0;
  let errorCount = 0;

  for (const [featureKey, prompts] of Object.entries(optimizedPrompts)) {
    const existing = existingConfigs?.find(c => c.feature_key === featureKey);

    if (!existing) {
      console.log(`⏭️  跳过 ${featureKey}: 数据库中不存在此配置`);
      skipCount++;
      continue;
    }

    console.log(`🔄 更新 ${featureKey} (${existing.feature_name})...`);
    console.log(`   原系统提示词长度: ${existing.system_prompt?.length || 0} 字符`);
    console.log(`   新系统提示词长度: ${prompts.system_prompt.length} 字符`);
    console.log(`   原用户提示词长度: ${existing.user_prompt_template?.length || 0} 字符`);
    console.log(`   新用户提示词长度: ${prompts.user_prompt_template.length} 字符`);

    const { error: updateError } = await supabase
      .from('ai_feature_configs')
      .update({
        system_prompt: prompts.system_prompt,
        user_prompt_template: prompts.user_prompt_template,
        updated_at: new Date().toISOString()
      })
      .eq('feature_key', featureKey);

    if (updateError) {
      console.log(`   ❌ 更新失败:`, updateError.message);
      errorCount++;
    } else {
      console.log(`   ✅ 更新成功`);
      successCount++;
    }
    console.log('');
  }

  // 3. 输出总结
  console.log('\n' + '='.repeat(60));
  console.log('📊 同步结果统计:');
  console.log(`   ✅ 成功: ${successCount}`);
  console.log(`   ⏭️  跳过: ${skipCount}`);
  console.log(`   ❌ 失败: ${errorCount}`);
  console.log('='.repeat(60));

  if (successCount > 0) {
    console.log('\n🎉 提示词同步完成！AI配置页面现在会显示优化后的提示词。');
  }
}

// 执行同步
syncPromptsToDatabase()
  .then(() => {
    console.log('\n✅ 脚本执行完成');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ 脚本执行失败:', error);
    process.exit(1);
  });