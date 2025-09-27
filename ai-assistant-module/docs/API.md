# AI 助手模块 - API 文档

本文档详细说明 AI 助手模块的 API 接口和数据格式。

## 📡 Supabase Edge Function API

### 端点信息

**Function 名称**: `ai-task-analyzer`

**调用方式**:
```typescript
const { data, error } = await supabase.functions.invoke('ai-task-analyzer', {
  body: {
    text: string,
    type: 'task' | 'project' | 'note' | 'auto' | 'report'
  }
});
```

**HTTP 方法**: POST

**认证**: 需要 Supabase Auth Token（自动处理）

**CORS**: 已启用，支持跨域请求

---

## 📥 请求格式

### 请求参数

```typescript
interface AIAnalyzerRequest {
  text: string;    // 必需，用户输入的文本内容
  type: ContentType;  // 必需，内容类型
}

type ContentType = 'task' | 'project' | 'note' | 'auto' | 'report';
```

### 参数说明

| 参数 | 类型 | 必需 | 说明 |
|-----|------|-----|------|
| `text` | string | 是 | 用户输入的原始文本，可以是任意格式的描述 |
| `type` | ContentType | 是 | 指定要创建的内容类型或让 AI 自动判断 |

### ContentType 说明

- `task`: 将内容解析为任务
- `project`: 将内容解析为项目
- `note`: 将内容解析为笔记
- `auto`: 让 AI 自动判断最适合的类型
- `report`: 生成 P/P/P 工作报告（特殊类型）

---

## 📤 响应格式

### 成功响应

```typescript
interface SuccessResponse {
  success: true;
  result: TaskResult | ProjectResult | NoteResult | AutoResult | string;
  type: ContentType;
}
```

### 错误响应

```typescript
interface ErrorResponse {
  success: false;
  error: string;  // 错误信息描述
}
```

---

## 📋 各类型响应详情

### 1. Task (任务)

**请求示例**:
```typescript
{
  text: "明天下午2点开会讨论新产品设计方案，需要准备PPT",
  type: "task"
}
```

**响应格式**:
```typescript
interface TaskResult {
  title: string;              // 任务标题
  description: string;        // 任务描述
  status: TaskStatus;         // 任务状态
  priority: TaskPriority;     // 优先级
  due_date: string | null;    // 截止日期 (YYYY-MM-DD)
  suggested_project?: string | null;  // AI 建议的关联项目名称
  additional_info?: string;   // 额外信息（如包含多个任务时的说明）
}

type TaskStatus = 'todo' | 'in_progress' | 'done';
type TaskPriority = 'high' | 'medium' | 'low';
```

**响应示例**:
```json
{
  "success": true,
  "result": {
    "title": "产品设计方案讨论会",
    "description": "明天下午2点开会，需要准备PPT展示新产品设计方案",
    "status": "todo",
    "priority": "high",
    "due_date": "2025-09-27",
    "suggested_project": "新产品开发",
    "additional_info": null
  },
  "type": "task"
}
```

**字段说明**:

| 字段 | 说明 | 示例 |
|-----|------|------|
| `title` | 简洁的任务标题 | "产品设计方案讨论会" |
| `description` | 详细的任务描述 | "明天下午2点开会，需要准备PPT" |
| `status` | 任务状态，AI 会根据文本判断 | "todo" (默认) |
| `priority` | 优先级，根据紧急程度判断 | "high" / "medium" / "low" |
| `due_date` | ISO 8601 日期格式 | "2025-09-27" |
| `suggested_project` | AI 识别的项目名称 | "新产品开发" |

---

### 2. Project (项目)

**请求示例**:
```typescript
{
  text: "启动一个新的电商平台开发项目，需要前后端全栈开发",
  type: "project"
}
```

**响应格式**:
```typescript
interface ProjectResult {
  title: string;        // 项目标题
  description: string;  // 项目描述
  color: string;        // 项目颜色代码
}
```

**响应示例**:
```json
{
  "success": true,
  "result": {
    "title": "电商平台开发",
    "description": "全栈开发项目，包含前端用户界面和后端API系统",
    "color": "#3b82f6"
  },
  "type": "project"
}
```

**颜色推荐规则**:

