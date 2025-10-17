# 设置页「AI统计」修复与优化方案

## 现状与痛点
- 前端组件 `app/(dashboard)/settings/components/ai-usage-stats.tsx` 通过 `/api/ai-usage-stats` 获取数据，但统计结果长期依赖接口中的模拟数据分支（`app/api/ai-usage-stats/route.ts:236` 起），真实库表数据未被消费。
- API 虽然查询 `ai_conversations`、`ai_messages`、`ai_generation_logs` 和 `ai_feature_configs`，但由于业务链路未写入 token、成本、使用次数等核心字段，查询结果通常为空，触发“写死”数据回退。
- `dialogue` 与 `project` 相关接口中，AI 调用结果仅保存文本，缺少 `model_used`、`token_count`、`tokens_used` 等统计信息（例如 `app/api/ai/dialogue/route.ts:51-118`、`app/api/ai/generate-project/route.ts:118-210`），导致统计口径源头缺失。
- `lib/ai/unified-service.ts:209-244` 试图更新 `usage_count` 却把 `supabase.rpc` 直接塞进 `update`，实际不会生效；真正的统计函数 `increment_ai_feature_usage` 仅在 `lib/ai/ai-config-helper.ts:220-270` 调用，仍然无法覆盖对话类功能。
- `OpenRouterClient` 忽略了功能配置选用的模型（`lib/ai/openrouter-client.ts:20-96` 固定使用 `AI_CONFIG.model.primary`），与统计面展示的“模型维度”不一致。

## 修复目标
1. **真实可用**：AI 使用统计默认展示 Supabase 中用户真实调用的 Token、次数、成本、模型分布；在无数据场景优雅提示而非伪造数据。
2. **口径统一**：对话、生成、分析等所有 AI 请求都记录同一套 usage 数据（模型 ID、输入/输出 token、推算成本、调用耗时）。
3. **体验优化**：前端缓存机制继续保留，但补充空态、错误提示和刷新策略，让用户理解数据为何为空。
4. **可验证**：提供自动化回归（单元或集成测试）与手动验收脚本，保证后续模型变更或表结构调整不会破坏统计口径。

## 推荐实施路径

### 1. 数据采集补全（首先落地）
- **对话链路补充 usage 元数据**  
  - 在 `dialogueOrchestrator.processMessage` 完成 AI 请求后，从调用结果返回的 `usage` 中提取 `promptTokens`、`completionTokens`、`totalTokens`、`estimatedCost` 和最终选择的 `model`。  
  - 更新 `app/api/ai/dialogue/route.ts`，在写入 `ai_messages` 时填充 `token_count`、`model_used`、`metadata.usage`；同时 `ai_conversations` 累加 `total_tokens_used`，保留最近一次调用成本。
- **项目生成链路写入 tokens_used**  
  - `structureGenerator` / `projectCreator` 拿到 OpenRouter 返回后，将 `response.usage` 传给 `projectCreator.saveGenerationLog`（目前传入 `{}`）。  
  - 设定数据格式：`tokens_used = { input: promptTokens, output: completionTokens, total: totalTokens, cost: estimatedCost }`，并在日志表中增加相应字段（若尚未存在则调整 Supabase schema）。
- **统一模型 ID**  
  - 扩展 `OpenRouterClient.chat` 接收模型参数，`callAIFeature` 根据 `selected_model_id` / `fallback_model_id` 传入，确保数据库记录的模型与实际调用保持一致。
- **修复功能调用计数**  
  - 删除 `lib/ai/unified-service.ts` 中失效的 `logUsage` 更新逻辑，改用 `increment_ai_feature_usage`，或将对话类功能纳入该函数调用，确保 `ai_feature_configs.usage_count` 能真实反映调用次数。

### 2. 统计 API 重构
- **移除硬编码的模拟数据**  
  - 在 `app/api/ai-usage-stats/route.ts` 中删除“mockData”分支，改为在无数据时返回显式空统计 `{ summary: 0, modelStats: [], featureStats: [] }` 并附带提示字段（例如 `hasData: false`）。  
  - 记录调试日志到 `logger`，保留必要的 trace，方便排查环境问题。
- **防止重复计算**  
  - 当前实现同时累加了 `ai_conversations.total_tokens_used` 与 `ai_messages.token_count`，存在重复计数风险。建议统一以消息级（`ai_messages`）为主，或对 conversation 表仅用于补充元信息。  
  - 对 `ai_generation_logs.tokens_used` 进行结构校验，避免缺字段时报错；必要时增加类型守卫。
- **补充成本换算策略**  
  - 将成本计算封装为 `getModelPricing(modelId)`，读取 `ai_available_models` 或配置文件，避免硬编码在接口内部。

### 3. 前端体验与缓存优化
- `AIUsageStats` 组件中 `supabase.auth.getUser()` 可删减，直接依赖 API 的 401 返回，减少一次额外请求。  
- 在 `stats === null` 且 `!loading`、`!error` 场景下渲染空状态卡片，说明“当前时间范围无数据”，并引导用户执行 AI 功能后刷新。  
- 为避免过期缓存误导用户，`statsCache` 可存入 `hasData` 标记，若为 `false` 则缩短缓存时间或允许“刷新”按钮强制绕过缓存。

### 4. 验证与可观测性
- **单元/集成测试**：  
  - 为 `app/api/ai-usage-stats/route.ts` 添加 Vitest 测试，模拟 Supabase 返回场景（无数据、仅消息、有生成日志），断言统计口径正确。  
  - 为 `callAIFeature` 与 `dialogueOrchestrator` 添加用例，确认模型传递、usage 写入未被回归。
- **数据库校验脚本**：  
  - 在 `scripts/` 目录新增一个 `verify-ai-usage-stats.ts`，快速输出最近调用的 tokens/cost，部署前运行确保环境配置完善。
- **监控**：  
  - 建议在日志中统一输出 `<featureKey, modelId, tokens, cost>`，并考虑后续将统计结果推送到内部监控或可视化看板。

## 验收标准
- 用户完成一次 AI 对话后刷新设置页，可以看到真实的“今日调用次数 / Tokens / 成本 / 模型分布”。  
- 统计接口在数据库为空时返回空结果并提示，而非伪造数据；回归测试通过。  
- Supabase 表 `ai_messages.token_count`、`ai_generation_logs.tokens_used` 等字段持续增长，与 OpenRouter 调用日志一致。

## 风险与依赖
- 需要确认 Supabase 中相关表和字段已上云（若缺失需补充迁移）；安全策略（RLS、函数权限）必须允许服务端写入。  
- OpenRouter 定价策略如变更，需要同步更新成本映射表。  
- 若 AI 请求失败率较高，应避免统计流程导致接口慢查询，可适当引入异步队列或计划任务做聚合。
