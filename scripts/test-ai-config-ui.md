# AI 配置界面验证测试清单

**测试日期**：2025-10-15
**测试目标**：验证所有 25 个 AI 功能可以在设置界面正常显示和配置

---

## 📋 测试步骤

### 1. 访问 AI 设置页面

**URL**：`http://localhost:3000/settings/ai-config`

**预期结果**：
- [ ] 页面正常加载，无 JavaScript 错误
- [ ] 显示标题"🤖 AI配置管理"
- [ ] 显示说明文字"统一管理所有AI功能的模型选择和提示词配置"

---

### 2. 检查功能列表（左侧面板）

**操作**：查看左侧功能列表

**预期结果**：
- [ ] 显示 **25 个** AI 功能（而不是之前的 19 个）
- [ ] 功能列表按分类或字母顺序排列
- [ ] 每个功能显示名称和简短描述

**重点检查新增的 6 个功能**：
- [ ] ✅ **chat** - AI聊天
- [ ] ✅ **conversations** - 会话管理
- [ ] ✅ **generate_tags** - 标签生成
- [ ] ✅ **planner** - 智能规划器
- [ ] ✅ **recommendations** - 推荐系统
- [ ] ✅ **suggest_tags** - 标签建议

---

### 3. 测试搜索功能

**操作 1**：在搜索框输入 "chat"

**预期结果**：
- [ ] 筛选出 2-3 个相关功能（chat, conversations 等）
- [ ] 其他功能被隐藏

**操作 2**：在搜索框输入 "planner"

**预期结果**：
- [ ] 只显示 "智能规划器" 功能
- [ ] 清除搜索后恢复所有功能

---

### 4. 测试分类筛选

**操作**：点击分类筛选器（如果有）

**预期结果**：
- [ ] **project**（项目）：5 个功能
- [ ] **chat**（对话）：4 个功能
- [ ] **analysis**（分析）：5 个功能
- [ ] **report**（报告）：2 个功能
- [ ] **task**（任务）：1 个功能
- [ ] **other**（其他）：8 个功能

---

### 5. 检查配置编辑器（右侧面板）

**操作**：点击 "chat" 功能

**预期结果**：
- [ ] 右侧显示配置编辑器
- [ ] 显示功能名称：AI聊天
- [ ] 显示功能描述：通用 AI 对话功能，支持自由对话
- [ ] 显示分类：chat

**配置项检查**：
- [ ] **系统提示词**：有内容，包含"你是一个专业且友好的 AI 助手"等文字
- [ ] **用户提示词模板**：有内容，包含 `{{message}}`, `{{conversationHistory}}` 等变量
- [ ] **模型选择**：显示主模型和备用模型选择器
- [ ] **温度参数**：显示 0.70（或滑块）
- [ ] **最大 Token 数**：显示 2000

---

### 6. 测试其他新增功能的配置

#### 6.1 测试 "conversations" 功能

**操作**：点击 "conversations" 功能

**预期结果**：
- [ ] 配置编辑器正常显示
- [ ] 系统提示词包含"你是一个会话管理助手"
- [ ] 用户提示词模板包含 `{{messages}}`, `{{newMessage}}` 变量

#### 6.2 测试 "planner" 功能

**操作**：点击 "planner" 功能

**预期结果**：
- [ ] 配置编辑器正常显示
- [ ] 系统提示词包含"你是一个专业的项目规划助手"
- [ ] 用户提示词模板包含 `{{userInput}}`, `{{previousInteraction}}` 变量
- [ ] 最大 Token 数显示为 3000（比其他功能更高）

#### 6.3 测试 "generate_tags" 功能

**操作**：点击 "generate_tags" 功能

**预期结果**：
- [ ] 配置编辑器正常显示
- [ ] 系统提示词包含"你是一个标签生成专家"
- [ ] 温度参数显示为 0.60（比 chat 低）
- [ ] 最大 Token 数显示为 1000（比其他功能更低）

---

### 7. 测试配置修改和保存

**操作**：
1. 选择 "chat" 功能
2. 修改系统提示词中的某个文字（例如添加一个测试标记）
3. 点击"保存"按钮

**预期结果**：
- [ ] 保存成功，显示成功提示
- [ ] 刷新页面后，修改仍然存在
- [ ] 配置历史中记录了这次修改（可在数据库中验证）

**验证 SQL**：
```sql
SELECT change_type, created_at, changed_by
FROM ai_config_history
WHERE feature_key = 'chat'
ORDER BY created_at DESC
LIMIT 2;

-- 应该看到 1 条 CREATE 和 1 条 UPDATE 记录
```

---

### 8. 测试模型选择（如果已配置）

**操作**：
1. 选择 "planner" 功能
2. 查看主模型选择器
3. 尝试切换到不同的模型

**预期结果**：
- [ ] 模型选择器显示可用模型列表
- [ ] 可以选择不同的模型
- [ ] 保存后模型选择生效