| 项目类型 | 推荐颜色 | 色值 |
|---------|---------|------|
| 技术/开发 | 蓝色 | `#3b82f6` |
| 设计/创意 | 紫色 | `#8b5cf6` |
| 营销/销售 | 绿色 | `#10b981` |
| 管理/运营 | 橙色 | `#f59e0b` |
| 学习/培训 | 青色 | `#06b6d4` |
| 其他 | 默认 | `#6366f1` |

---

### 3. Note (笔记)

**请求示例**:
```typescript
{
  text: "今天学习了React Hooks的使用方法，useState和useEffect是最常用的两个Hook...",
  type: "note"
}
```

**响应格式**:
```typescript
interface NoteResult {
  title: string;           // 笔记标题
  content: string;         // 笔记内容
  tags: string[];          // 标签数组
  is_favorite: boolean;    // 是否收藏
}
```

**响应示例**:
```json
{
  "success": true,
  "result": {
    "title": "React Hooks 学习笔记",
    "content": "今天学习了React Hooks的使用方法，useState和useEffect是最常用的两个Hook...",
    "tags": ["React", "Hooks", "前端", "学习", "JavaScript"],
    "is_favorite": false
  },
  "type": "note"
}
```

**标签生成规则**:
- AI 自动提取 3-5 个关键词作为标签
- 优先提取技术名词、专业术语
- 标签使用中文或英文

---

### 4. Auto (自动判断)

**请求示例**:
```typescript
{
  text: "明天提交项目报告，需要整理这周的工作内容",
  type: "auto"
}
```

**响应格式**:
```typescript
interface AutoResult {
  type: 'task' | 'project' | 'note';  // AI 判断的类型
  confidence: number;                  // 置信度 (0-1)
  data: TaskResult | ProjectResult | NoteResult;  // 对应类型的数据
  reason: string;                      // 选择此类型的原因
  suggestions?: string;                // AI 建议（可选）
}
```

**响应示例**:
```json
{
  "success": true,
  "result": {
    "type": "task",
    "confidence": 0.92,
    "data": {
      "title": "提交项目报告",
      "description": "整理本周工作内容并提交项目报告",
      "status": "todo",
      "priority": "high",
      "due_date": "2025-09-27",
      "suggested_project": null
    },
    "reason": "输入包含明确的时间要求和待办事项，适合创建为任务",
    "suggestions": null
  },
  "type": "auto"
}
```

**置信度说明**:

| 置信度范围 | 说明 |
|-----------|------|
| 0.9 - 1.0 | 非常确定 |
| 0.7 - 0.9 | 比较确定 |
| 0.5 - 0.7 | 一般确定 |
| < 0.5 | 不太确定 |

---

### 5. Report (报告生成)

**请求示例**:
```typescript
{
  text: "【工作内容】完成了用户登录模块开发，修复了3个bug...",
  type: "report"
}
```

**响应格式**:
```typescript
// 直接返回格式化的文本
string
```

**响应示例**:
```json
{
  "success": true,
  "result": "### 一、今日核心成果 (Progress)\n- 完成用户登录模块开发...",
  "type": "report"
}
```

---

## 🔍 AI 智能特性

### 1. 时间识别

AI 能够识别相对时间并转换为准确日期：

| 输入表达 | 转换结果 |
|---------|---------|
| "明天" | 当前日期 + 1天 |
| "后天" | 当前日期 + 2天 |
| "下周一" | 下周的周一日期 |
| "本月底" | 当月最后一天 |
| "9月27日" | 2025-09-27 |

### 2. 优先级判断

AI 根据关键词自动判断优先级：

| 关键词 | 优先级 |
|-------|--------|
| 紧急、立即、马上、ASAP | high |
| 重要、尽快、优先 | high |
| 常规、正常、一般 | medium |
| 不急、有空、闲时 | low |

### 3. 状态判断

AI 根据动词时态判断任务状态：

| 表达 | 状态 |
|-----|------|
| "需要做"、"计划" | todo |
| "正在做"、"进行中" | in_progress |
| "完成了"、"已做" | done |

### 4. 项目识别

AI 能识别文本中提到的项目名称：

```typescript
// 输入
"明天在FSD原子场景项目中添加新功能"

// 输出
{
  suggested_project: "FSD原子场景"
}
```

---

## 🚨 错误处理

### 错误类型

```typescript
interface ErrorResponse {
  success: false;
  error: string;
}
```

### 常见错误

