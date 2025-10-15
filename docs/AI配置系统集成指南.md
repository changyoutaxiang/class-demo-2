# AI 配置系统集成指南

**目标**：将现有的 AI API 迁移到配置系统，实现统一的提示词和模型管理

---

## 🎯 核心优势

### 使用配置系统后的好处

1. **统一管理**：所有提示词和模型选择在一个地方配置
2. **热更新**：修改配置无需重新部署代码
3. **A/B 测试**：轻松切换不同的提示词版本
4. **使用统计**：自动追踪每个功能的调用次数
5. **备用模型**：主模型失败时自动降级到备用模型
6. **版本管理**：完整的配置变更历史

---

## 📚 核心文件

### 1. 配置辅助函数
[file:///Users/wangdong/Desktop/项目管理%20new/project-manager/lib/ai/ai-config-helper.ts](lib/ai/ai-config-helper.ts)

**主要函数**：
- `getAIFeatureConfig(featureKey)` - 获取单个功能配置
- `callAIFeature(params)` - 调用 AI 功能（推荐使用）
- `renderPromptTemplate(template, variables)` - 渲染提示词模板

### 2. 验证 Schema
[file:///Users/wangdong/Desktop/项目管理%20new/project-manager/lib/validations/ai-features.ts](lib/validations/ai-features.ts)

**包含的 Schema**：
- `ChatRequestSchema` / `ChatResponseSchema`
- `ConversationRequestSchema` / `ConversationResponseSchema`
- `GenerateTagsRequestSchema` / `GenerateTagsResponseSchema`
- `RecommendationsRequestSchema` / `RecommendationsResponseSchema`
- `SuggestTagsRequestSchema` / `SuggestTagsResponseSchema`

### 3. 示例 API
[file:///Users/wangdong/Desktop/项目管理%20new/project-manager/app/api/ai/chat/route.ts](app/api/ai/chat/route.ts)

---

## 🔧 迁移步骤

### 步骤 1：确定 feature_key

查看数据库中的配置：
```sql
SELECT feature_key, feature_name FROM ai_feature_configs ORDER BY feature_key;
```

或者查看[AI功能配置完整性检查报告](./AI功能配置完整性检查报告.md)中的功能清单。

### 步骤 2：创建或使用现有的 Zod Schema

如果是新功能，在 `lib/validations/ai-features.ts` 中添加相应的 Schema。

如果是已有功能（如 planner），使用现有的 Schema（`lib/validations/ai-planner.ts`）。

### 步骤 3：重写 API 路由

**旧代码模式**（硬编码）：
```typescript
import { callOpenRouter } from '@/lib/ai/openrouter-client';

export async function POST(req: NextRequest) {
  const body = await req.json();

  // 硬编码的提示词
  const systemPrompt = "你是一个...";
  const userPrompt = `用户输入：${body.input}`;

  // 硬编码的模型
  const response = await callOpenRouter({
    model: 'deepseek/deepseek-chat-v3.1',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.7,
    max_tokens: 2000,
  });

  return NextResponse.json({ data: response.content });
}
```

**新代码模式**（使用配置系统）：
```typescript
import { callAIFeature } from '@/lib/ai/ai-config-helper';
import { YourRequestSchema, YourResponseSchema, safeParse } from '@/lib/validations/ai-features';

export async function POST(req: NextRequest) {
  try {
    // 1. 解析并验证请求
    const body = await req.json();
    const validationResult = safeParse(YourRequestSchema, body);

    if (!validationResult.success) {
      return NextResponse.json(
        { success: false, error: validationResult.error },
        { status: 400 }
      );
    }

    const { input, otherParams } = validationResult.data;

    // 2. 准备模板变量（对应数据库中的 {{variable}}）
    const variables = {
      input,
      otherParams,
      // ... 其他变量
    };

    // 3. 调用 AI 功能（配置系统会自动处理提示词和模型）
    const result = await callAIFeature<YourResponseType>({
      featureKey: 'your_feature_key', // 对应数据库中的 feature_key
      variables,
      // 可选：覆盖配置
      overrideConfig: {
        temperature: 0.8, // 可选
        maxTokens: 3000,  // 可选
        model: 'anthropic/claude-sonnet-4', // 可选
      },
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    // 4. 返回响应
    return NextResponse.json({
      success: true,
      data: result.data,
      metadata: result.metadata,
    });
  } catch (error) {
    console.error('API error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
```

---

## 📝 完整示例：generate-tags API

### 1. 数据库配置（已在 `20251015_add_missing_ai_features.sql` 中）

```sql
-- feature_key: generate_tags
-- system_prompt: "你是一个标签生成专家..."
-- user_prompt_template: "内容类型：{{contentType}}\n\n内容：\n{{content}}"
```

### 2. Zod Schema（已在 `lib/validations/ai-features.ts` 中）

```typescript
export const GenerateTagsRequestSchema = z.object({
  content: z.string().min(5).max(10000),
  contentType: z.enum(['notebook', 'task', 'project', 'file', 'other']).optional(),
  existingTags: z.array(z.string()).max(50).optional(),
  maxTags: z.number().int().min(1).max(20).default(8),
});

export const GenerateTagsResponseSchema = z.object({
  tags: z.array(z.string().min(2).max(20)).min(3).max(8),
  primary_tag: z.string().min(2).max(20),
  confidence: z.number().min(0).max(1),
});
```

### 3. API 路由实现

```typescript
// app/api/ai/generate-tags/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { callAIFeature } from '@/lib/ai/ai-config-helper';
import {
  GenerateTagsRequestSchema,
  GenerateTagsResponseSchema,
  safeParse,
  extractAndValidateJson,
} from '@/lib/validations/ai-features';

export async function POST(req: NextRequest) {
  try {
    // 1. 验证请求
    const body = await req.json();
    const validationResult = safeParse(GenerateTagsRequestSchema, body);

    if (!validationResult.success) {
      return NextResponse.json(
        { success: false, error: validationResult.error },
        { status: 400 }
      );
    }

    const { content, contentType, existingTags } = validationResult.data;

    // 2. 准备变量
    const variables = {
      content,
      contentType: contentType || 'other',
      existingTags: existingTags ? existingTags.join(', ') : null,
    };

    // 3. 调用 AI
    const result = await callAIFeature<string>({
      featureKey: 'generate_tags',
      variables,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    // 4. 验证 AI 响应（JSON 格式）
    const parsedResult = extractAndValidateJson(
      GenerateTagsResponseSchema,
      result.data
    );

    if (!parsedResult.success) {
      return NextResponse.json(
        { success: false, error: `AI 响应格式错误: ${parsedResult.error}` },
        { status: 500 }
      );
    }

    // 5. 返回结果
    return NextResponse.json({
      success: true,
      data: parsedResult.data,
      metadata: result.metadata,
    });
  } catch (error) {
    console.error('Generate tags API error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
```

---

## 🎨 提示词模板语法

配置系统支持 Handlebars 风格的模板语法：

### 1. 简单变量替换
```handlebars
用户输入：{{userInput}}
项目名称：{{projectName}}
```

### 2. 条件块
```handlebars
{{#if context}}
上下文信息：
{{context}}
{{/if}}
```

### 3. 循环块
```handlebars
{{#each items}}
- {{this}}
{{/each}}
```

### 4. 实际使用示例

**数据库配置**：
```sql
user_prompt_template = '
内容：{{content}}

{{#if existingTags}}
已有标签：{{existingTags}}
{{/if}}

{{#if similarContent}}
相似内容的标签：
{{#each similarContent}}
- {{this.tags}}
{{/each}}
{{/if}}

请生成相关标签。
'
```

**API 调用**：
```typescript
const variables = {
  content: "这是一个项目管理系统",
  existingTags: "项目, 管理",
  similarContent: [
    { tags: "任务, 计划" },
    { tags: "协作, 团队" },
  ],
};

await callAIFeature({ featureKey: 'generate_tags', variables });
```

**实际发送给 AI 的提示词**：
```
内容：这是一个项目管理系统

已有标签：项目, 管理

相似内容的标签：
- 任务, 计划
- 协作, 团队

请生成相关标签。
```

---

## 🔍 调试技巧

### 1. 查看实际发送的提示词

在 `callAIFeature` 函数中添加日志：
```typescript
console.log('System Prompt:', systemPrompt);
console.log('User Prompt:', userPrompt);
```

### 2. 测试配置是否生效

在 Supabase SQL Editor 中：
```sql
SELECT feature_key, system_prompt, user_prompt_template, temperature, max_tokens
FROM ai_feature_configs
WHERE feature_key = 'your_feature_key';
```

### 3. 查看使用统计

```sql
SELECT feature_key, feature_name, usage_count, last_used_at
FROM ai_feature_configs
ORDER BY usage_count DESC;
```

### 4. 验证 Schema

```typescript
import { GenerateTagsResponseSchema, safeParse } from '@/lib/validations/ai-features';

const testData = {
  tags: ["项目管理", "任务", "协作"],
  primary_tag: "项目管理",
  confidence: 0.95
};

const result = safeParse(GenerateTagsResponseSchema, testData);
console.log(result);
```

---

## 📊 待迁移的 API 清单

### ✅ 已迁移
- [x] `chat` - AI聊天（示例实现）

### ⏳ 待迁移（按优先级）

#### 高优先级（核心功能）
- [ ] `planner` - 智能规划器（使用现有的 ai-planner.ts Schema）
- [ ] `conversations` - 会话管理
- [ ] `generate_tags` - 标签生成
- [ ] `recommendations` - 推荐系统

#### 中优先级（辅助功能）
- [ ] `suggest_tags` - 标签建议
- [ ] `qa_assistant` - AI问答
- [ ] `progress_analysis` - 进度分析
- [ ] `task_recommendation` - 任务推荐

#### 低优先级（可选迁移）
- [ ] `weekly_report` - 周报生成
- [ ] `text_polish` - 文本润色
- [ ] `title_generation` - 标题生成
- [ ] `generate_markdown` - Markdown生成

---

## 🚀 迁移计划

### 本周目标（5个核心 API）
1. `planner` - 智能规划器
2. `conversations` - 会话管理
3. `generate_tags` - 标签生成
4. `recommendations` - 推荐系统
5. `suggest_tags` - 标签建议

### 下周目标（4个辅助 API）
1. `qa_assistant` - AI问答
2. `progress_analysis` - 进度分析
3. `task_recommendation` - 任务推荐
4. `weekly_report` - 周报生成

### 迁移验证步骤
1. ✅ API 代码修改完成
2. ✅ 本地测试通过
3. ✅ Zod Schema 验证正确
4. ✅ 使用统计正常增长
5. ✅ 备用模型降级逻辑验证
6. ✅ Code Review 通过

---

## 📚 相关文档

- [AI 功能配置完整性检查报告](./AI功能配置完整性检查报告.md)
- [AI 功能配置修复执行指南](./AI功能配置修复执行指南.md)
- [配置辅助函数](../lib/ai/ai-config-helper.ts)
- [验证 Schema](../lib/validations/ai-features.ts)
- [Chat API 示例](../app/api/ai/chat/route.ts)

---

**文档版本**：v1.0
**最后更新**：2025-10-15
**维护人**：项目负责人
