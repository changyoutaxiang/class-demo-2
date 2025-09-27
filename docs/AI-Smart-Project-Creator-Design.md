# AI智能项目创建系统 - 完整技术设计文档

> **版本**: v1.3
> **创建日期**: 2025-01-26
> **最后更新**: 2025-09-26
> **设计理念**: "从想法到项目，只需对话" - AI作为导师引导用户思考，而非填表工具

## ⚡ 重要更新

**v1.3 变更 (2025-09-26):**
- ✅ **开发进度重大突破**: 阶段1-4已完成（约95%进度）
- ✅ **项目生成引擎完成**: 全部4个核心模块实现(~1000行)
- ✅ **代码质量提升**: 从7.5/10提升至8.5/10
- ✅ **安全增强**: 15+项验证规则,XSS防护,双层回滚机制

**v1.2 变更 (2025-09-26):**
- ✅ **开发进度更新**: 阶段1-3已完成（约70%进度）
- ✅ **代码审查**: 2轮Code Review，修复所有P0问题
- ✅ **实际实现**: 核心对话引擎和UI组件已完成开发

**v1.1 变更 (2025-01-26):**
- ✅ **统一AI模型**: 全面采用 `openai/gpt-5-chat` (或 `openai/gpt-5`)
- ✅ **简化架构**: 移除多模型切换逻辑，降低系统复杂度
- ✅ **优化成本**: 通过温度参数调整适配不同场景

---

## 📊 开发进度 (当前: 95% 完成)

### ✅ 已完成阶段

#### **阶段1: 清理与整合** (2-3天) - 100% ✅
- ✅ 删除6个冗余AI组件 (progress-analyzer, natural-language-interface, smart-report-generator, ai-chat-assistant, progress-analysis, smart-report)
- ✅ 删除`/ai-qa`页面
- ✅ 重构`/ai`页面为统一AI中心
- ✅ 更新Sidebar导航："AI问答" → "AI中心"
- ✅ 删除Header和Layout中的冗余AI按钮
- ✅ **成果**: 减少1281行冗余代码
- 📝 **提交**: commit `feat(ai): 阶段1 - 清理与整合AI入口`

#### **阶段2: 数据准备** (2天) - 100% ✅
- ✅ 创建`ai_conversations`表 - 存储对话记录和质量评分
- ✅ 创建`ai_generation_logs`表 - 记录项目生成日志和Token使用
- ✅ 创建`project_milestones`表 - 项目里程碑追踪
- ✅ 添加完整RLS策略保护用户数据
- ✅ 创建性能优化索引
- ✅ 添加`updated_at`自动更新触发器
- 📝 **提交**: commit `feat(ai): 阶段2 - 数据库表设计`
- 📄 **迁移脚本**: `supabase/migrations/20250926_ai_smart_project_creator.sql`

#### **阶段3: 对话引擎核心逻辑** (5-7天) - 100% ✅

**3.1 类型系统和基础设施**
- ✅ TypeScript类型定义 (`types/ai-dialogue.ts`) - 11个核心接口
- ✅ OpenRouter客户端封装 (`lib/ai/openrouter-client.ts`)
  - GPT-5 API集成
  - 自动重试机制（最多3次）
  - Token使用和成本计算
  - Temperature自动映射（0.3-0.7）
- ✅ AI配置集中管理 (`lib/ai/config.ts`)

**3.2 五大分析器**
- ✅ 意图分析器 (`lib/ai/dialogue/intent-analyzer.ts`)
  - 理解项目类型、目标、关键方面
  - 识别不确定性
  - 置信度评分（0-100）

- ✅ 质量分析器 (`lib/ai/dialogue/quality-analyzer.ts`)
  - 4维度评分：clarity(清晰度)/depth(深度)/readiness(准备度)/health(健康度)
  - 加权置信度计算
  - 详细改进建议
  - 生成阈值判断：clarity≥75, depth≥70, readiness≥75

- ✅ 问题生成器 (`lib/ai/dialogue/question-generator.ts`)
  - 4种问题类型：clarification/exploration/challenge/synthesis
  - 苏格拉底式引导策略
  - 优先针对最低评分维度
  - 每轮1-2个高质量问题

- ✅ 终止判断器 (`lib/ai/dialogue/termination-analyzer.ts`)
  - 3种决策：ready(准备好)/pause(建议暂停)/continue(继续完善)
  - 质量差距识别
  - 进度百分比计算
  - 灵活终止逻辑（基于思考清晰度，非轮数）

- ✅ 对话编排器 (`lib/ai/dialogue/dialogue-orchestrator.ts`)
  - 整合所有分析器
  - 并行分析意图和质量
  - 动态生成回复
  - 状态驱动对话流程

**3.3 API路由**
- ✅ `POST /api/ai/dialogue` - 处理对话消息
- ✅ `GET /api/ai/dialogue` - 获取对话历史
- ✅ 自动保存到`ai_conversations`表
- ✅ 完整错误处理和权限验证

**3.4 Code Review**
- ✅ 第1轮审查：ChatMessage + QualityIndicators (评分: 4.5/5)
  - 修复时间戳处理
  - 提取配置常量
  - 添加React.memo优化
- ✅ 第2轮审查：DialogueContainer (评分: 7.3/10)
  - 修复P0-1: 日期序列化问题
  - 修复P0-2: 30秒超时处理
  - 修复P0-3: 错误重试机制

📝 **提交**: commit `feat(ai): 阶段3 - 实现对话引擎核心逻辑`

#### **阶段3-UI: 对话界面组件** (3-4天) - 100% ✅

**UI组件**
- ✅ ChatMessage (`components/ai/dialogue/ChatMessage.tsx`)
  - 用户/AI消息气泡
  - 时间戳格式化（date-fns + 中文本地化）
  - 动画效果（fade-in + slide-in）
  - React.memo性能优化
  - 健壮的日期处理（支持Date|string）

- ✅ QualityIndicators (`components/ai/dialogue/QualityIndicators.tsx`)
  - 4维度进度条可视化
  - Tooltip显示详细reasoning和improvements
  - 整体置信度和进度百分比
  - 配置化目标值（QUALITY_TARGETS）
  - 颜色编码状态（绿/黄/红）

- ✅ DialogueContainer (`components/ai/dialogue/DialogueContainer.tsx`)
  - 完整消息流管理
  - 智能输入框（Enter发送，Shift+Enter换行）
  - 建议问题快速选择
  - 状态Badge（ready/pause/continue）
  - 30秒请求超时（AbortController）
  - 错误重试机制
  - 失败消息自动回滚
  - 分类错误提示（超时/网络/服务器）

**组件重构**
- ✅ SmartProjectCreator重构
  - 从600+行精简到96行（减少84%）
  - 完全使用新的DialogueContainer
  - 关注点分离，职责清晰

📝 **提交**:
- commit `feat(ai): 阶段3-UI - 对话界面组件`
- commit `refactor(ai): 重构SmartProjectCreator组件`

**统计数据**
- ✅ 新增文件：18个
- ✅ 新增代码：~2600行
- ✅ 删除冗余代码：1835行（1281 + 554）
- ✅ Git提交：5个commits
- ✅ 分支：`feature/ai-smart-project-creator`

---

### ✅ 已完成阶段(续)