**注意**：如果模型选择器为空，需要执行以下 SQL 为功能配置默认模型：
```sql
UPDATE ai_feature_configs
SET
  selected_model_id = (SELECT id FROM ai_available_models WHERE model_id = 'deepseek/deepseek-chat-v3.1' LIMIT 1),
  fallback_model_id = (SELECT id FROM ai_available_models WHERE model_id = 'anthropic/claude-sonnet-4' LIMIT 1)
WHERE feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
  AND selected_model_id IS NULL;
```

---

### 9. 浏览器控制台检查

**操作**：
1. 打开浏览器开发者工具（F12）
2. 查看 Console 标签
3. 查看 Network 标签

**预期结果**：
- [ ] Console 没有错误（Error）信息
- [ ] 可能有一些警告（Warning），但没有红色错误
- [ ] Network 标签显示 `/api/ai-config/features` 请求成功（状态码 200）
- [ ] API 响应的 JSON 包含 25 个功能

---

### 10. 功能完整性核对

**操作**：逐个确认所有 25 个功能都在列表中

**功能清单**：

#### Project（项目）- 5 个
- [ ] project_decompose - 项目拆解
- [ ] simple_decompose - 简单拆解
- [ ] generate_project - 项目生成
- [ ] create_from_markdown - 从Markdown创建
- [ ] **planner** - 智能规划器 ⭐ 新增

#### Chat（对话）- 4 个
- [ ] qa_assistant - AI问答助手
- [ ] dialogue_engine - 对话引擎
- [ ] **chat** - AI聊天 ⭐ 新增
- [ ] **conversations** - 会话管理 ⭐ 新增

#### Analysis（分析）- 5 个
- [ ] progress_analysis - 进度分析
- [ ] progress_analysis_v2 - 进度分析 v2
- [ ] quick_analyze - 快速分析
- [ ] risk_alert - 风险预警
- [ ] **recommendations** - 推荐系统 ⭐ 新增

#### Report（报告）- 2 个
- [ ] weekly_report - 周报生成
- [ ] report_generation - 报告生成

#### Task（任务）- 1 个
- [ ] task_recommendation - 任务推荐

#### Other（其他）- 8 个
- [ ] natural_language - 自然语言理解
- [ ] generate_markdown - Markdown生成
- [ ] knowledge_sync - 知识同步
- [ ] templates_management - 模板管理
- [ ] text_polish - 文本润色
- [ ] title_generation - 标题生成
- [ ] **generate_tags** - 标签生成 ⭐ 新增
- [ ] **suggest_tags** - 标签建议 ⭐ 新增

---

## 📊 测试总结

### 通过标准

- ✅ 所有 25 个功能都显示在列表中
- ✅ 6 个新增功能可正常选择和配置
- ✅ 搜索和筛选功能正常工作
- ✅ 配置编辑器可正常显示和修改
- ✅ 配置保存功能正常
- ✅ 无 JavaScript 错误

### 测试结果

- [ ] **✅ 全部通过** - 可以投入使用
- [ ] **⚠️ 部分通过** - 需要修复以下问题：
  - 问题 1：_______________
  - 问题 2：_______________
- [ ] **❌ 测试失败** - 需要回滚或重新修复

### 发现的问题

记录测试过程中发现的任何问题：

1. _______________
2. _______________
3. _______________

---

## 🔧 常见问题排查

### 问题 1：功能列表只显示 19 个，没有新增的 6 个

**可能原因**：
- API 缓存问题
- 数据库查询没有返回新增功能

**排查步骤**：
1. 检查 Network 面板，查看 API 响应
2. 在 Supabase 运行验证 SQL 脚本
3. 清除浏览器缓存并硬刷新（Ctrl+Shift+R）

### 问题 2：模型选择器为空

**可能原因**：
- 新增功能的 `selected_model_id` 为 NULL

**解决方案**：
运行以下 SQL 设置默认模型：
```sql
UPDATE ai_feature_configs
SET
  selected_model_id = (SELECT id FROM ai_available_models WHERE model_id = 'deepseek/deepseek-chat-v3.1' LIMIT 1),
  fallback_model_id = (SELECT id FROM ai_available_models WHERE model_id = 'anthropic/claude-sonnet-4' LIMIT 1)
WHERE feature_key IN ('chat', 'conversations', 'generate_tags', 'planner', 'recommendations', 'suggest_tags')
  AND selected_model_id IS NULL;
```

### 问题 3：保存配置失败

**可能原因**：
- 权限问题（RLS 策略）
- 数据验证失败

**排查步骤**：
1. 查看浏览器 Console 的错误信息
2. 查看 Network 面板的 API 响应
3. 检查 Supabase 日志

---

## ✅ 测试签名

- **测试人**：_______________
- **测试日期**：_______________
- **测试结果**：_______________
- **备注**：_______________

---

**文档版本**：v1.0
**最后更新**：2025-10-15
