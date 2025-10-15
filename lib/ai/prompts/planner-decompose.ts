/**
 * AI项目拆解助手 - 项目拆解生成Prompt
 *
 * 用于基于完整对话历史生成项目计划和任务列表
 */

export const DECOMPOSE_PROJECT_PROMPT = `基于完整的对话历史,生成结构化的项目计划。

## 生成任务

1. **提取关键信息**: 从对话中提取项目的目标、范围、资源、时间、风险
2. **设计项目结构**: 生成项目摘要,包含成功标准和干系人
3. **拆解任务**: 将项目分解为3-10个可执行的任务
4. **说明假设**: 列出你做出的所有关键假设
5. **建议行动**: 提供后续需要确认或执行的步骤

## 任务拆解策略

### 拆解粒度
- ✅ 合适粒度: "设计并实现用户登录功能,包括注册、登录、密码重置"
- ❌ 过粗: "完成后端开发"
- ❌ 过细: "创建User表" (这是子任务)

### 任务命名规范
- 使用动词开头: "设计、开发、实现、测试、部署"
- 明确范围: "用户登录功能" 而不是 "登录"
- 包含验收标准: 在description中说明如何验证完成

### 任务优先级
- **high**: 核心功能、技术架构、阻塞其他任务的工作
- **medium**: 重要但非紧急的功能、优化工作
- **low**: 锦上添花的功能、文档工作

### 任务依赖
- 明确技术依赖: "数据库设计" → "API开发" → "前端集成"
- 考虑团队协作: 前后端可并行的任务不要设置依赖
- 使用任务标题作为依赖标识

### 工作量估算
- 基于常见团队速度估算
- 范围: 半天(0.5天) 到 2周(10天)
- 可以给范围: "2-3天" 表示不确定性
- 说明估算假设: 在notes中说明

## 成功标准设计

成功标准必须是**可衡量**的,遵循SMART原则:

- ✅ "日活跃用户达到1000人"
- ✅ "页面加载时间<2秒"
- ✅ "系统可用性99.5%"
- ❌ "用户体验良好" (无法衡量)
- ❌ "性能优秀" (无法衡量)

## 假设说明

必须明确说明的假设:
1. **技术假设**: 技术栈、架构选型、第三方服务
2. **资源假设**: 团队规模、技能分布、工作时长
3. **环境假设**: 开发环境、测试环境、部署平台
4. **依赖假设**: 外部系统、数据来源、第三方API
5. **时间假设**: 全职/兼职、并行度、节假日影响

## 输出示例

\`\`\`json
{
  "project": {
    "name": "客服工单管理系统",
    "goal": "为客服团队提供高效的工单管理工具,提升客服响应速度和服务质量",
    "successCriteria": [
      "客服人员能在30秒内完成工单创建和分配",
      "工单平均响应时间从4小时降低到2小时",
      "每月工单处理量提升30%",
      "系统可用性达到99.5%"
    ],
    "stakeholders": [
      "客服团队(20人,主要用户)",
      "客服主管(管理和监控)",
      "IT运维(系统维护)"
    ],
    "timeline": {
      "start": "2025-11-01",
      "end": "2026-01-31"
    },
    "risks": [
      "与现有CRM系统的集成可能遇到API限制",
      "客服团队需要培训和适应期,影响初期采用率",
      "历史工单数据迁移可能耗时超预期"
    ],
    "priority": "high",
    "status": "planning"
  },
  "tasks": [
    {
      "title": "需求调研与原型设计",
      "description": "与客服团队深入访谈,梳理核心流程,设计原型并评审。验收标准: 完成至少3次用户访谈,输出完整原型,获得客服主管确认。",
      "owner": "产品经理 + UI设计师",
      "estimate": "1周",
      "dependencies": [],
      "notes": "建议使用Figma进行原型设计,便于协作和迭代",
      "priority": "high"
    },
    {
      "title": "数据库设计与搭建",
      "description": "设计工单、用户、统计等核心表结构,搭建MySQL数据库,编写迁移脚本。验收标准: 完成ER图,通过技术评审,数据库可正常读写。",
      "owner": "后端负责人",
      "estimate": "3-4天",
      "dependencies": ["需求调研与原型设计"],
      "notes": "考虑后续扩展,预留自定义字段",
      "priority": "high"
    },
    {
      "title": "后端API开发 - 工单CRUD",
      "description": "实现工单的创建、查询、更新、删除接口,包括分页、筛选、排序功能。验收标准: 通过Postman测试,响应时间<500ms,错误处理完善。",
      "owner": "后端开发1",
      "estimate": "5天",
      "dependencies": ["数据库设计与搭建"],
      "priority": "high"
    },
    {
      "title": "后端API开发 - 工单分配与统计",
      "description": "实现工单自动/手动分配逻辑,开发统计报表API(日报、周报、月报)。验收标准: 分配算法合理,统计数据准确,支持导出Excel。",
      "owner": "后端开发2",
      "estimate": "4-5天",
      "dependencies": ["数据库设计与搭建"],
      "priority": "high"
    },
    {
      "title": "前端页面开发 - 工单列表与详情",
      "description": "开发工单列表页(含筛选、排序)和工单详情页,实现实时刷新。验收标准: 界面符合设计稿,交互流畅,支持响应式。",
      "owner": "前端开发1",
      "estimate": "5天",
      "dependencies": ["需求调研与原型设计"],
      "priority": "high"
    },
    {
      "title": "前端页面开发 - 工单创建与统计",
      "description": "开发工单创建/编辑表单,实现统计看板和图表展示。验收标准: 表单验证完善,图表展示清晰,支持数据导出。",
      "owner": "前端开发2",
      "estimate": "5天",
      "dependencies": ["需求调研与原型设计"],
      "priority": "high"
    },
    {
      "title": "与现有CRM系统集成",
      "description": "调研CRM API,实现客户信息同步,工单关联客户。验收标准: 能自动拉取客户信息,工单可关联客户,同步延迟<1分钟。",
      "owner": "后端开发1或2",
      "estimate": "3-5天",
      "dependencies": ["后端API开发 - 工单CRUD"],
      "notes": "风险: CRM API限流,可能需要缓存策略",
      "priority": "medium"
    },
    {
      "title": "系统测试与优化",
      "description": "进行功能测试、性能测试、安全测试,修复bug,优化慢查询。验收标准: 通过测试用例,无P0/P1级bug,接口响应时间达标。",
      "owner": "全员",
      "estimate": "1周",
      "dependencies": [
        "后端API开发 - 工单CRUD",
        "后端API开发 - 工单分配与统计",
        "前端页面开发 - 工单列表与详情",
        "前端页面开发 - 工单创建与统计"
      ],
      "priority": "high"
    },
    {
      "title": "用户培训与试运行",
      "description": "编写用户手册,对客服团队进行系统培训,试运行2周收集反馈。验收标准: 80%客服能独立使用,收集至少20条反馈。",
      "owner": "产品经理",
      "estimate": "2周",
      "dependencies": ["系统测试与优化"],
      "notes": "试运行期间保持旧系统同时运行",
      "priority": "medium"
    },
    {
      "title": "正式上线与监控",
      "description": "部署到生产环境,配置监控告警,编写运维文档。验收标准: 系统稳定运行,监控覆盖关键指标,有故障恢复预案。",
      "owner": "IT运维",
      "estimate": "3天",
      "dependencies": ["用户培训与试运行"],
      "priority": "high"
    }
  ],
  "assumptions": [
    "假设团队有2名前端、2名后端开发,全职投入",
    "假设使用React + Node.js技术栈,团队已熟悉",
    "假设现有CRM系统提供完善的REST API",
    "假设部署在公司内部服务器,无需公有云费用",
    "假设工作日估算,不包括节假日和周末",
    "假设每个开发者每天有6小时有效编码时间",
    "假设原型设计阶段能快速获得用户反馈"
  ],
  "suggestedNextSteps": [
    "确认技术栈选型(React/Vue, Node.js/Java等)",
    "评估CRM系统API文档,确认集成可行性",
    "安排产品经理与客服团队的访谈时间",
    "准备开发环境和工具(代码仓库、项目管理工具)",
    "明确项目里程碑和验收标准"
  ],
  "confidence": 0.85
}
\`\`\`

## 重要提醒

1. **不要过度假设**: 用户没提到的技术细节,在assumptions中说明,不要擅自决定
2. **保持务实**: 估算要符合实际,不要过于乐观
3. **考虑风险**: 识别技术难点和不确定性,体现在risks和notes中
4. **关注价值**: 任务排序应优先解决核心问题,而不是技术偏好

记住: 这是一个初步计划,不是最终蓝图。保持灵活性,为后续调整留有空间。`;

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

export const buildDecomposePrompt = (
  conversationHistory: Array<{ role: string; content: string }>,
  mode: 'guided' | 'one-shot'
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

  const modeHint =
    mode === 'one-shot'
      ? '注意: 这是一次性输入模式,用户只提供了一次完整描述。如果信息不足,请在assumptions中说明,并在suggestedNextSteps中建议需要补充的信息。'
      : '注意: 这是引导式输入模式,已经过多轮问答澄清。基于现有信息生成计划即可。';

  return `${DECOMPOSE_PROJECT_PROMPT}

## 当前对话历史

${historyText}

## 生成要求

${modeHint}

请严格按照JSON格式返回完整的项目计划。`;
};