#### **阶段4: 项目生成引擎** (3-4天) - 100% ✅

**已完成功能**
- ✅ AI项目结构生成逻辑 (`lib/ai/generation/structure-generator.ts` - 306行)
  - ✅ 基于对话历史生成完整项目结构
  - ✅ 项目组智能匹配（5个固定项目组）
  - ✅ 任务和子任务层级生成（3-10任务,每任务3-5子任务）
  - ✅ 智能时间估算和优先级分配
  - ✅ 15+项安全验证规则
  - ✅ XSS防护（HTML标签移除）
  - ✅ 延迟初始化解决打包问题

- ✅ 数据库事务创建 (`lib/ai/generation/project-creator.ts` - 235行)
  - ✅ `createProjectFromAI()` 函数完整实现
  - ✅ 双层try-catch回滚机制
  - ✅ 批量创建：项目→任务→子任务
  - ✅ 级联删除（子任务→任务→项目）
  - ✅ 生成日志保存到`ai_generation_logs`
  - ✅ 详细错误消息（区分回滚成功/失败）

- ✅ API路由实现 (`app/api/ai/generate-project/route.ts` - 190行)
  - ✅ `POST /api/ai/generate-project`
  - ✅ 输入：conversationId + projectGroupId（可选）
  - ✅ 输出：projectId + 创建统计
  - ✅ 乐观锁防重复提交
  - ✅ 失败时状态回滚（generating→active）
  - ✅ 完整日志和性能统计

- ✅ 项目组匹配算法 (`lib/ai/generation/project-group-matcher.ts` - 175行)
  - ✅ GPT-5语义理解匹配
  - ✅ 关键词权重回退策略
  - ✅ 5个项目组完整配置
  - ✅ 置信度分层评分（80-100/60-79/40-59/<40）
  - ✅ 详细reasoning说明

- ✅ 数据库支持 (`supabase/migrations/20250926_add_generating_status.sql`)
  - ✅ 添加'generating'状态
  - ✅ 部分索引优化查询
  - ✅ 幂等性迁移设计

**技术细节**
```typescript
// 核心接口
interface AIGeneratedStructure {
  project: {
    name: string;
    description: string;
    projectGroupId: string;
    projectGroupName: string;
    matchReasoning: string;
    startDate: string;
    endDate: string;
    priority: 'low' | 'medium' | 'high';
  };
  tasks: Array<{
    name: string;
    description: string;
    priority: 'low' | 'medium' | 'high';
    estimatedHours: number;
    subtasks: Array<{
      title: string;
      description: string;
      estimatedHours: number;
    }>;
  }>;
}
```

**Code Review成果**
- ✅ 2轮完整Code Review
- ✅ 7个P0/严重问题全部修复
  1. ✅ 防重复提交保护：乐观锁 + lockResult验证
  2. ✅ 数据库回滚机制：双层try-catch + 完整清理
  3. ✅ 类型定义完善：ConversationData接口 + 类型守卫
  4. ✅ AI内容验证：XSS防护 + 15+项规则
  5. ✅ 乐观锁未检查result count
  6. ✅ 回滚逻辑缺少错误处理
  7. ✅ conversation状态未回滚导致无法重试
- ✅ 代码质量从7.5/10提升至8.5/10
- ✅ 1个类型错误修复（client打包问题）

**实际工作量**: 4天

📝 **提交**: commit `feat(ai): 阶段4 - 项目生成引擎完整实现`

---

### 🔄 进行中阶段

#### **阶段5: 集成测试与优化** (1-2天) - 0% ⏳

**测试计划**
- [ ] 端到端测试
  - [ ] 简单项目创建流程（4-6轮对话）
  - [ ] 复杂项目创建流程（10-15轮对话）
  - [ ] 边界情况测试（超时、网络失败、无效输入）

- [ ] 性能优化
  - [ ] API响应时间优化（目标<8秒）
  - [ ] 数据库查询优化
  - [ ] 前端渲染性能

- [ ] 用户体验优化
  - [ ] 加载状态优化
  - [ ] 错误提示优化
  - [ ] 对话历史持久化

- [ ] 边界情况处理
  - [ ] 超长对话（>20轮）
  - [ ] 模糊需求
  - [ ] 用户中途退出

**预计工作量**: 1-2天

---

### 📈 总体进度

```
阶段1: 清理与整合      ████████████████████ 100%
阶段2: 数据准备        ████████████████████ 100%
阶段3: 对话引擎        ████████████████████ 100%
阶段3-UI: 界面组件     ████████████████████ 100%
阶段4: 项目生成引擎    ████████████████████ 100%
阶段5: 集成测试        ░░░░░░░░░░░░░░░░░░░░   0%

总体进度: ███████████████████░ 95%
```

**预计剩余时间**: 1-2天
**预计完成日期**: 2025-09-28

---

### 🎯 下一步行动

**立即开始阶段5**：
1. ✅ 阶段4已完成，所有核心功能实现
2. 🔜 通过curl直接测试API端点
3. 🔜 端到端功能测试
4. 🔜 修复Next.js 15 params问题（前端渲染）
5. 🔜 性能测试和优化

**已知问题**：
- ⚠️ Next.js 15 params异步化导致前端渲染错误
  - **影响范围**：无法通过UI完整测试流程
  - **解决方案**：API端点功能完整，可直接调用测试
  - **后续**：需修复所有使用params的动态路由
- ✅ GPT-5 API已验证可用
- ✅ 数据库事务性能良好（手动事务可靠）
- ✅ 项目组匹配准确性有保障（双策略）

**建议**：
- 先通过API测试验证功能完整性
- 在新会话中修复Next.js 15 params问题
- 完成测试后准备上线

---

## 📑 目录