| 错误信息 | 原因 | 解决方法 |
|---------|------|---------|
| `Text and type are required` | 缺少必需参数 | 确保传入 text 和 type |
| `OpenRouter API key not configured` | 未配置 API Key | 在 Supabase Secrets 中设置 |
| `OpenRouter API error: 401` | API Key 无效 | 检查 API Key 是否正确 |
| `OpenRouter API error: 429` | 超出速率限制 | 稍后重试或升级 API 套餐 |
| `Failed to parse AI response` | AI 响应格式错误 | 通常会自动重试，无需处理 |
| `Method not allowed` | 使用了错误的 HTTP 方法 | 只支持 POST 请求 |

### 错误处理示例

```typescript
try {
  const { data, error } = await supabase.functions.invoke('ai-task-analyzer', {
    body: { text: userInput, type: 'auto' }
  });

  if (error) {
    console.error('Function invocation error:', error);
    // 处理网络或调用错误
    return;
  }

  if (!data.success) {
    console.error('AI analysis error:', data.error);
    // 处理 AI 分析错误
    return;
  }

  // 成功处理
  const result = data.result;

} catch (err) {
  console.error('Unexpected error:', err);
}
```

---

## ⚙️ 配置选项

### AI 模型配置

当前使用的模型（可在 `index.ts` 中修改）：

```typescript
model: 'google/gemini-2.5-flash'
```

**可选模型**:
- `google/gemini-2.5-flash` - 快速、便宜（默认）
- `openai/gpt-4-turbo` - 更强大、更贵
- `anthropic/claude-3-opus` - 高质量输出
- `anthropic/claude-3-sonnet` - 平衡性能

### Temperature 配置

```typescript
temperature: 0.3  // 0-1 之间，越低越稳定
```

- `0.0-0.3`: 稳定、一致的输出（推荐用于任务分析）
- `0.4-0.7`: 平衡创造性和稳定性
- `0.8-1.0`: 更有创造性，但可能不稳定

### Token 限制

```typescript
max_tokens: type === 'report' ? 2000 : 1000
```

- 任务/项目/笔记: 1000 tokens
- 报告生成: 2000 tokens

---

## 📊 性能指标

### 响应时间

| 操作类型 | 平均响应时间 |
|---------|-------------|
| Task 分析 | 1-2 秒 |
| Project 分析 | 1-2 秒 |
| Note 分析 | 1-2 秒 |
| Auto 判断 | 2-3 秒 |
| Report 生成 | 3-5 秒 |

### 费用估算

使用 Gemini 2.5 Flash 模型：

| 操作 | Token 消耗 | 费用 (USD) |
|-----|-----------|-----------|
| 单次任务分析 | ~300 tokens | ~$0.0003 |
| 单次项目分析 | ~250 tokens | ~$0.00025 |
| 单次笔记分析 | ~400 tokens | ~$0.0004 |
| 单次报告生成 | ~1500 tokens | ~$0.0015 |

---

## 🔐 安全性

### 数据隐私

- 所有请求通过 Supabase RLS 保护
- 用户数据不会存储在 OpenRouter
- AI 提示词不包含敏感信息

### 认证

- 需要有效的 Supabase Auth Token
- Token 在请求头中自动传递
- 无需额外配置

---

## 📚 使用示例

### 前端调用示例

```typescript
// 完整的调用示例
import { supabase } from '@/integrations/supabase/client';

async function analyzeText(text: string, type: ContentType) {
  try {
    // 调用 AI 分析
    const { data, error } = await supabase.functions.invoke('ai-task-analyzer', {
      body: { text, type }
    });

    if (error) throw error;
    if (!data.success) throw new Error(data.error);

    // 获取结果
    const result = data.result;

    // 根据类型处理结果
    if (type === 'auto') {
      const finalType = result.type;
      const actualData = result.data;
      console.log(`AI 判断为: ${finalType} (置信度: ${result.confidence})`);
      return actualData;
    }

    return result;

  } catch (err) {
    console.error('Analysis failed:', err);
    throw err;
  }
}

// 使用示例
const taskData = await analyzeText(
  "明天下午开会讨论项目",
  "task"
);

console.log(taskData);
// {
//   title: "项目讨论会",
//   description: "明天下午开会",
//   status: "todo",
//   priority: "medium",
//   due_date: "2025-09-27"
// }
```

---

**最后更新**: 2025-09-26
**API 版本**: 1.0.0