# AI 功能配置修复执行指南

**日期**：2025-10-15
**目标**：修复 AI 配置系统的触发器问题，并补充 6 个缺失的 AI 功能配置

---

## 🎯 执行概览

### 问题描述

1. **触发器时间点错误**：`BEFORE INSERT` 触发器导致外键约束失败
   ```
   ERROR: insert or update on table "ai_config_history" violates foreign key constraint "fk_feature_config"
   DETAIL: Key (feature_config_id)=(...) is not present in table "ai_feature_configs".
   ```

2. **功能配置缺失**：6 个 AI 功能没有配置（chat, conversations, generate_tags, planner, recommendations, suggest_tags）

### 解决方案

1. **修复触发器**：将 INSERT 触发器改为 `AFTER INSERT`，避免外键约束问题
2. **补充配置**：添加 6 个缺失功能的完整配置

---

## 📋 执行步骤（按顺序执行）

### 步骤 1：修复触发器时间点问题

**文件**：`supabase/migrations/20251015_fix_trigger_timing.sql`

**执行位置**：Supabase 仪表板 → SQL Editor

**操作**：
1. 复制 `20251015_fix_trigger_timing.sql` 的完整内容
2. 在 Supabase SQL Editor 中粘贴并执行
3. 验证执行成功（无错误信息）

**预期结果**：
- ✅ 旧触发器被删除
- ✅ 新触发器创建成功
- ✅ INSERT 操作使用 `AFTER INSERT` 触发器
- ✅ UPDATE 操作使用 `BEFORE UPDATE` 触发器

**验证命令**：
```sql
-- 查看触发器列表
SELECT
  trigger_name,
  event_manipulation,
  action_timing,
  event_object_table
FROM information_schema.triggers
WHERE event_object_table = 'ai_feature_configs'
ORDER BY trigger_name;

-- 预期结果：
-- trigger_name                    | event_manipulation | action_timing | event_object_table
-- --------------------------------|--------------------|--------------|-----------------
-- trigger_log_ai_config_insert    | INSERT             | AFTER        | ai_feature_configs
-- trigger_log_ai_config_update    | UPDATE             | BEFORE       | ai_feature_configs
```

---

### 步骤 2：补充缺失的 AI 功能配置

**文件**：`supabase/migrations/20251015_add_missing_ai_features.sql`

**执行位置**：Supabase 仪表板 → SQL Editor

**操作**：
1. 复制 `20251015_add_missing_ai_features.sql` 的完整内容
2. 在 Supabase SQL Editor 中粘贴并执行
3. 验证执行成功（应该插入 6 条记录）

**预期结果**：
- ✅ 6 个新功能配置成功插入
- ✅ 触发器自动创建 6 条历史记录
- ✅ 无外键约束错误
- ✅ 总配置数量从 19 增加到 25

**验证命令**：
```sql
-- 验证新增配置
SELECT feature_key, feature_name, category, is_enabled
FROM ai_feature_configs
WHERE feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
ORDER BY feature_key;

-- 预期结果：6 条记录
-- feature_key          | feature_name | category | is_enabled
-- ---------------------|--------------|----------|------------
-- chat                 | AI聊天       | chat     | t
-- conversations        | 会话管理     | chat     | t
-- generate_tags        | 标签生成     | other    | t
-- planner              | 智能规划器   | project  | t
-- recommendations      | 推荐系统     | analysis | t
-- suggest_tags         | 标签建议     | other    | t

-- 统计总配置数量
SELECT COUNT(*) as total_features FROM ai_feature_configs;
-- 预期结果：25

-- 验证历史记录（每个功能应该有 1 条 CREATE 记录）
SELECT feature_key, change_type, COUNT(*) as count
FROM ai_config_history
WHERE feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
  AND change_type = 'create'
GROUP BY feature_key, change_type
ORDER BY feature_key;

-- 预期结果：6 条记录，每条 count = 1
```

---

### 步骤 3：验证 AI 设置界面

**操作**：
1. 访问应用的 AI 设置页面：`http://localhost:3000/settings/ai-config`
2. 检查左侧功能列表

**验证清单**：
- [ ] 左侧列表显示 **25 个** AI 功能
- [ ] 可以搜索到 "chat", "conversations", "planner" 等新增功能
- [ ] 点击每个新增功能，右侧配置编辑器正常显示
- [ ] 功能分类筛选正常工作（chat, project, analysis, other）
- [ ] 每个功能都有系统提示词和用户提示词模板
- [ ] 模型选择器可以切换主模型和备用模型（如果已配置）

**分类统计验证**：
- **project**（项目）：5 个
- **chat**（对话）：4 个
- **analysis**（分析）：5 个
- **report**（报告）：2 个
- **task**（任务）：1 个
- **other**（其他）：8 个

---

### 步骤 4：功能测试（可选但推荐）

#### 测试 1：修改配置并保存

1. 选择 "chat" 功能
2. 修改系统提示词的某个文字
3. 点击保存
4. 刷新页面，验证修改已保存

**验证命令**：
```sql
-- 查看配置历史（应该有 1 条 create + 1 条 update）
SELECT change_type, created_at
FROM ai_config_history
WHERE feature_key = 'chat'
ORDER BY created_at DESC;
```

#### 测试 2：模型切换

