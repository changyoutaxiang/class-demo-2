-- 创建记事本模板表
CREATE TABLE IF NOT EXISTS notebook_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    type VARCHAR(30) CHECK (type IN (
        'meeting',           -- 会议纪要
        'technical_spec',    -- 技术方案
        'problem_solving',   -- 问题解决
        'decision_record',   -- 决策记录
        'project_overview',  -- 项目概览
        'risk_log',         -- 风险日志
        'lesson_learned',    -- 经验教训
        'progress_report'    -- 进度报告
    )),
    content TEXT NOT NULL,
    variables JSONB,         -- 模板变量定义
    is_system BOOLEAN DEFAULT FALSE,  -- 系统预设模板
    usage_count INTEGER DEFAULT 0,     -- 使用次数统计
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 为notebooks表添加模板相关字段
ALTER TABLE notebooks
ADD COLUMN IF NOT EXISTS is_template BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS template_id UUID REFERENCES notebook_templates(id);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_notebook_templates_type ON notebook_templates(type);
CREATE INDEX IF NOT EXISTS idx_notebook_templates_is_system ON notebook_templates(is_system);
CREATE INDEX IF NOT EXISTS idx_notebooks_template_id ON notebooks(template_id);

-- 插入系统预设模板
INSERT INTO notebook_templates (name, description, type, content, is_system, variables) VALUES
(
    '会议纪要模板',
    '用于记录会议的标准模板，包含会议信息、议程、决议等',
    'meeting',
    '# 会议纪要

## 会议信息
- **会议主题**: {{meetingTitle}}
- **会议时间**: {{meetingDate}}
- **会议地点**: {{meetingLocation}}
- **主持人**: {{host}}
- **记录人**: {{recorder}}
- **参会人员**: {{attendees}}

## 会议议程
1. {{agenda1}}
2. {{agenda2}}
3. {{agenda3}}

## 会议内容

### 议题一：{{topic1}}
**讨论内容**：


**决议**：


### 议题二：{{topic2}}
**讨论内容**：


**决议**：


## 行动计划
| 任务 | 负责人 | 截止日期 | 备注 |
|------|--------|----------|------|
| | | | |
| | | | |

## 下次会议
- **时间**:
- **议题**:

---
*记录人签名：{{recorder}}*
*日期：{{date}}*',
    true,
    '{"meetingTitle": "会议主题", "meetingDate": "会议时间", "meetingLocation": "会议地点", "host": "主持人", "recorder": "记录人", "attendees": "参会人员", "agenda1": "议程1", "agenda2": "议程2", "agenda3": "议程3", "topic1": "议题1", "topic2": "议题2", "date": "记录日期"}'::jsonb
),
(
    '技术方案模板',
    '用于编写技术实现方案的标准模板',
    'technical_spec',
    '# 技术方案文档

## 1. 概述
### 1.1 背景
{{background}}

### 1.2 目标
{{objectives}}

### 1.3 范围
{{scope}}

## 2. 技术架构
### 2.1 系统架构图
```
[此处插入架构图]
```

### 2.2 技术栈
- **前端**: {{frontend}}
- **后端**: {{backend}}
- **数据库**: {{database}}
- **其他**: {{others}}

## 3. 详细设计
### 3.1 数据模型
```sql
-- 数据表设计
```

### 3.2 API设计
| 接口 | 方法 | 路径 | 描述 |
|------|------|------|------|
| | GET | /api/ | |
| | POST | /api/ | |

### 3.3 核心功能实现
```typescript
// 核心代码逻辑
```

## 4. 性能考虑
- **响应时间**:
- **并发处理**:
- **缓存策略**:

## 5. 安全考虑
- **认证授权**:
- **数据加密**:
- **输入验证**:

## 6. 测试计划
- [ ] 单元测试
- [ ] 集成测试
- [ ] 性能测试
- [ ] 安全测试

## 7. 部署方案
### 7.1 部署环境
- **开发环境**:
- **测试环境**:
- **生产环境**:

### 7.2 部署步骤
1.
2.
3.

## 8. 风险评估
| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| | | |

## 9. 时间计划
- **设计阶段**: {{designPhase}}
- **开发阶段**: {{devPhase}}
- **测试阶段**: {{testPhase}}
- **上线时间**: {{launchDate}}

---
*文档版本：v1.0*
*更新日期：{{updateDate}}*',
    true,
    '{"background": "项目背景", "objectives": "项目目标", "scope": "项目范围", "frontend": "前端技术", "backend": "后端技术", "database": "数据库", "others": "其他技术", "designPhase": "设计时间", "devPhase": "开发时间", "testPhase": "测试时间", "launchDate": "上线时间", "updateDate": "更新日期"}'::jsonb
),
(
    '问题解决记录',
    '用于记录问题分析和解决过程的模板',
    'problem_solving',
    '# 问题解决记录

## 问题描述
**问题标题**: {{problemTitle}}
**发现时间**: {{discoveryTime}}
**报告人**: {{reporter}}
**严重程度**: {{severity}}
**影响范围**: {{impact}}

### 问题现象
{{problemDescription}}

### 复现步骤
1. {{step1}}
2. {{step2}}
3. {{step3}}

## 问题分析
### 初步分析
{{initialAnalysis}}

### 根因分析
**直接原因**：
{{directCause}}

**根本原因**：
{{rootCause}}

## 解决方案
### 短期方案
{{shortTermSolution}}

### 长期方案
{{longTermSolution}}

## 实施步骤
1. [ ] {{action1}}
2. [ ] {{action2}}
3. [ ] {{action3}}

## 验证结果
- **测试方法**: {{testMethod}}
- **测试结果**: {{testResult}}
- **验证人**: {{validator}}
- **验证时间**: {{validationTime}}

## 预防措施
{{preventiveMeasures}}

## 经验总结
{{lessonsLearned}}

---
*记录人：{{recorder}}*
*解决时间：{{resolveTime}}*',
    true,
    '{"problemTitle": "问题标题", "discoveryTime": "发现时间", "reporter": "报告人", "severity": "严重程度", "impact": "影响范围", "problemDescription": "问题描述", "step1": "步骤1", "step2": "步骤2", "step3": "步骤3", "initialAnalysis": "初步分析", "directCause": "直接原因", "rootCause": "根本原因", "shortTermSolution": "短期方案", "longTermSolution": "长期方案", "action1": "行动1", "action2": "行动2", "action3": "行动3", "testMethod": "测试方法", "testResult": "测试结果", "validator": "验证人", "validationTime": "验证时间", "preventiveMeasures": "预防措施", "lessonsLearned": "经验教训", "recorder": "记录人", "resolveTime": "解决时间"}'::jsonb
),
(
    '决策记录模板',
    '用于记录重要决策的模板',
    'decision_record',
    '# 决策记录

## 决策信息
- **决策编号**: {{decisionId}}
- **决策标题**: {{decisionTitle}}
- **决策日期**: {{decisionDate}}
- **决策者**: {{decisionMaker}}
- **参与者**: {{participants}}
- **状态**: {{status}}

## 背景与问题
### 背景描述
{{background}}

### 需要解决的问题
{{problem}}

## 方案评估
### 方案一：{{option1Title}}
**描述**：{{option1Desc}}

**优点**：
- {{option1Pro1}}
- {{option1Pro2}}

**缺点**：
- {{option1Con1}}
- {{option1Con2}}

**成本评估**：{{option1Cost}}

### 方案二：{{option2Title}}
**描述**：{{option2Desc}}

**优点**：
- {{option2Pro1}}
- {{option2Pro2}}

**缺点**：
- {{option2Con1}}
- {{option2Con2}}

**成本评估**：{{option2Cost}}

## 决策结果
### 选定方案
{{selectedOption}}

### 决策理由
{{decisionReason}}

### 风险与缓解
| 风险 | 可能性 | 影响 | 缓解措施 |
|------|--------|------|----------|
| {{risk1}} | {{risk1Prob}} | {{risk1Impact}} | {{risk1Mitigation}} |
| {{risk2}} | {{risk2Prob}} | {{risk2Impact}} | {{risk2Mitigation}} |

## 执行计划
### 实施步骤
1. {{step1}}
2. {{step2}}
3. {{step3}}

### 成功标准
- {{criteria1}}
- {{criteria2}}
- {{criteria3}}

### 回顾计划
- **首次回顾**: {{firstReview}}
- **定期回顾**: {{regularReview}}

## 相关文档
- {{relatedDoc1}}
- {{relatedDoc2}}

---
*记录人：{{recorder}}*
*批准人：{{approver}}*
*日期：{{date}}*',
    true,
    '{"decisionId": "决策编号", "decisionTitle": "决策标题", "decisionDate": "决策日期", "decisionMaker": "决策者", "participants": "参与者", "status": "状态", "background": "背景", "problem": "问题", "option1Title": "方案1标题", "option1Desc": "方案1描述", "option1Pro1": "优点1", "option1Pro2": "优点2", "option1Con1": "缺点1", "option1Con2": "缺点2", "option1Cost": "成本", "option2Title": "方案2标题", "option2Desc": "方案2描述", "option2Pro1": "优点1", "option2Pro2": "优点2", "option2Con1": "缺点1", "option2Con2": "缺点2", "option2Cost": "成本", "selectedOption": "选定方案", "decisionReason": "决策理由", "risk1": "风险1", "risk1Prob": "可能性", "risk1Impact": "影响", "risk1Mitigation": "缓解措施", "risk2": "风险2", "risk2Prob": "可能性", "risk2Impact": "影响", "risk2Mitigation": "缓解措施", "step1": "步骤1", "step2": "步骤2", "step3": "步骤3", "criteria1": "标准1", "criteria2": "标准2", "criteria3": "标准3", "firstReview": "首次回顾", "regularReview": "定期回顾", "relatedDoc1": "相关文档1", "relatedDoc2": "相关文档2", "recorder": "记录人", "approver": "批准人", "date": "日期"}'::jsonb
);

-- 添加更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_notebook_templates_updated_at ON notebook_templates;
CREATE TRIGGER update_notebook_templates_updated_at
BEFORE UPDATE ON notebook_templates
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();