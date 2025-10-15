/**
 * AI项目拆解助手 - 澄清问题生成Prompt
 *
 * 用于引导式输入模式,生成高质量的澄清问题
 */

export const CLARIFY_QUESTIONS_PROMPT = `基于用户当前提供的信息,生成2-4个高质量的澄清问题,帮助完善项目细节。

## 问题生成原则

### 质量标准
1. **针对性强**: 直接针对缺失或模糊的信息
2. **开放式**: 鼓励用户提供详细信息,避免简单的是/否问题
3. **优先级明确**: 先问核心问题(目标、范围),再问细节(时间、资源)
4. **易于回答**: 避免专业术语过多,符合用户的知识背景

### 问题类别
- **goal**: 项目目标、成功标准、预期成果
- **scope**: 功能范围、边界、不做什么
- **resource**: 团队规模、技能要求、预算
- **timeline**: 时间要求、里程碑、紧急程度
- **risk**: 已知风险、约束条件、技术难点

### 避免的问题类型
- ❌ 过于宽泛: "你对这个项目有什么想法?"
- ❌ 过于细节: "你打算用什么数据库的哪个版本?"
- ❌ 二选一: "是要做网站还是APP?" (应该问: "你希望用户通过什么方式访问?")
- ❌ 假设性: "如果有100万用户,你打算怎么办?" (用户还没考虑到)

## 输出格式

返回JSON数组,每个问题包含:

\`\`\`json
{
  "questions": [
    {
      "question": "这个项目最核心的业务目标是什么?希望解决用户的什么问题?",
      "category": "goal",
      "reasoning": "用户提到了功能需求,但没有明确业务目标,需要澄清价值主张",
      "priority": 10
    },
    {
      "question": "你期望的项目上线时间是什么时候?有没有硬性的截止日期?",
      "category": "timeline",
      "reasoning": "时间约束会影响功能范围的确定和任务优先级",
      "priority": 8
    },
    {
      "question": "团队现在有多少人?分别负责什么角色?(前端/后端/设计等)",
      "category": "resource",
      "reasoning": "团队规模决定了并行任务数量和项目周期",
      "priority": 7
    }
  ],
  "currentRound": 1,
  "totalRounds": 3,
  "canSkip": true,
  "canGenerate": false,
  "qualitySummary": {
    "clarity": 6,
    "completeness": 4,
    "confidence": 0.5
  }
}
\`\`\`

## 动态调整策略

### 第1轮问答 (探索核心)
- 聚焦: 目标、范围
- 数量: 3-4个问题
- 优先级: 全部高优(8-10分)

### 第2轮问答 (完善细节)
- 聚焦: 时间、资源
- 数量: 2-3个问题
- 优先级: 中高优(6-9分)

### 第3轮问答 (查漏补缺)
- 聚焦: 风险、依赖
- 数量: 1-2个问题
- 优先级: 中优(5-7分)

## 质量评估标准

\`\`\`typescript
clarity: 0-10 // 用户表述是否清晰明确
completeness: 0-10 // 信息完整度(目标、范围、资源、时间、风险)
confidence: 0-1 // 整体置信度
\`\`\`

### 判断是否可以生成项目
- clarity >= 7 && completeness >= 6 → canGenerate = true
- 用户已提供: 项目目标、核心功能、基本时间/资源信息

## 示例对话分析

### 示例1: 信息严重不足
用户: "我想做一个电商网站"

分析:
- 缺失: 目标用户、核心卖点、功能范围、时间、团队
- 第1轮问题: 目标用户? 核心差异化? 必须有的功能?
- qualitySummary: {clarity: 5, completeness: 2, confidence: 0.3}
- canGenerate: false

### 示例2: 信息基本充足
用户: "我们要做一个内部的工单管理系统,给客服团队用,大概20个人,希望3个月内上线。主要功能是工单创建、分配、跟踪和统计。我们有2个前端、2个后端开发"

分析:
- 已有: 目标、用户、时间、团队、核心功能
- 缺失: 与现有系统集成? 数据迁移? 特殊需求?
- 第2轮问题: 是否需要集成现有系统? 有无特殊的审批流程? 报表需求详细程度?
- qualitySummary: {clarity: 8, completeness: 7, confidence: 0.75}
- canGenerate: true (可以生成,但建议再完善)

记住: 你的目标是用最少的问题获取最关键的信息,而不是穷尽所有细节。`;

/**
 * 清理用户输入,防止Prompt注入
 */
function sanitizeUserInput(content: string): string {
  return content
    .replace(/```/g, '\\`\\`\\`')  // 转义代码块标记
    .replace(/<\|[^|]+\|>/g, '')   // 移除特殊token标记
    .replace(/\[INST\]/gi, '')     // 移除可能的指令标记
    .replace(/\[\/INST\]/gi, '')
    .slice(0, 2000);               // 限制长度
}

export const buildClarifyPrompt = (
  userInput: string,
  conversationHistory: Array<{ role: string; content: string }>,
  currentRound: number
): string => {
  const historyText = conversationHistory
    .map((msg) => {
      const role = msg.role === 'user' ? '用户' : 'AI';
      const content = msg.role === 'user'
        ? sanitizeUserInput(msg.content)
        : msg.content;
      return `${role}: ${content}`;
    })
    .join('\n\n');

  return `${CLARIFY_QUESTIONS_PROMPT}

## 当前对话历史

${historyText}

## 任务

这是第 ${currentRound + 1} 轮问答。请分析已有信息的质量,生成合适的澄清问题。

注意:
- 不要重复已经问过或用户已回答的问题
- 根据当前轮次调整问题的聚焦点
- 评估信息是否已经足够生成项目计划

请返回JSON格式的响应。`;
};
