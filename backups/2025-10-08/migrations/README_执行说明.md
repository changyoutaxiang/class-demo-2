# AI配置管理系统 - 数据库迁移执行指南

## 📋 执行步骤

### 前置条件
- 确保已登录 Supabase 控制台
- 进入你的项目
- 打开 SQL Editor (左侧菜单)

---

### 第1步：创建数据表 ✅

**文件**: `EXECUTE_THIS_01_create_tables.sql`

**操作**:
1. 打开该文件，复制全部内容
2. 在 Supabase SQL Editor 中粘贴
3. 点击 "Run" 执行
4. 确认返回: `✅ 第1部分执行完成：数据表已创建`

**创建的表**:
- `ai_available_models` - 可用AI模型库（9个模型）
- `ai_feature_configs` - AI功能配置表（19个功能）
- `ai_config_history` - 配置变更历史表

---

### 第2步：插入初始数据 ✅

**文件**: `EXECUTE_THIS_02_insert_data.sql`

**操作**:
1. 打开该文件，复制全部内容
2. 在 Supabase SQL Editor 中粘贴
3. 点击 "Run" 执行
4. 确认返回: `✅ 第2部分执行完成：初始数据已插入`
5. 检查 `models_count` 应为 9，`features_count` 应为 19

**插入的数据**:
- 9个AI模型（Gemini, GPT-5, Claude等）
- 19个AI功能配置（项目拆解、问答、分析等）

---

### 第3步：添加约束和安全策略 ✅

**文件**: `EXECUTE_THIS_03_add_constraints_and_rls.sql`

**操作**:
1. 打开该文件，复制全部内容
2. 在 Supabase SQL Editor 中粘贴
3. 点击 "Run" 执行
4. 确认返回: `✅ AI配置管理系统安装完成！`
5. 查看返回的两个验证表格

**添加的内容**:
- 外键约束（模型关联）
- 自动触发器（时间戳、历史记录）
- RLS安全策略
- 设置默认模型（Gemini 2.5 Flash + GPT-5 Mini）

---

## 🔍 验证安装

执行以下SQL验证数据是否正确：

```sql
-- 查看所有模型
SELECT model_name, provider, category FROM ai_available_models ORDER BY sort_order;

-- 查看所有功能配置
SELECT
  feature_key,
  feature_name,
  category,
  is_enabled
FROM ai_feature_configs
ORDER BY category, feature_key;

-- 检查默认模型是否设置
SELECT
  fc.feature_name,
  m.model_name as selected_model
FROM ai_feature_configs fc
LEFT JOIN ai_available_models m ON fc.selected_model_id = m.id
LIMIT 5;
```

**期望结果**:
- ✅ 9个模型记录
- ✅ 19个功能配置记录
- ✅ 每个功能都有selected_model_id

---

## 📊 数据库结构概览

```
ai_available_models (9条记录)
├── Google Gemini 2.5 Flash ⭐ (默认)
├── Google Gemini 2.0 Flash (Free)
├── OpenAI GPT-5 Mini (备用)
├── OpenAI GPT-5 Chat
├── OpenAI GPT-5
├── Claude 3.5 Sonnet
├── Claude Sonnet 4
├── DeepSeek Chat v3.1
└── Claude 3 Opus

ai_feature_configs (19条记录)
├── 项目类 (5个): project_decompose, generate_project, etc.
├── 任务类 (3个): task_recommendation, simple_decompose, etc.
├── 分析类 (4个): progress_analysis, risk_alert, etc.
├── 报告类 (3个): weekly_report, report_generation, etc.
└── 对话类 (4个): qa_assistant, dialogue_engine, etc.

ai_config_history (变更历史)
└── 自动记录所有配置变更
```

---

## ⚠️ 常见问题

### Q1: 执行第1步时提示表已存在
**A**: 正常情况，SQL使用了 `IF NOT EXISTS`，不会重复创建

### Q2: 执行第2步时提示重复键错误
**A**: 正常情况，SQL使用了 `ON CONFLICT DO NOTHING`，不会重复插入

### Q3: 某些模型或功能未插入
**A**: 检查是否有语法错误，或分批执行INSERT语句

### Q4: RLS策略设置失败
**A**: 确保你有足够的权限，或在Supabase控制台中手动设置RLS

---

## 🎯 下一步

数据库迁移完成后，可以继续执行：

1. ✅ **阶段2**: 开发后端API（读取配置、更新配置等）
2. ✅ **阶段3**: 开发前端界面（AI配置管理页面）
3. ✅ **阶段4**: 集成测试（验证AI功能使用新配置）

---

## 📝 回滚说明

如需回滚，执行以下SQL：

```sql
-- 警告：这将删除所有AI配置数据！
DROP TABLE IF EXISTS ai_config_history CASCADE;
DROP TABLE IF EXISTS ai_feature_configs CASCADE;
DROP TABLE IF EXISTS ai_available_models CASCADE;

-- 删除触发器函数
DROP FUNCTION IF EXISTS update_ai_config_timestamp();
DROP FUNCTION IF EXISTS log_ai_config_change();
```

---

**创建时间**: 2025-09-27
**版本**: v1.0
**分支**: feature/ai-config-management