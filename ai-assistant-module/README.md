# AI 助手模块 - 可复用组件包

这是一个独立的 AI 助手模块，可以将用户的粗糙输入智能转化为结构化的**任务**、**项目**或**笔记**。

## ✨ 功能特性

- 🤖 **智能分析**：使用 AI 自动识别用户输入的内容类型
- 📝 **多类型支持**：支持任务、项目、笔记三种内容类型
- 🎯 **智能匹配**：自动提取并关联项目名称
- ⏰ **时间识别**：智能识别"明天"、"后天"等相对时间
- ✏️ **可编辑结果**：AI 分析后结果可手动调整
- 🔗 **项目关联**：任务可关联到现有项目

## 📁 目录结构

```
ai-assistant-module/
├── README.md                    # 本文档
├── INTEGRATION_GUIDE.md         # 集成指南
├── frontend/                    # 前端组件
│   └── AIAssistant.tsx         # AI 助手页面组件
├── backend/                     # 后端服务
│   └── ai-task-analyzer/       # Supabase Edge Function
│       └── index.ts
└── docs/                        # 文档
    ├── API.md                  # API 文档
    └── DEPENDENCIES.md         # 依赖说明
```

## 🚀 快速开始

### 1. 前置要求

- React 18+
- TypeScript
- Supabase 项目
- OpenRouter API Key（用于 AI 功能）

### 2. 安装步骤

#### 2.1 复制前端组件

将 `frontend/AIAssistant.tsx` 复制到你的项目中：

```bash
cp ai-assistant-module/frontend/AIAssistant.tsx your-project/src/pages/
```

#### 2.2 部署后端函数

将 Supabase Function 部署到你的项目：

```bash
# 复制函数目录
cp -r ai-assistant-module/backend/ai-task-analyzer your-project/supabase/functions/

# 部署到 Supabase
cd your-project
supabase functions deploy ai-task-analyzer
```

#### 2.3 配置环境变量

在 Supabase Dashboard 中设置环境变量：

```bash
# 在 Supabase Dashboard > Settings > Functions > Secrets 中添加：
OPENROUTER_API_KEY=your_openrouter_api_key_here
```

获取 OpenRouter API Key：https://openrouter.ai/

### 3. 集成到项目

#### 3.1 添加路由

```tsx
// 在你的路由配置中添加
import AIAssistant from "@/pages/AIAssistant";

<Route path="/ai-assistant" element={<AIAssistant />} />
```

#### 3.2 确保依赖的 Hooks

你需要在项目中实现以下 Hooks（或调整 AIAssistant.tsx 中的导入）：

- `useProjects()` - 项目管理
- `useTasks()` - 任务管理
- `useNotes()` - 笔记管理

#### 3.3 确保 UI 组件

确保你的项目中有以下 shadcn/ui 组件：

- Button
- Textarea
- Card (CardContent, CardHeader, CardTitle, CardDescription)
- Badge
- Input
- Label
- Select (SelectContent, SelectItem, SelectTrigger, SelectValue)

如果没有，可以使用 shadcn/ui CLI 安装：

```bash
npx shadcn-ui@latest add button textarea card badge input label select
```

## 📖 使用示例

### 基本用法

1. 用户输入粗糙的文本：
   ```
   明天下午2点开会讨论新产品设计方案，需要准备PPT
   ```

2. 选择内容类型（或选择"AI 自动判断"）

3. AI 自动分析并提取结构化信息：
   ```json
   {
     "title": "产品设计方案讨论会",
     "description": "需要准备PPT",
     "status": "todo",
     "priority": "high",
     "due_date": "2025-09-27"
   }
   ```

4. 用户可以编辑结果并确认创建

### 支持的输入类型

#### 任务示例
```
明天提交项目报告
下周一准备演讲PPT
尽快修复登录bug
```

#### 项目示例
```
启动一个新的电商平台开发项目
创建客户管理系统
```

#### 笔记示例
```
今天学习了React Hooks的使用方法...
关于产品设计的一些想法...
```

## 🔧 自定义配置

### 修改 AI 模型

编辑 `backend/ai-task-analyzer/index.ts`：

```typescript
// 第 162 行
model: 'google/gemini-2.5-flash',  // 可改为其他模型

// 支持的模型（OpenRouter）：
// - openai/gpt-4-turbo
// - anthropic/claude-3-opus
// - google/gemini-2.5-flash
// - 等等...
```

### 调整提示词

在 `backend/ai-task-analyzer/index.ts` 的 `systemPrompts` 对象中修改提示词（第 84-150 行）。

### 自定义 UI

在 `frontend/AIAssistant.tsx` 中调整组件样式和布局。

## 📦 依赖项

### NPM 包

```json
{
  "dependencies": {
    "react": "^18.3.1",
    "react-router-dom": "^6.30.1",
    "@supabase/supabase-js": "^2.57.4",
    "lucide-react": "^0.462.0"
  }
}
```

### Supabase 依赖

- Supabase Edge Functions
- Supabase Client
- OpenRouter API（通过 Supabase Functions 调用）

## 🌐 API 参考

### Supabase Function 接口

**端点**: `supabase.functions.invoke('ai-task-analyzer', {...})`

**请求参数**:
```typescript
{
  text: string,      // 用户输入的文本
  type: 'task' | 'project' | 'note' | 'auto'  // 内容类型
}
```

**响应格式**:
```typescript
{
  success: boolean,
  result: {
    // type='task' 时
    title: string,
    description: string,
    status: 'todo' | 'in_progress' | 'done',
    priority: 'high' | 'medium' | 'low',
    due_date: string | null,
    suggested_project: string | null,

    // type='project' 时
    title: string,
    description: string,
    color: string,

    // type='note' 时
    title: string,
    content: string,
    tags: string[],
    is_favorite: boolean,

    // type='auto' 时
    type: 'task' | 'project' | 'note',
    confidence: number,
    data: {...},
    reason: string
  }
}
```

## 🤝 贡献

如果你在使用过程中发现问题或有改进建议，欢迎反馈！

## 📄 许可

MIT License

## 🔗 相关资源

- [OpenRouter 文档](https://openrouter.ai/docs)
- [Supabase Functions 文档](https://supabase.com/docs/guides/functions)
- [shadcn/ui 组件库](https://ui.shadcn.com/)

---

**版本**: 1.0.0
**最后更新**: 2025-09-26
**来源项目**: Solo Task Note