- [1. 系统概述](#1-系统概述)
- [2. 核心架构](#2-核心架构)
- [3. 多轮对话引擎](#3-多轮对话引擎)
- [4. 项目生成引擎](#4-项目生成引擎)
- [5. 数据库设计](#5-数据库设计)
- [6. API接口设计](#6-api接口设计)
- [7. 前端组件架构](#7-前端组件架构)
- [8. 实施路线图](#8-实施路线图)
- [9. 测试策略](#9-测试策略)
- [10. 示例对话流程](#10-示例对话流程)

---

## 1. 系统概述

### 1.1 问题陈述

当前系统存在的问题：
- **AI功能分散**: 3个不同的AI入口（浮动按钮、/ai页面、/ai-qa页面），用户困惑
- **功能冗余**: 多个自然语言处理接口，功能重叠
- **占位符陷阱**: `/ai`页面有4个Tab，但3个只是"开发中"占位符
- **价值未落地**: 项目分解功能无法真正创建项目到数据库

### 1.2 解决方案

**统一AI中心 + 智能项目创建**

```
AI中心 (/ai)
├── Tab 1: AI知识问答 (已有功能,保留优化)
├── Tab 2: 智能项目创建 (核心新功能)
└── Tab 3: 快捷AI助手 (重构现有功能)
```

**核心创新: 智能项目创建系统**
- 用户用自然语言描述项目想法
- AI通过多轮苏格拉底式对话引导思考
- 智能匹配项目组、生成完整结构
- 一键创建到数据库，包含项目→任务→子任务

### 1.3 技术栈

- **AI模型**: OpenAI GPT-5 (统一使用) via OpenRouter
- **前端**: Next.js 14 + TypeScript + Tailwind CSS
- **UI组件**: shadcn/ui
- **数据库**: Supabase (PostgreSQL)
- **状态管理**: React Hooks + Context

### 1.4 成功指标

- **用户体验**: 从想法到项目创建 < 10分钟
- **对话质量**: 用户满意度 > 85%
- **生成准确性**: AI生成的项目结构可直接使用率 > 80%
- **系统性能**: AI响应时间 < 8秒/轮

---

## 2. 核心架构

### 2.1 系统架构图

```
┌─────────────────────────────────────────────────────────┐
│                    用户界面层                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ 对话界面     │  │ 预览编辑器   │  │ 质量仪表盘   │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
                          │
┌─────────────────────────────────────────────────────────┐
│                   业务逻辑层                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ 对话管理器   │  │ 质量分析器   │  │ 提问生成器   │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ 意图理解     │  │ 项目组匹配   │  │ 结构生成器   │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
                          │
┌─────────────────────────────────────────────────────────┐
│                   AI服务层                               │
│  ┌─────────────────────────────────────────────────┐   │
│  │         OpenAI GPT-5 (统一模型)                 │   │
│  │  • 意图理解  • 质量分析  • 结构生成  • 交互调整 │   │
│  └─────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
                          │
┌─────────────────────────────────────────────────────────┐
│                   数据持久层                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ 对话历史     │  │ 项目数据     │  │ AI日志       │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
```

### 2.2 数据流

```
1. 用户输入
   ↓
2. 意图理解 (GPT-5)
   ↓
3. 对话质量分析 (GPT-5)
   ↓
4. 决策: 继续对话 or 生成结构？
   ├─→ 继续: 智能提问生成 (GPT-5) → 返回用户
   └─→ 生成:
       ├─→ 项目组匹配 (GPT-5)
       ├─→ 结构生成 (GPT-5)
       └─→ 用户预览编辑
           └─→ 一键创建到数据库
```

### 2.3 模型选择策略

**统一使用 GPT-5 的优势:**

1. **简化架构**: 无需管理多个模型切换逻辑
2. **一致性**: 统一的推理风格和输出格式
3. **维护性**: 减少模型兼容性问题
4. **性能稳定**: GPT-5在各方面表现均衡

**模型配置:**

```typescript
const AI_MODEL = {
  primary: "openai/gpt-5-chat",     // 主模型 (或 openai/gpt-5)
  temperature: 0.7,                  // 默认温度
  max_tokens: 4000,                  // 默认最大token
};

// 不同场景的温度调整
const TEMPERATURE_CONFIG = {
  understanding: 0.3,      // 意图理解 - 需要准确性
  quality_analysis: 0.3,   // 质量分析 - 需要准确性
  question_generation: 0.7, // 提问生成 - 需要创造性
  structure_generation: 0.5, // 结构生成 - 平衡准确性和创造性
  quick_adjustment: 0.5,    // 快速调整 - 平衡性能
};
```

**成本估算** (基于GPT-5定价):

| 阶段 | Token消耗 | 预估成本/次 |
|-----|----------|------------|
| 意图理解 | 2000-3000 | $0.06-0.09 |
| 质量分析 | 3000-4000 | $0.09-0.12 |
| 提问生成 | 1500-2500 | $0.04-0.07 |
| 项目组匹配 | 1000-1500 | $0.03-0.04 |
| 结构生成 | 4000-6000 | $0.12-0.18 |
| 交互调整 | 500-1000 | $0.01-0.03 |

**总成本估算**:
- 简单项目 (3-5轮对话): $0.35-0.60
- 中等项目 (6-10轮对话): $0.70-1.20
- 复杂项目 (11-15轮对话): $1.40-2.00

*注: 以上成本基于GPT-5预估定价，实际以OpenRouter价格为准*

---

## 3. 多轮对话引擎

### 3.1 对话质量评估模型

#### 3.1.1 数据结构

```typescript
interface ConversationQuality {
  clarity: {
    score: number;  // 0-100
    indicators: {
      goal_clarity: number;
      scope_definition: number;
      success_criteria: number;
      constraints_identified: number;
    };
    fuzzy_areas: string[];
  };

  depth: {
    score: number;
    indicators: {
      why_explored: boolean;
      alternatives_considered: boolean;
      risks_anticipated: boolean;
      stakeholders_identified: boolean;
    };
    unexplored_dimensions: string[];
  };

  readiness: {
    score: number;
    indicators: {
      user_confidence: number;
      questions_asked: number;
      self_corrections: number;
      detail_level: 'high' | 'medium' | 'low';
    };
    concerns: string[];
  };

  conversation_health: {
    rounds: number;
    engagement_level: 'high' | 'medium' | 'low';
    response_quality: number;
    signs_of_fatigue: boolean;
    signs_of_confusion: boolean;
  };

  overall_assessment: {
    ready_to_proceed: boolean;
    confidence_level: number;
    recommendation: 'continue' | 'ready' | 'suggest_pause';
    reasoning: string;
  };
}
```

#### 3.1.2 评分算法

```typescript
function calculateQualityScore(conversation: Message[]): ConversationQuality {
  const clarity = analyzeClarity(conversation);
  const depth = analyzeDepth(conversation);
  const readiness = analyzeReadiness(conversation);
  const health = analyzeHealth(conversation);

  const readyToProceed = (
    clarity.score >= 70 &&
    depth.score >= 60 &&
    readiness.score >= 70 &&
    !health.signs_of_fatigue &&
    !health.signs_of_confusion
  );

  const confidenceLevel = (
    clarity.score * 0.4 +
    depth.score * 0.3 +
    readiness.score * 0.3
  );

  let recommendation: 'continue' | 'ready' | 'suggest_pause';
  if (readyToProceed && confidenceLevel >= 75) {
    recommendation = 'ready';
  } else if (health.signs_of_fatigue || health.rounds > 20) {
    recommendation = 'suggest_pause';
  } else {
    recommendation = 'continue';
  }

  return {
    clarity,
    depth,
    readiness,
    conversation_health: health,
    overall_assessment: {
      ready_to_proceed: readyToProceed,
      confidence_level: confidenceLevel,
      recommendation,
      reasoning: generateReasoning(clarity, depth, readiness, health)
    }
  };
}
```

#### 3.1.3 关键判断逻辑

**何时建议结束对话:**
```typescript
const shouldSuggestEnding = (
  quality.clarity.score >= 75 &&
  quality.depth.score >= 70 &&
  quality.readiness.score >= 75 &&
  quality.overall_assessment.confidence_level >= 75 &&
  quality.clarity.fuzzy_areas.length <= 1 &&
  !quality.conversation_health.signs_of_confusion
);
```

**何时建议暂停:**
```typescript
const shouldSuggestPause = (
  quality.conversation_health.signs_of_fatigue ||
  quality.conversation_health.rounds > 20 ||
  quality.conversation_health.response_quality < 30 ||
  quality.readiness.concerns.length > 3
);
```

### 3.2 智能提问策略

#### 3.2.1 提问类型分层

```typescript
enum QuestionType {
  CLARIFICATION = 'clarification',    // 澄清型: 获取基本事实
  EXPLORATION = 'exploration',        // 探索型: 拓展思考边界
  CHALLENGE = 'challenge',            // 挑战型: 指出矛盾或遗漏
  SYNTHESIS = 'synthesis',            // 综合型: 帮助整合和决策
}

interface GeneratedQuestion {
  type: QuestionType;
  content: string;
  purpose: string;
  priority: 'critical' | 'important' | 'nice_to_have';
  context: string;
}
```

#### 3.2.2 提问生成策略

```typescript
function selectQuestionType(
  quality: ConversationQuality,
  rounds: number
): QuestionType {
  if (rounds <= 5) {
    return quality.clarity.score < 60
      ? QuestionType.CLARIFICATION
      : QuestionType.EXPLORATION;
  }

  if (rounds <= 12) {
    if (quality.clarity.score < 70) {
      return QuestionType.CLARIFICATION;
    } else if (quality.depth.score < 60) {
      return QuestionType.EXPLORATION;
    } else {
      return QuestionType.CHALLENGE;
    }
  }

  return QuestionType.SYNTHESIS;
}
```

#### 3.2.3 提问数量控制

```typescript
function determineQuestionCount(
  quality: ConversationQuality,
  lastResponseLength: number
): number {
  if (quality.conversation_health.signs_of_fatigue) {
    return 1;  // 疲劳时只问一个问题
  }

  if (lastResponseLength > 200) {
    return 1;  // 用户回答详细，专注单个问题
  }

  if (quality.clarity.score < 50) {
    return 1;  // 仍然混乱时，一次一个问题
  }

  return Math.min(2, quality.clarity.fuzzy_areas.length);
}
```

### 3.3 对话终止判断

#### 3.3.1 终止条件矩阵

| 清晰度 | 深度 | 准备度 | 对话健康度 | 建议 |
|--------|------|--------|-----------|------|
| ≥75 | ≥70 | ≥75 | 良好 | ✅ 可以结束 |
| ≥70 | ≥60 | ≥70 | 良好 | ⚠️ 建议结束，允许继续 |
| <70 | - | - | 良好 | 🔄 继续对话 |
| - | - | - | 疲劳 | ⏸️ 建议暂停 |

#### 3.3.2 用户体验设计

**场景1: 达到结束标准**
```
┌─────────────────────────────────────────┐
│ ✨ 我感觉我们把项目想得很清楚了        │
│                                         │
│ 📊 对话质量分析:                        │
│    需求清晰度: 85/100                   │
│    思考深度:   78/100                   │
│    决策准备度: 82/100                   │
│                                         │
│ 通过这段对话，我们明确了:                │
│ • 项目目标: [具体总结]                  │
│ • 技术路线: [具体总结]                  │
│ • 时间规划: [具体总结]                  │
│                                         │
│ [开始生成项目结构] [我还想再想想]       │
│                                         │
│ 💡 我们还可以探讨: (可选)               │
│    - 团队协作方式                       │
│    - 风险应对策略                       │
└─────────────────────────────────────────┘
```

**场景2: 建议暂停**
```
┌─────────────────────────────────────────┐
│ ☕ 要不先休息一下？                     │
│                                         │
│ 我注意到对话进行了比较久了，或者有些    │
│ 问题可能需要你收集更多信息。            │
│                                         │
│ 我们可以:                               │
│ [保存当前对话，稍后继续]                │
│ [基于现有信息先生成，后续再调整]        │
│                                         │
│ 💭 还需要明确的几点:                    │
│    • [具体关注点1]                      │
│    • [具体关注点2]                      │
└─────────────────────────────────────────┘
```

---

## 4. 项目生成引擎

### 4.1 项目组智能匹配

#### 4.1.1 项目组定义

```typescript
const PROJECT_GROUPS = [
  {
    id: 'uuid-1',
    name: 'AI训战营',
    description: 'AI相关的训练和战略项目',
    keywords: ['AI', '机器学习', 'LLM', '大模型', '智能', '算法'],
    typical_projects: ['AI功能开发', '模型训练', 'AI集成'],
    color: '#8B5CF6'
  },
  {
    id: 'uuid-2',
    name: '团队建设',
    description: '团队建设和人员发展项目',
    keywords: ['团队', '培训', '文化', '协作', '流程'],
    typical_projects: ['培训计划', '团队活动', '流程优化'],
    color: '#10B981'
  },
  {
    id: 'uuid-3',
    name: 'FSD原子场景',
    description: 'FSD原子场景相关项目',
    keywords: ['FSD', '场景', '功能', '特性', '用户故事'],
    typical_projects: ['功能开发', '场景实现', '用户体验'],
    color: '#F59E0B'
  },
  {
    id: 'uuid-4',
    name: 'FSD基建',
    description: 'FSD基础设施建设项目',
    keywords: ['基础设施', '架构', '平台', '工具', '框架', 'CI/CD'],
    typical_projects: ['平台搭建', '工具开发', '架构升级'],
    color: '#EF4444'
  },
  {
    id: 'uuid-5',
    name: '日常项目',
    description: '日常运营和维护项目',
    keywords: ['维护', '优化', '修复', 'bug', '日常'],
    typical_projects: ['日常维护', 'Bug修复', '性能优化'],
    color: '#6B7280'
  }
];
```

#### 4.1.2 匹配算法

```typescript
async function matchProjectGroup(
  projectDescription: string,
  userIntent: UserIntent
): Promise<{
  recommended_group: string;
  confidence: number;
  reasoning: string;
  alternatives: Array<{ group: string; score: number }>;
}> {
  const systemPrompt = `你是项目分类专家...`;

  const response = await callOpenRouter({
    model: 'openai/gpt-5-chat',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage }
    ],
    temperature: 0.2,
  });

  return parseAIResponse(response);
}
```

### 4.2 项目结构生成

#### 4.2.1 生成数据结构

```typescript
interface AIGeneratedStructure {
  project: {
    name: string;
    description: string;
    project_group_id: string;
    project_group_name: string;
    priority: 'urgent' | 'high' | 'medium' | 'low';
    status: 'planning' | 'in_progress';
    start_date: string;
    end_date: string;
    tags: string[];
    success_criteria: string[];
  };

  tasks: Array<{
    name: string;
    description: string;
    priority: 'urgent' | 'high' | 'medium' | 'low';
    status: 'todo' | 'planning';
    estimated_hours: number;
    owner?: string;
    dependencies: string[];
    acceptance_criteria: string[];
    subtasks: Array<{
      name: string;
      description: string;
      estimated_hours: number;
      checklist_items: string[];
    }>;
  }>;

  risks: Array<{
    description: string;
    severity: 'high' | 'medium' | 'low';
    mitigation: string;
  }>;

  milestones: Array<{
    name: string;
    date: string;
    deliverables: string[];
  }>;

  recommendations: Array<{
    type: 'architecture' | 'process' | 'resource' | 'timeline';
    content: string;
    priority: 'high' | 'medium' | 'low';
  }>;
}
```

#### 4.2.2 生成Prompt工程

```typescript
const STRUCTURE_GENERATION_PROMPT = `
你是一个资深项目经理和技术架构师，擅长将项目需求分解为可执行的任务结构。

**生成原则：**
1. 任务名称要动词开头，具体明确（如"实现用户登录API"而非"登录功能"）
2. 任务数量: 3-8个主任务
3. 子任务数量: 每个任务2-5个子任务
4. 工时估算要包含测试、代码审查、文档编写时间
5. 识别任务间的依赖关系
6. 为每个任务定义验收标准

**工时估算参考：**
- 简单CRUD接口: 2-4小时
- 复杂业务逻辑: 8-16小时
- 前端页面开发: 6-12小时
- 数据库设计: 4-8小时
- 测试编写: 实现时间的30-50%

**输出格式:** 严格的JSON结构

对话历史: [...]
提取的实体: [...]

请生成完整的项目结构。
`;
```

### 4.3 一键创建到数据库

#### 4.3.1 事务处理

```typescript
async function createProjectFromAI(
  structure: AIGeneratedStructure
): Promise<{
  projectId: string;
  taskIds: string[];
  subtaskIds: string[];
  summary: string;
}> {
  const supabase = await createClient();

  try {
    // 1. 创建项目
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .insert({
        project_group_id: structure.project.project_group_id,
        name: structure.project.name,
        description: structure.project.description,
        status: structure.project.status,
        priority: structure.project.priority,
        start_date: structure.project.start_date,
        end_date: structure.project.end_date,
        tags: structure.project.tags,
        created_by_ai: true,
        ai_generation_metadata: {
          model: 'openai/gpt-5-chat',
          generated_at: new Date().toISOString(),
          success_criteria: structure.project.success_criteria,
        }
      })
      .select()
      .single();

    if (projectError) throw projectError;

    // 2. 批量创建任务
    const tasksToCreate = structure.tasks.map(task => ({
      project_id: project.id,
      name: task.name,
      description: task.description,
      status: task.status,
      priority: task.priority,
      estimated_hours: task.estimated_hours,
      acceptance_criteria: task.acceptance_criteria,
      dependencies: task.dependencies,
      created_by_ai: true,
    }));

    const { data: tasks, error: tasksError } = await supabase
      .from('tasks')
      .insert(tasksToCreate)
      .select();

    if (tasksError) throw tasksError;

    // 3. 批量创建子任务
    const subtasksToCreate = tasks.flatMap((task, taskIndex) =>
      structure.tasks[taskIndex].subtasks.map(subtask => ({
        task_id: task.id,
        name: subtask.name,
        description: subtask.description,
        estimated_hours: subtask.estimated_hours,
        status: 'todo',
        checklist: subtask.checklist_items.map(item => ({
          text: item,
          completed: false
        })),
        created_by_ai: true,
      }))
    );

    const { data: subtasks, error: subtasksError } = await supabase
      .from('subtasks')
      .insert(subtasksToCreate)
      .select();

    if (subtasksError) throw subtasksError;

    // 4. 创建依赖关系
    const dependencies = [];
    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      const taskDeps = structure.tasks[i].dependencies;

      for (const depName of taskDeps) {
        const depTask = tasks.find(t => t.name === depName);
        if (depTask) {
          dependencies.push({
            dependent_id: task.id,
            dependency_id: depTask.id,
            dependency_type: 'finish_to_start',
          });
        }
      }
    }

    if (dependencies.length > 0) {
      await supabase
        .from('subtask_dependencies')
        .insert(dependencies);
    }

    // 5. 创建里程碑
    if (structure.milestones.length > 0) {
      await supabase
        .from('project_milestones')
        .insert(
          structure.milestones.map(m => ({
            project_id: project.id,
            name: m.name,
            target_date: m.date,
            deliverables: m.deliverables,
            status: 'pending',
          }))
        );
    }

    return {
      projectId: project.id,
      taskIds: tasks.map(t => t.id),
      subtaskIds: subtasks.map(s => s.id),
      summary: `成功创建项目: ${project.name}...`
    };

  } catch (error) {
    console.error('创建项目失败:', error);
    throw new Error('项目创建失败，请重试');
  }
}
```

---

## 5. 数据库设计

### 5.1 新增字段

#### 5.1.1 projects表

```sql
ALTER TABLE projects ADD COLUMN IF NOT EXISTS created_by_ai BOOLEAN DEFAULT false;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS ai_generation_metadata JSONB;
```

#### 5.1.2 tasks表

```sql
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS created_by_ai BOOLEAN DEFAULT false;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS acceptance_criteria TEXT[];
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS dependencies TEXT[];
```

#### 5.1.3 subtasks表

```sql
ALTER TABLE subtasks ADD COLUMN IF NOT EXISTS created_by_ai BOOLEAN DEFAULT false;
ALTER TABLE subtasks ADD COLUMN IF NOT EXISTS checklist JSONB;
```

### 5.2 新增表

#### 5.2.1 对话历史表

```sql
CREATE TABLE IF NOT EXISTS ai_conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id),
  session_id UUID NOT NULL,
  conversation_data JSONB NOT NULL,
  quality_analysis JSONB,
  final_structure JSONB,
  created_project_id UUID REFERENCES projects(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_ai_conversations_user_id ON ai_conversations(user_id);
CREATE INDEX idx_ai_conversations_session_id ON ai_conversations(session_id);
```

#### 5.2.2 AI生成日志表

```sql
CREATE TABLE IF NOT EXISTS ai_generation_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID REFERENCES projects(id),
  conversation_id UUID REFERENCES ai_conversations(id),
  generation_type TEXT NOT NULL,
  model_used TEXT NOT NULL,
  input_tokens INTEGER,
  output_tokens INTEGER,
  generation_time_ms INTEGER,
  cost_usd DECIMAL(10, 6),
  user_satisfaction INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_ai_generation_logs_project_id ON ai_generation_logs(project_id);
```

#### 5.2.3 项目里程碑表

```sql
CREATE TABLE IF NOT EXISTS project_milestones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_date DATE NOT NULL,
  deliverables TEXT[],
  status TEXT DEFAULT 'pending',
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_project_milestones_project_id ON project_milestones(project_id);
```

---

## 6. API接口设计

### 6.1 对话相关API

#### 6.1.1 POST /api/ai/conversation/analyze

分析用户输入并返回意图理解和质量评估

**Request:**
```typescript
{
  conversation: Message[];
  userInput: string;
}
```

**Response:**
```typescript
{
  intent: UserIntent;
  quality: ConversationQuality;
  nextQuestions: GeneratedQuestion[];
  shouldEnd: boolean;
}
```

#### 6.1.2 POST /api/ai/conversation/save

保存对话历史

**Request:**
```typescript
{
  sessionId: string;
  conversation: Message[];
  quality: ConversationQuality;
}
```

### 6.2 项目生成API

#### 6.2.1 POST /api/ai/project/match-group

匹配项目组

**Request:**
```typescript
{
  projectDescription: string;
  userIntent: UserIntent;
}
```

**Response:**
```typescript
{
  recommended_group: string;
  group_id: string;
  confidence: number;
  reasoning: string;
}
```

#### 6.2.2 POST /api/ai/project/generate-structure

生成项目结构

**Request:**
```typescript
{
  conversation: Message[];
  userIntent: UserIntent;
  projectGroup: { name: string; id: string };
}
```

**Response:**
```typescript
{
  structure: AIGeneratedStructure;
  generationTime: number;
  modelUsed: string;
}
```

#### 6.2.3 POST /api/ai/project/create

创建项目到数据库

**Request:**
```typescript
{
  structure: AIGeneratedStructure;
  conversationId: string;
}
```

**Response:**
```typescript
{
  projectId: string;
  taskIds: string[];
  subtaskIds: string[];
  summary: string;
}
```

---

## 7. 前端组件架构

### 7.1 组件树

```
SmartProjectCreator/
├── index.tsx (主容器)
├── ConversationStage/
│   ├── InitialInput.tsx
│   ├── ConversationLoop.tsx
│   ├── ConversationMessage.tsx
│   ├── EndingPrompt.tsx
│   └── QualityDashboard.tsx
├── GenerationStage/
│   ├── ProjectGroupMatcher.tsx
│   └── StructureGenerator.tsx
├── PreviewStage/
│   ├── InteractiveEditor.tsx
│   ├── ProjectOverview.tsx
│   ├── TaskList.tsx
│   ├── RiskAlerts.tsx
│   └── MilestoneTimeline.tsx
└── SuccessStage/
    └── CreationSuccess.tsx
```

### 7.2 核心组件设计

#### 7.2.1 SmartProjectCreator (主容器)

```typescript
export function SmartProjectCreator() {
  const [stage, setStage] = useState<Stage>('input');
  const [conversation, setConversation] = useState<Message[]>([]);
  const [generatedStructure, setGeneratedStructure] = useState<AIGeneratedStructure | null>(null);

  return (
    <div className="container max-w-6xl mx-auto py-8">
      <StageIndicator current={stage} />

      {stage === 'input' && <InitialInputStage onSubmit={handleInitialInput} />}
      {stage === 'clarify' && <ConversationStage ... />}
      {stage === 'preview' && <PreviewStage ... />}
      {stage === 'creating' && <CreatingAnimation />}
      {stage === 'success' && <SuccessStage ... />}
    </div>
  );
}
```

#### 7.2.2 ConversationLoop (对话循环)

```typescript
export function ConversationLoop({ conversation, onUpdate }: Props) {
  const [userInput, setUserInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [conversationState, setConversationState] = useState<ConversationState | null>(null);

  const handleUserResponse = async (response: string) => {
    // 1. 添加用户消息
    // 2. 调用意图分析API
    // 3. 调用质量评估API
    // 4. 决定继续或结束
    // 5. 生成下一个问题或总结
  };

  return (
    <>
      <MessageList messages={conversation} />
      <EndingPrompt state={conversationState} />
      <UserInput onSubmit={handleUserResponse} />
    </>
  );
}
```

#### 7.2.3 InteractiveEditor (交互式编辑器)

```typescript
export function InteractiveEditor({ structure, onUpdate, onConfirm }: Props) {
  const [editableStructure, setEditableStructure] = useState(structure);
  const [aiAdjustmentInput, setAiAdjustmentInput] = useState('');

  const handleAIAdjustment = async () => {
    // 调用AI快速调整API
    const adjusted = await adjustStructure(editableStructure, aiAdjustmentInput);
    setEditableStructure(adjusted);
  };

  return (
    <Card>
      <ProjectOverview project={editableStructure.project} />
      <TaskAccordion tasks={editableStructure.tasks} />
      <RiskAlerts risks={editableStructure.risks} />
      <MilestoneTimeline milestones={editableStructure.milestones} />

      <AIAdjustmentInput
        value={aiAdjustmentInput}
        onChange={setAiAdjustmentInput}
        onSubmit={handleAIAdjustment}
      />

      <ActionButtons
        onBack={...}
        onExport={...}
        onConfirm={onConfirm}
      />
    </Card>
  );
}
```

---

## 8. 实施路线图

### 8.1 阶段划分

#### 阶段一: 清理与整合 (2-3天)

**目标**: 清理冗余代码，统一AI入口

**任务:**
1. [ ] 删除冗余组件
   - 删除 `AIChatAssistant.tsx` (浮动助手)
   - 删除 `NaturalLanguageInterface.tsx` (占位符)
   - 删除 `ProgressAnalyzer.tsx` (占位符)
   - 删除 `SmartReportGenerator.tsx` (占位符)

2. [ ] 删除冗余API路由
   - 删除 `/api/ai/chat/route.ts`
   - 保留并优化 `/api/ai/natural-language/route.ts`

3. [ ] 重构Sidebar导航
   - 移除 "AI问答" 导航项
   - 添加 "AI中心" 导航项，指向 `/ai`
   - 移除Header中的AI助手按钮

4. [ ] 删除 `/ai-qa` 路由
   - 删除 `/app/(dashboard)/ai-qa/page.tsx`

5. [ ] 重命名核心组件
   - `ProjectQA.tsx` → `AIKnowledgeBase.tsx`
   - `project-breakdown.tsx` → `SmartProjectCreator.tsx` (准备重写)

**验收标准:**
- 代码行数减少 > 2000行
- AI相关组件从11个减少到5个
- 单一入口: `/ai` 页面

#### 阶段二: 数据库准备 (1天)

**目标**: 扩展数据库schema支持AI功能

**任务:**
1. [ ] 创建数据库迁移文件
   ```sql
   -- 新增字段
   ALTER TABLE projects ADD COLUMN created_by_ai BOOLEAN DEFAULT false;
   ALTER TABLE projects ADD COLUMN ai_generation_metadata JSONB;
   ALTER TABLE tasks ADD COLUMN acceptance_criteria TEXT[];
   ALTER TABLE subtasks ADD COLUMN checklist JSONB;

   -- 新增表
   CREATE TABLE ai_conversations (...);
   CREATE TABLE ai_generation_logs (...);
   CREATE TABLE project_milestones (...);
   ```

2. [ ] 测试迁移脚本

3. [ ] 更新TypeScript类型定义

**验收标准:**
- 迁移成功执行
- 类型定义与数据库一致

#### 阶段三: 对话引擎开发 (5-7天)

**目标**: 实现多轮对话的核心逻辑

**任务:**
1. [ ] 实现意图理解模块
   - `lib/ai/project-creator/intent-analyzer.ts`
   - API: `/api/ai/conversation/analyze-intent`

2. [ ] 实现对话质量分析
   - `lib/ai/project-creator/conversation-analyzer.ts`
   - API: `/api/ai/conversation/analyze-quality`

3. [ ] 实现智能提问生成
   - `lib/ai/project-creator/question-generator.ts`
   - API: `/api/ai/conversation/generate-questions`

4. [ ] 实现对话循环UI
   - `components/ai/SmartProjectCreator/ConversationLoop.tsx`
   - `components/ai/SmartProjectCreator/ConversationMessage.tsx`
   - `components/ai/SmartProjectCreator/EndingPrompt.tsx`

5. [ ] 实现对话质量仪表盘
   - `components/ai/SmartProjectCreator/QualityDashboard.tsx`

6. [ ] 对话历史保存
   - API: `/api/ai/conversation/save`

**验收标准:**
- 能够进行完整的多轮对话
- 对话质量评分准确
- 能够智能判断何时结束对话
- 用户体验流畅

#### 阶段四: 项目生成引擎 (3-4天)

**目标**: 实现AI生成项目结构

**任务:**
1. [ ] 实现项目组匹配
   - `lib/ai/project-creator/group-matcher.ts`
   - API: `/api/ai/project/match-group`

2. [ ] 实现结构生成
   - `lib/ai/project-creator/structure-generator.ts`
   - API: `/api/ai/project/generate-structure`

3. [ ] 实现数据库创建
   - `lib/ai/project-creator/database-creator.ts`
   - API: `/api/ai/project/create`

4. [ ] 实现交互式预览编辑器
   - `components/ai/SmartProjectCreator/InteractiveEditor.tsx`
   - `components/ai/SmartProjectCreator/ProjectOverview.tsx`
   - `components/ai/SmartProjectCreator/TaskList.tsx`

5. [ ] 实现AI辅助调整
   - API: `/api/ai/project/adjust-structure`

**验收标准:**
- 生成的项目结构完整准确
- 能够一键创建到数据库
- 用户可以预览和微调
- 创建成功后跳转到项目详情页

#### 阶段五: 整合与优化 (2-3天)

**目标**: 整合所有功能，优化体验

**任务:**
1. [ ] 重构 `/ai` 页面
   - 3个Tab: 知识问答 | 智能创建 | 快捷助手
   - 统一设计风格

2. [ ] 实现阶段切换动画

3. [ ] 实现成功页面
   - `components/ai/SmartProjectCreator/SuccessStage.tsx`

4. [ ] 添加引导教程

5. [ ] 错误处理和降级策略

6. [ ] 性能优化
   - 流式响应
   - 请求缓存

**验收标准:**
- 整个流程流畅无卡顿
- 错误处理完善
- 响应时间 < 8秒/轮

#### 阶段六: 测试与上线 (2-3天)

**目标**: 全面测试，准备上线

**任务:**
1. [ ] 单元测试
   - 对话质量分析算法
   - 项目结构生成逻辑

2. [ ] 集成测试
   - 完整对话流程
   - 数据库创建流程

3. [ ] 用户测试
   - 邀请5-10人试用
   - 收集反馈

4. [ ] 性能测试
   - 压力测试
   - AI响应时间测试

5. [ ] 文档更新
   - 用户手册
   - API文档

**验收标准:**
- 测试覆盖率 > 80%
- 用户满意度 > 85%
- 性能达标

### 8.2 里程碑

| 里程碑 | 时间 | 可交付成果 |
|--------|------|-----------|
| M1: 清理完成 | Day 3 | 统一的AI入口，代码精简 |
| M2: 对话引擎可用 | Day 10 | 能够进行完整的多轮对话 |
| M3: 生成引擎可用 | Day 14 | 能够生成并创建项目 |
| M4: 功能完整 | Day 17 | 整个流程打通 |
| M5: 上线就绪 | Day 20 | 测试完成，准备发布 |

---

## 9. 测试策略

### 9.1 单元测试

```typescript
// 测试对话质量分析
describe('ConversationAnalyzer', () => {
  it('should score clarity correctly', () => {
    const conversation = [
      { role: 'user', content: '我想做一个登录功能' },
      { role: 'assistant', content: '需要支持哪些登录方式？' },
      { role: 'user', content: '手机号+验证码，还有微信登录' }
    ];

    const quality = analyzeQuality(conversation);
    expect(quality.clarity.score).toBeGreaterThan(60);
  });
});

// 测试项目生成
describe('ProjectGenerator', () => {
  it('should generate valid project structure', async () => {
    const structure = await generateStructure(mockConversation, mockIntent);

    expect(structure.project.name).toBeDefined();
    expect(structure.tasks.length).toBeGreaterThan(0);
    expect(structure.tasks[0].subtasks.length).toBeGreaterThan(0);
  });
});
```

### 9.2 集成测试

```typescript
describe('Full Conversation Flow', () => {
  it('should complete conversation and create project', async () => {
    // 1. 初始输入
    const session = await startConversation('我想做一个用户管理系统');

    // 2. 多轮对话
    await respondToQuestion(session.id, '支持用户注册、登录、权限管理');
    await respondToQuestion(session.id, '需要管理员后台');

    // 3. 生成结构
    const structure = await generateProjectStructure(session.id);
    expect(structure).toBeDefined();

    // 4. 创建项目
    const result = await createProject(structure);
    expect(result.projectId).toBeDefined();

    // 5. 验证数据库
    const project = await getProject(result.projectId);
    expect(project.tasks.length).toBeGreaterThan(0);
  });
});
```

### 9.3 E2E测试

```typescript
describe('User Journey', () => {
  it('should create project from idea to database', async () => {
    await page.goto('/ai');
    await page.click('[data-testid="smart-creator-tab"]');

    // 输入初始想法
    await page.fill('[data-testid="initial-input"]', '我想做一个博客系统');
    await page.click('[data-testid="submit-button"]');

    // 多轮对话
    await page.waitForSelector('[data-testid="ai-question"]');
    await page.fill('[data-testid="user-response"]', '支持Markdown编辑器');
    // ... 继续对话

    // 点击生成
    await page.click('[data-testid="generate-structure"]');
    await page.waitForSelector('[data-testid="preview-editor"]');

    // 确认创建
    await page.click('[data-testid="confirm-create"]');
    await page.waitForSelector('[data-testid="success-message"]');

    // 验证跳转
    expect(page.url()).toContain('/projects/');
  });
});
```

---

## 10. 示例对话流程

### 10.1 简单项目示例

**项目类型**: 功能开发
**预期轮数**: 4-6轮

```
[第1轮]
用户: 我想做一个用户登录功能

AI: 好的！为了更好地规划这个登录功能，我想了解：
    1. 这是新系统还是在现有系统上添加？
    2. 需要支持哪些登录方式？（账号密码/手机验证码/第三方登录等）

[第2轮]
用户: 在现有React项目上加，支持手机号+验证码登录

AI: 明白了。还有两个关键问题：
    1. 是否需要"记住登录状态"功能？
    2. 预期多久完成这个功能？

[第3轮]
用户: 需要记住登录，大概一周

AI: 很好！最后确认一下技术细节：
    你们后端用的是什么技术栈？（帮我更准确地评估工作量）

[第4轮]
用户: 后端是Node.js + Express

AI: 完美！✨ 我感觉我们把这个登录功能想得很清楚了。

    通过这段对话，我们明确了：
    • 在现有React项目上添加手机号验证码登录
    • 需要保持登录状态
    • 后端技术栈是Node.js + Express
    • 预期一周完成

    让我为你生成完整的项目结构吧！

    [对话质量分析]
    需求清晰度: 85/100
    思考深度:   75/100
    决策准备度: 80/100

    [开始生成项目结构] [我还想再想想]
```

### 10.2 复杂项目示例

**项目类型**: 新系统开发
**预期轮数**: 10-15轮

```
[第1轮]
用户: 我想做一个项目管理系统

AI: 项目管理系统是个很广的范畴。让我先了解一下你的核心需求：
    你希望这个系统解决什么核心问题？当它上线后，用户的工作方式会有什么改变？

[第2轮]
用户: 主要是想管理多个项目的任务，能看到每个人在做什么，项目进度如何

AI: 很好的出发点。我注意到你提到了"多个项目"和"人员管理"，这让我想到几个方面：
    1. 你们团队大概有多少人？项目数量大概是什么规模？
    2. 最让你头疼的是什么？是任务分配、进度跟踪，还是团队协作？

[第3轮]
用户: 团队5-10人，同时会有3-5个项目在进行。最头疼的是不知道每个人在忙什么，经常有人闲着有人忙死

AI: 这个痛点很明确！资源分配不均确实是个大问题。
    那你希望系统如何帮你解决这个问题？比如：
    • 实时看到每个人的工作负载？
    • 自动提醒谁可以接新任务？
    • 还是能够快速重新分配任务？

[第4轮]
用户: 对，我希望能实时看到负载，然后可以快速调整任务分配

AI: 明白了。这个功能涉及到工作量的可视化和任务的灵活分配。

    在你的场景中，如果只能保留3个最核心的功能，你会选哪3个？
    这能帮我们确定开发的优先级。

[第5轮]
用户: 1. 任务管理（创建、分配、跟踪）
    2. 人员负载可视化
    3. 项目进度看板

AI: 非常清晰的优先级！这三个功能构成了一个MVP。

    关于技术实现，你有什么考虑吗？比如：
    • 希望是Web应用还是桌面应用？
    • 团队对什么技术栈比较熟悉？
    • 对移动端有要求吗？

[第6轮]
用户: Web应用就可以，团队主要用React。移动端先不考虑

AI: 好的。那关于时间和预算：
    1. 你希望多久能上线一个可用的版本？
    2. 是自己开发还是有开发团队？

[第7轮]
用户: 希望2个月MVP，团队有2个前端1个后端

AI: 明白了。2个月时间对于MVP来说是合理的。

    我想确认一个关键点：你提到"实时看到负载"，这意味着需要实时数据更新。
    这可能会增加技术复杂度。在MVP阶段，是否可以接受"每隔几分钟刷新"，
    还是一定要"真正的实时"？

[第8轮]
用户: 每隔几分钟刷新就行，不需要做得那么复杂

AI: 很务实的决策！这能显著降低MVP的复杂度。

    最后两个风险相关的问题：
    1. 如果2个月时间不够，哪个功能可以延后？
    2. 有没有想过如果团队成员增加到20人，系统是否还能支持？

[第9轮]
用户: 如果时间不够，进度看板可以延后。团队20人应该够用，我们不会扩得那么快

AI: 完美！你在边界和权衡上都想得很清楚。

    让我总结一下我们讨论的要点：
    • 核心问题：资源分配不均
    • 核心功能：任务管理、负载可视化、进度看板（可延后）
    • 技术栈：React前端，2个月MVP
    • 团队：2前端1后端
    • 规模：5-10人团队，3-5个并行项目

    基于这些信息，我会为你生成一个详细的项目计划，包括：
    - 按优先级排序的任务列表
    - 每个任务的工时估算
    - 关键里程碑
    - 潜在风险提示

    你觉得还有什么需要补充的吗？

[第10轮]
用户: 没有了，感觉说得挺清楚的

AI: 太好了！✨ 我感觉我们把这个项目想得非常清楚了。

    [对话质量分析]
    需求清晰度: 90/100
    思考深度:   85/100
    决策准备度: 88/100

    你在以下方面的思考特别周到：
    • 明确了核心痛点和优先级
    • 在实时性上做了务实的权衡
    • 考虑了时间约束下的降级方案

    现在让我为你生成完整的项目结构！

    [开始生成项目结构]
```

### 10.3 边界情况处理

**场景1: 用户疲劳**
```
[第15轮]
用户: 嗯...不太确定...

AI: ☕ 我注意到我们已经讨论了比较久了，而且最近几轮你似乎有些不确定。

    要不要先休息一下？我们可以：
    1. [保存当前对话，稍后继续]
    2. [基于现有信息先生成，后续再调整]

    或者，如果有些问题需要和团队讨论或收集更多信息，也完全可以。
```

**场景2: 需求前后矛盾**
```
[第8轮]
用户: 我希望功能尽可能简单，快速上线

AI: 我注意到一个有趣的点：
    你在第3轮提到"希望支持复杂的权限管理"，但现在又说"功能尽可能简单"。

    这两个目标有一定的冲突。能说说你更偏向哪一边吗？
    或者，是否可以在MVP阶段简化权限，后续再扩展？
```

**场景3: 用户困惑**
```
[第5轮]
用户: 你说的这些我都不太懂...

AI: 抱歉！我可能问得太技术化了。让我换个方式：

    想象一下，3个月后这个系统上线了。
    你打开系统，最希望看到什么？最希望能做什么操作？

    用最直白的话描述就好，不需要考虑技术实现。
```

---

## 11. 附录

### 11.1 Prompt模板

#### 11.1.1 意图理解Prompt

```
你是一个项目管理专家，擅长通过对话深入理解用户的项目需求。

对话历史：
${conversationHistory}

当前用户输入：
${userInput}

请分析并返回JSON格式：
{
  "project_type": "feature|infrastructure|research|maintenance|unknown",
  "clarity_score": 0-100,
  "missing_info": ["缺失信息1", "缺失信息2"],
  "suggested_questions": ["建议问题1", "建议问题2"],
  "extracted_entities": {
    "project_name": "...",
    "deadline": "...",
    "technologies": ["..."],
    ...
  }
}
```

#### 11.1.2 质量分析Prompt

```
你是一个善于引导思考的对话分析专家。

分析原则：
1. 清晰度 > 完整度
2. 识别用户思考进展的信号
3. 判断是否准备好进入下一阶段

对话历史：
${conversationHistory}

请分析对话质量并返回JSON格式的ConversationQuality对象。
```

#### 11.1.3 结构生成Prompt

```
你是一个资深项目经理和技术架构师。

对话历史：
${conversationHistory}

项目组：${projectGroup}

请生成完整的项目结构，包括：
1. 项目基本信息
2. 详细的任务分解（任务→子任务）
3. 风险识别
4. 里程碑
5. 实施建议

返回JSON格式的AIGeneratedStructure对象。
```

### 11.2 成本优化策略

1. **缓存相似对话**: 对于常见问题，缓存AI回复
2. **智能温度调整**: 根据任务类型调整temperature参数
3. **批量处理**: 合并多个API调用
4. **用户反馈学习**: 根据用户满意度调整Prompt
5. **Token优化**: 精简系统提示词，减少不必要的上下文

### 11.3 监控指标

```typescript
interface Metrics {
  conversation: {
    avg_rounds: number;
    avg_duration_seconds: number;
    completion_rate: number;
    user_satisfaction: number;
  };
  generation: {
    avg_generation_time: number;
    structure_accuracy: number;
    creation_success_rate: number;
  };
  cost: {
    avg_cost_per_conversation: number;
    total_tokens_used: number;
    monthly_cost: number;
  };
}
```

---

## 12. 总结

这个AI智能项目创建系统的核心价值在于：

1. **思维引导而非信息填充**: AI作为导师，帮助用户把项目想清楚
2. **柔性对话而非硬性规则**: 不强制轮数，关注对话质量
3. **端到端闭环**: 从想法到数据库，一站式完成
4. **最强模型组合**: 不考虑成本，确保最佳体验

通过这套系统，用户可以在10分钟内，通过自然语言对话，完成从模糊想法到完整项目结构的转变，并一键创建到数据库中。

---

**文档版本**: v1.0
**最后更新**: 2025-09-26
**维护者**: AI项目管理系统开发团队