1. 选择 "planner" 功能
2. 切换主模型为 "Gemini 2.5 Flash"
3. 保存
4. 调用 `/api/ai/planner` API，验证使用了新模型

#### 测试 3：API 调用验证

**chat 功能测试**：
```bash
curl -X POST http://localhost:3000/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "你好，请介绍一下项目管理的核心概念",
    "conversationHistory": []
  }'
```

**planner 功能测试**：
```bash
curl -X POST http://localhost:3000/api/ai/planner/clarify \
  -H "Content-Type: application/json" \
  -d '{
    "userInput": "我想做一个电商网站"
  }'
```

---

## 🔧 故障排查

### 问题 1：触发器修复后仍然报外键错误

**原因**：可能有其他会话持有旧触发器的引用

**解决方案**：
```sql
-- 强制终止所有活动连接（谨慎使用）
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE datname = current_database()
  AND pid <> pg_backend_pid();

-- 重新执行步骤 1 的触发器修复脚本
```

### 问题 2：功能配置插入失败（重复键）

**原因**：某些 `feature_key` 已存在

**解决方案**：
```sql
-- 检查已存在的配置
SELECT feature_key FROM ai_feature_configs
WHERE feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags');

-- 如果确认需要覆盖，迁移脚本会自动使用 ON CONFLICT DO UPDATE
```

### 问题 3：AI 设置页面显示不正确

**排查步骤**：

1. **检查 API 响应**：
   ```bash
   curl http://localhost:3000/api/ai-config/features?include_models=true
   ```
   应该返回 25 个功能的 JSON 数组

2. **检查浏览器控制台**：
   - 打开浏览器开发者工具（F12）
   - 查看 Console 是否有 JavaScript 错误
   - 查看 Network 面板，确认 API 请求成功

3. **清除缓存**：
   - 硬刷新页面（Ctrl+Shift+R 或 Cmd+Shift+R）
   - 清除浏览器缓存和 Cookies

### 问题 4：模型选择器为空

**原因**：`selected_model_id` 为 NULL（原始脚本没有设置模型引用）

**解决方案**：
```sql
-- 为所有新增功能设置默认模型
UPDATE ai_feature_configs
SET
  selected_model_id = (SELECT id FROM ai_available_models WHERE model_id = 'deepseek/deepseek-chat-v3.1' LIMIT 1),
  fallback_model_id = (SELECT id FROM ai_available_models WHERE model_id = 'anthropic/claude-sonnet-4' LIMIT 1)
WHERE feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
  AND selected_model_id IS NULL;
```

---

## 📊 执行后验证检查表

### 数据库验证

- [ ] 触发器列表包含 2 个触发器（insert 和 update）
- [ ] `ai_feature_configs` 表有 25 条记录
- [ ] `ai_config_history` 表有对应的历史记录
- [ ] 所有新增功能的 `is_enabled = true`
- [ ] 所有新增功能都有系统提示词和用户提示词模板

### UI 验证

- [ ] AI 设置页面加载无错误
- [ ] 功能列表显示 25 个项目
- [ ] 搜索功能正常工作
- [ ] 分类筛选正常工作
- [ ] 配置编辑器可以编辑并保存

### 功能验证

- [ ] 修改配置后保存成功
- [ ] 配置历史正确记录变更
- [ ] API 调用使用了正确的配置
- [ ] 模型切换生效

---

## 🚀 后续优化建议

### 短期（本周）

1. **为所有功能配置默认模型**：
   - 修改迁移脚本，添加 `selected_model_id` 和 `fallback_model_id`
   - 参考 Code Review 报告的建议

2. **创建 Zod 验证 Schema**：
   - 为每个功能的 JSON 响应创建验证 schema
   - 参考 `/lib/validations/ai-planner.ts`

3. **更新 API 路由使用新配置**：
   - 修改 `/app/api/ai/chat/route.ts` 等使用配置系统
   - 替换硬编码的提示词和模型选择

### 中期（本月）

1. **配置预设模板**：
   - 提供"快速响应"、"高质量输出"、"成本优化"等预设
   - 支持一键切换配置方案

2. **配置导入导出**：
   - 实现配置的 JSON 导出功能
   - 支持从文件导入配置

3. **使用统计仪表板**：
   - 展示每个功能的调用次数
   - Token 消耗统计和成本分析

### 长期（本季度）

1. **A/B 测试系统**：
   - 利用版本管理进行 A/B 测试
   - 自动收集效果数据并推荐最优配置

2. **智能配置推荐**：
   - 基于使用数据自动优化参数
   - 提供配置优化建议

3. **多环境支持**：
   - 开发/测试/生产环境的配置隔离
   - 配置的灰度发布机制

---

## 📚 相关文档

- [AI 功能配置完整性检查报告](./AI功能配置完整性检查报告.md)
- [AI 配置系统数据库设计](../supabase/migrations/20250927_ai_config_system.sql)
- [触发器修复脚本](../supabase/migrations/20251015_fix_trigger_timing.sql)
- [功能补充脚本](../supabase/migrations/20251015_add_missing_ai_features.sql)

---

## ✅ 执行确认

执行完成后，请在此处签名确认：

- **执行人**：_______________
- **执行日期**：_______________
- **验证结果**：✅ 通过 / ❌ 失败
- **备注**：_______________

---

**文档版本**：v1.0
**最后更新**：2025-10-15
**维护人**：项目负责人
