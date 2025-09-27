-- 更新AI功能的使用位置说明
-- 执行日期: 2025-09-27
-- 说明: 为每个AI功能添加在项目中的实际使用位置说明

-- 项目相关功能
UPDATE ai_feature_configs SET description = '将项目描述拆解成任务和子任务结构
📍 使用位置: /projects页面的"AI拆解"按钮'
WHERE feature_key = 'decompose_project';

UPDATE ai_feature_configs SET description = 'AI智能项目生成
📍 使用位置: /ai页面的对话式项目创建'
WHERE feature_key = 'generate_project';

UPDATE ai_feature_configs SET description = '从Markdown创建项目结构
📍 使用位置: /projects页面的"从Markdown导入"功能'
WHERE feature_key = 'create_from_markdown';

-- 任务相关功能
UPDATE ai_feature_configs SET description = '基于项目上下文推荐任务
📍 使用位置: /kanban页面的"智能推荐任务"'
WHERE feature_key = 'task_recommendation';

UPDATE ai_feature_configs SET description = '通过自然语言创建任务
📍 使用位置: /kanban页面的快速输入框'
WHERE feature_key = 'natural_language';

-- 分析相关功能
UPDATE ai_feature_configs SET description = '项目进度全面分析
📍 使用位置: /projects/[id]页面的"AI分析"按钮'
WHERE feature_key = 'progress_analysis';

UPDATE ai_feature_configs SET description = '新版进度分析引擎
📍 使用位置: /reports页面的进度报告生成'
WHERE feature_key = 'progress_analysis_v2';

UPDATE ai_feature_configs SET description = '快速项目分析
📍 使用位置: /projects页面的快捷分析按钮'
WHERE feature_key = 'quick_analysis';

UPDATE ai_feature_configs SET description = '项目风险识别和告警
📍 使用位置: /projects/[id]页面的"风险预警"标签'
WHERE feature_key = 'risk_alert';

-- 报告相关功能
UPDATE ai_feature_configs SET description = '自动生成项目周报
📍 使用位置: /reports页面的"生成周报"按钮'
WHERE feature_key = 'weekly_report';

UPDATE ai_feature_configs SET description = '智能报告生成器
📍 使用位置: /reports页面的"AI报告"功能'
WHERE feature_key = 'report_generation';

UPDATE ai_feature_configs SET description = '月度报告自动生成
📍 使用位置: /reports页面的"月报"功能'
WHERE feature_key = 'monthly_report';

-- 对话和问答功能
UPDATE ai_feature_configs SET description = 'AI问答助手引擎
📍 使用位置: /ai-qa页面的智能问答系统'
WHERE feature_key = 'ai_assistant';

UPDATE ai_feature_configs SET description = 'AI对话引擎核心
📍 使用位置: /ai页面的对话界面'
WHERE feature_key = 'dialogue';

UPDATE ai_feature_configs SET description = '项目知识自动同步
📍 使用位置: /notebooks页面的"同步到AI"功能'
WHERE feature_key = 'knowledge_sync';

-- 文本处理功能
UPDATE ai_feature_configs SET description = '文本智能润色和优化
📍 使用位置: /notebooks/[id]编辑器的"润色"按钮'
WHERE feature_key = 'polish_text';

UPDATE ai_feature_configs SET description = '智能标题生成
📍 使用位置: /projects、/tasks创建表单的"生成标题"'
WHERE feature_key = 'generate_title';

UPDATE ai_feature_configs SET description = 'AI生成Markdown文档
📍 使用位置: /notebooks页面的"AI生成文档"'
WHERE feature_key = 'generate_markdown';

-- 模板功能
UPDATE ai_feature_configs SET description = 'AI项目模板智能推荐
📍 使用位置: /templates页面的"智能推荐"'
WHERE feature_key = 'templates';

-- 验证更新结果
SELECT
  feature_key,
  feature_name,
  description,
  category
FROM ai_feature_configs
ORDER BY category, feature_key;